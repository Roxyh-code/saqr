"""Opt-in Responses transport; no default provider, model or credentials."""

import base64

import httpx

from app.integrations.llm_provider import LLMError, LLMReply, LLMRequest, TokenUsage

_ENDPOINT = "https://api.openai.com/v1/responses"


def _reply(value: object) -> LLMReply:
    if not isinstance(value, dict):
        raise LLMError("INVALID_OUTPUT")
    usage = value.get("usage")
    if usage is not None and not isinstance(usage, dict):
        raise LLMError("INVALID_OUTPUT")
    try:
        tokens = TokenUsage(
            usage.get("input_tokens") if usage else None,
            usage.get("output_tokens") if usage else None,
        )
    except ValueError:
        raise LLMError("INVALID_OUTPUT") from None
    model = value.get("model")
    if model is not None and (not isinstance(model, str) or not model.strip()):
        raise LLMError("INVALID_OUTPUT")
    status = value.get("status")
    if status in ("incomplete", "queued", "in_progress", "cancelled"):
        return LLMReply(None, tokens, model, incomplete=True)
    if status == "failed":
        raise LLMError("PROVIDER_UNAVAILABLE")
    if status != "completed" or not isinstance(value.get("output"), list):
        raise LLMError("INVALID_OUTPUT")
    texts: list[str] = []
    messages = 0
    for item in value["output"]:
        if not isinstance(item, dict):
            raise LLMError("INVALID_OUTPUT")
        if item.get("type") == "reasoning":
            continue
        if (
            item.get("type") != "message" or item.get("role") != "assistant"
            or item.get("status") != "completed" or not isinstance(item.get("content"), list)
        ):
            raise LLMError("INVALID_OUTPUT")
        messages += 1
        for content in item["content"]:
            if not isinstance(content, dict):
                raise LLMError("INVALID_OUTPUT")
            if content.get("type") == "refusal":
                return LLMReply(None, tokens, model, refused=True)
            text = content.get("text")
            if content.get("type") != "output_text" or not isinstance(text, str):
                raise LLMError("INVALID_OUTPUT")
            texts.append(text)
    if messages != 1 or len(texts) != 1:
        raise LLMError("INVALID_OUTPUT")
    return LLMReply(texts[0], tokens, model)


class OpenAIResponsesTransport:
    def __init__(self, api_key: str, *, client: httpx.AsyncClient | None = None) -> None:
        if not api_key.strip() or "\r" in api_key or "\n" in api_key:
            raise ValueError("Explicit OpenAI credential required")
        self._api_key = api_key.strip()
        self._client = client

    async def complete(self, request: LLMRequest) -> LLMReply:
        content = [{
            "type": "input_image",
            "image_url": f"data:{page.mime_type};base64,"
            + base64.b64encode(page.content).decode("ascii"),
            "detail": "high",
        } for page in request.pages]
        if request.text_context is not None:
            content = [{"type": "input_text", "text": request.text_context}]
        payload = {
            "model": request.model,
            "instructions": request.instructions,
            "input": [{"role": "user", "content": content}],
            "text": {"format": {
                "type": "json_schema",
                "name": "investigator_decision" if request.text_context is not None
                else "invoice_extraction",
                "strict": True, "schema": request.schema,
            }},
            "max_output_tokens": request.max_output_tokens,
            "store": False,
        }

        async def send(client: httpx.AsyncClient) -> httpx.Response:
            return await client.post(
                _ENDPOINT, headers={"Authorization": f"Bearer {self._api_key}"},
                json=payload, timeout=request.timeout_seconds, follow_redirects=False,
            )

        try:
            if self._client is not None:
                response = await send(self._client)
            else:
                async with httpx.AsyncClient(trust_env=False, follow_redirects=False) as client:
                    response = await send(client)
        except httpx.TimeoutException:
            raise LLMError("PROVIDER_TIMEOUT") from None
        except httpx.HTTPError:
            raise LLMError("PROVIDER_UNAVAILABLE") from None
        if response.status_code == 429:
            raise LLMError("RATE_LIMITED")
        if not response.is_success:
            raise LLMError("PROVIDER_UNAVAILABLE")
        try:
            return _reply(response.json())
        except ValueError:
            raise LLMError("INVALID_OUTPUT") from None
