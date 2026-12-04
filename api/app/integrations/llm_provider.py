"""Provider-neutral, one-admission LLM boundary. Concrete transports are injected."""

import asyncio
import math
from dataclasses import dataclass, field
from time import monotonic
from typing import TYPE_CHECKING, Literal, Protocol

if TYPE_CHECKING:
    from app.integrations.execution_budget import ExecutionBudget

ErrorCode = Literal[
    "PROVIDER_TIMEOUT",
    "PROVIDER_UNAVAILABLE",
    "RATE_LIMITED",
    "PROVIDER_REFUSED",
    "INCOMPLETE_OUTPUT",
    "INVALID_OUTPUT",
    "OUTPUT_BUDGET_EXCEEDED",
    "EXECUTION_BUDGET_EXHAUSTED",
]
ImageMime = Literal["image/jpeg", "image/png", "image/webp"]


class LLMError(Exception):
    def __init__(self, code: ErrorCode, *, admitted: bool | None = None) -> None:
        self.code = code
        self.admitted = admitted
        super().__init__(code)


@dataclass(frozen=True, slots=True)
class VisionPage:
    index: int
    mime_type: ImageMime
    content: bytes = field(repr=False)
    width_px: int
    height_px: int

    def __post_init__(self) -> None:
        if (
            type(self.index) is not int or self.index < 0
            or type(self.width_px) is not int or self.width_px <= 0
            or type(self.height_px) is not int or self.height_px <= 0
            or self.mime_type not in ("image/jpeg", "image/png", "image/webp")
            or not isinstance(self.content, bytes) or not self.content
        ):
            raise ValueError("Invalid canonical page metadata")


@dataclass(frozen=True, slots=True)
class TokenUsage:
    input_tokens: int | None = None
    output_tokens: int | None = None

    def __post_init__(self) -> None:
        for count in (self.input_tokens, self.output_tokens):
            if count is not None and (type(count) is not int or count < 0):
                raise ValueError("Invalid provider token usage")


@dataclass(frozen=True, slots=True)
class LLMRequest:
    model: str
    instructions: str = field(repr=False)
    schema: dict[str, object] = field(repr=False)
    pages: tuple[VisionPage, ...] = field(repr=False)
    prompt_version: str
    schema_version: str
    timeout_seconds: float
    max_output_tokens: int
    text_context: str | None = field(default=None, repr=False)
    is_retry: bool = False
    correlation_id: str | None = None

    def __post_init__(self) -> None:
        if (
            not self.model.strip()
            or not self.prompt_version.strip()
            or not self.schema_version.strip()
            or bool(self.pages) == (self.text_context is not None)
            or (self.text_context is not None and not self.text_context.strip())
            or any(page.index != i for i, page in enumerate(self.pages))
            or isinstance(self.timeout_seconds, bool)
            or not math.isfinite(self.timeout_seconds)
            or self.timeout_seconds <= 0
            or type(self.is_retry) is not bool
            or type(self.max_output_tokens) is not int
            or self.max_output_tokens <= 0
        ):
            raise ValueError("Invalid model request input or budget")


@dataclass(frozen=True, slots=True)
class LLMReply:
    text: str | None = field(repr=False)
    usage: TokenUsage = field(default_factory=TokenUsage)
    actual_model: str | None = None
    refused: bool = False
    incomplete: bool = False


class LLMTransport(Protocol):
    async def complete(self, request: LLMRequest) -> LLMReply:
        """One request, no hidden retries; enforce timeout/output cap and structured schema."""
        ...


@dataclass(frozen=True, slots=True)
class LLMMetadata:
    provider: str
    configured_model: str
    actual_model: str | None
    prompt_version: str
    schema_version: str
    usage: TokenUsage
    elapsed_ms: int


@dataclass(frozen=True, slots=True)
class LLMResult:
    text: str = field(repr=False)
    metadata: LLMMetadata


class LLMAdapter:
    def __init__(
        self, provider: str, model: str, transport: LLMTransport,
        *, execution_budget: "ExecutionBudget | None" = None,
    ) -> None:
        if not provider.strip() or not model.strip():
            raise ValueError("Explicit provider and model required")
        self.provider = provider
        self.model = model
        self._transport = transport
        self.execution_budget = execution_budget

    async def complete(self, request: LLMRequest) -> LLMResult:
        if request.model != self.model:
            raise ValueError("Request model does not match configured adapter")
        started = monotonic()
        try:
            if self.execution_budget is not None:
                reply = await self.execution_budget.run_model(request, self._transport.complete)
            else:
                async with asyncio.timeout(request.timeout_seconds):
                    reply = await self._transport.complete(request)
        except LLMError:
            raise
        except TimeoutError:
            raise LLMError("PROVIDER_TIMEOUT") from None
        except Exception:
            # Do not expose raw SDK errors, page bytes, API keys or customer text.
            raise LLMError("PROVIDER_UNAVAILABLE") from None

        if monotonic() - started > request.timeout_seconds:
            raise LLMError("PROVIDER_TIMEOUT")
        if not isinstance(reply, LLMReply) or not isinstance(reply.usage, TokenUsage):
            raise LLMError("INVALID_OUTPUT")
        if reply.refused:
            raise LLMError("PROVIDER_REFUSED")
        if reply.incomplete:
            raise LLMError("INCOMPLETE_OUTPUT")
        if (
            reply.usage.output_tokens is not None
            and reply.usage.output_tokens > request.max_output_tokens
        ):
            raise LLMError("OUTPUT_BUDGET_EXCEEDED")
        if not isinstance(reply.text, str) or not reply.text.strip():
            raise LLMError("INVALID_OUTPUT")
        return LLMResult(
            text=reply.text,
            metadata=LLMMetadata(
                provider=self.provider,
                configured_model=self.model,
                actual_model=reply.actual_model,
                prompt_version=request.prompt_version,
                schema_version=request.schema_version,
                usage=reply.usage,
                elapsed_ms=int((monotonic() - started) * 1000),
            ),
        )
