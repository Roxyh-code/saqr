"""Shared in-process admission ledger for one bounded pipeline/batch scope."""

import asyncio
import math
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, replace
from time import monotonic
from typing import Literal

from app.integrations.llm_provider import LLMError, LLMReply, LLMRequest, TokenUsage

InputEstimator = Callable[[LLMRequest], int]
AdmissionOutcome = Literal["admitted", "returned", "failed", "timeout", "cancelled", "overrun"]


@dataclass(frozen=True, slots=True)
class ExecutionLimits:
    timeout_seconds: float
    max_model_calls: int
    max_input_tokens: int
    max_output_tokens: int
    max_retries: int
    max_tool_calls: int
    max_concurrent_calls: int

    def __post_init__(self) -> None:
        positive = (
            self.max_model_calls, self.max_input_tokens,
            self.max_output_tokens, self.max_concurrent_calls,
        )
        nonnegative = (self.max_retries, self.max_tool_calls)
        if (
            isinstance(self.timeout_seconds, bool)
            or not math.isfinite(self.timeout_seconds) or self.timeout_seconds <= 0
            or any(type(value) is not int or value <= 0 for value in positive)
            or any(type(value) is not int or value < 0 for value in nonnegative)
            or self.max_concurrent_calls > 20
        ):
            raise ValueError("Explicit finite execution limits required")


@dataclass(frozen=True, slots=True)
class Admission:
    sequence: int
    kind: Literal["model", "tool"]
    reserved_input_tokens: int = 0
    reserved_output_tokens: int = 0
    retry: bool = False
    input_tokens: int | None = None
    output_tokens: int | None = None
    outcome: AdmissionOutcome = "admitted"
    correlation_id: str | None = None


class ExecutionBudget:
    """One event loop, one ledger. Reservations are never refunded.

    The estimator is supplied by the operator for the configured provider/model,
    including image, instruction and schema overhead. Unknown usage remains unknown.
    This bounds admission estimates; provider overrun closes further admissions.
    """

    def __init__(self, limits: ExecutionLimits, estimate_input: InputEstimator) -> None:
        self.limits = limits
        self._estimate_input = estimate_input
        self._deadline = monotonic() + limits.timeout_seconds
        self._slots = asyncio.Semaphore(limits.max_concurrent_calls)
        self._records: list[Admission] = []

    @property
    def records(self) -> tuple[Admission, ...]:
        return tuple(self._records)

    @property
    def remaining_seconds(self) -> float:
        return max(0.0, self._deadline - monotonic())

    @property
    def model_calls(self) -> int:
        return sum(record.kind == "model" for record in self._records)

    @property
    def tool_calls(self) -> int:
        return sum(record.kind == "tool" for record in self._records)

    @property
    def retries(self) -> int:
        return sum(record.retry for record in self._records)

    @property
    def reserved_input_tokens(self) -> int:
        return sum(record.reserved_input_tokens for record in self._records)

    @property
    def reserved_output_tokens(self) -> int:
        return sum(record.reserved_output_tokens for record in self._records)

    def _check_open(self, deadline: float) -> None:
        if (
            monotonic() >= min(deadline, self._deadline)
            or any(record.outcome == "overrun" for record in self._records)
        ):
            raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False)

    async def _acquire(self, deadline: float) -> None:
        self._check_open(deadline)
        try:
            async with asyncio.timeout(max(0, min(deadline, self._deadline) - monotonic())):
                await self._slots.acquire()
        except TimeoutError:
            raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False) from None

    def _finish(
        self, index: int, outcome: AdmissionOutcome, usage: TokenUsage | None = None,
    ) -> None:
        self._records[index] = replace(
            self._records[index], outcome=outcome,
            input_tokens=usage.input_tokens if usage is not None else None,
            output_tokens=usage.output_tokens if usage is not None else None,
        )

    async def run_model(
        self, request: LLMRequest, complete: Callable[[LLMRequest], Awaitable[LLMReply]],
    ) -> LLMReply:
        deadline = min(self._deadline, monotonic() + request.timeout_seconds)
        self._check_open(deadline)
        try:
            estimate = self._estimate_input(request)
        except Exception:
            raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False) from None
        if type(estimate) is not int or estimate <= 0:
            raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False)
        await self._acquire(deadline)
        try:
            self._check_open(deadline)
            if (
                self.model_calls >= self.limits.max_model_calls
                or self.reserved_input_tokens + estimate > self.limits.max_input_tokens
                or self.reserved_output_tokens + request.max_output_tokens
                > self.limits.max_output_tokens
                or (request.is_retry and self.retries >= self.limits.max_retries)
            ):
                raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False)
            self._check_correlation(request.correlation_id)
            index = len(self._records)
            self._records.append(Admission(
                index + 1, "model", estimate, request.max_output_tokens, request.is_retry,
                correlation_id=request.correlation_id,
            ))
            # Admission and reservation are atomic within this event loop: no await
            # between cap checks and append. The slot covers the actual provider effect.
            try:
                seconds = max(0.0, deadline - monotonic())
                async with asyncio.timeout(seconds):
                    reply = await complete(replace(request, timeout_seconds=max(seconds, 1e-9)))
            except asyncio.CancelledError:
                self._finish(index, "cancelled")
                raise
            except TimeoutError:
                self._finish(index, "timeout")
                raise LLMError("PROVIDER_TIMEOUT") from None
            except Exception:
                self._finish(index, "failed")
                raise
            usage = reply.usage if isinstance(reply, LLMReply) else None
            if not isinstance(usage, TokenUsage):
                usage = None
            if usage is not None and (
                (usage.input_tokens is not None and usage.input_tokens > estimate)
                or (usage.output_tokens is not None
                    and usage.output_tokens > request.max_output_tokens)
            ):
                self._finish(index, "overrun", usage)
                raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=True)
            if monotonic() >= deadline:
                self._finish(index, "timeout", usage)
                raise LLMError("PROVIDER_TIMEOUT")
            outcome: AdmissionOutcome = "returned"
            if (
                not isinstance(reply, LLMReply) or reply.refused or reply.incomplete
                or not isinstance(reply.text, str) or not reply.text.strip()
            ):
                outcome = "failed"
            self._finish(index, outcome, usage)
            return reply
        finally:
            self._slots.release()

    def _check_correlation(self, key: str | None) -> None:
        if key is not None and (
            not key or len(key) > 160 or any(
                not char.isascii() or not (char.isalnum() or char in "_.:-") for char in key
            ) or any(record.correlation_id == key for record in self._records)
        ):
            raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False)

    async def run_tool[T](
        self, work: Callable[[], Awaitable[T]], *, timeout_seconds: float | None = None,
        correlation_id: str | None = None,
    ) -> T:
        if timeout_seconds is not None and (
            not math.isfinite(timeout_seconds) or timeout_seconds <= 0
        ):
            raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False)
        deadline = self._deadline
        if timeout_seconds is not None:
            deadline = min(deadline, monotonic() + timeout_seconds)
        await self._acquire(deadline)
        try:
            self._check_open(deadline)
            if self.tool_calls >= self.limits.max_tool_calls:
                raise LLMError("EXECUTION_BUDGET_EXHAUSTED", admitted=False)
            self._check_correlation(correlation_id)
            index = len(self._records)
            self._records.append(Admission(index + 1, "tool", correlation_id=correlation_id))
            try:
                async with asyncio.timeout(max(0, deadline - monotonic())):
                    result = await work()
            except asyncio.CancelledError:
                self._finish(index, "cancelled")
                raise
            except TimeoutError:
                self._finish(index, "timeout")
                raise
            except Exception:
                self._finish(index, "failed")
                raise
            if monotonic() >= deadline:
                self._finish(index, "timeout")
                raise TimeoutError
            self._finish(index, "returned")
            return result
        finally:
            self._slots.release()


async def run_batch[T, R](
    items: Sequence[T], work: Callable[[T], Awaitable[R]], *, max_workers: int,
) -> list[R]:
    """Bound active invoice tasks; preserve order and propagate cancellation/errors."""
    if len(items) > 20 or type(max_workers) is not int or not 1 <= max_workers <= 20:
        raise ValueError("Batch limit 20 and explicit positive worker cap required")
    remaining = iter(enumerate(items))
    results: dict[int, R] = {}

    async def worker() -> None:
        for index, item in remaining:
            results[index] = await work(item)

    async with asyncio.TaskGroup() as group:
        for _ in range(min(len(items), max_workers)):
            group.create_task(worker())
    return [results[index] for index in range(len(items))]
