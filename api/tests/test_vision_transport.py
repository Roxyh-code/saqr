import asyncio
import base64
import json

import httpx
import pytest

from app.integrations.llm_provider import LLMAdapter, LLMError, LLMRequest, VisionPage
from app.integrations.openai_responses import OpenAIResponsesTransport


def request() -> LLMRequest:
    return LLMRequest(
        "test-vision", "Read the image.", {"type": "object"},
        (VisionPage(0, "image/png", b"fixture", 100, 200),), "p1", "s1", 1, 100,
    )


def response_body() -> dict[str, object]:
    return {
        "status": "completed", "model": "actual-model",
        "usage": {"input_tokens": 20, "output_tokens": 10},
        "output": [
            {"type": "reasoning"},
            {"type": "message", "role": "assistant", "status": "completed",
             "content": [{"type": "output_text", "text": "{}"}]},
        ],
    }


def test_wire_format_and_no_hidden_retry() -> None:
    calls: list[httpx.Request] = []

    def respond(req: httpx.Request) -> httpx.Response:
        calls.append(req)
        assert str(req.url) == "https://api.openai.com/v1/responses"
        assert req.headers["Authorization"] == "Bearer test-key"
        payload = json.loads(req.content)
        assert payload["model"] == "test-vision"
        assert payload["instructions"] == "Read the image."
        assert payload["store"] is False
        assert payload["max_output_tokens"] == 100
        assert payload["text"]["format"]["strict"] is True
        assert payload["text"]["format"]["schema"] == {"type": "object"}
        assert payload["input"][0]["role"] == "user"
        image = payload["input"][0]["content"][0]
        assert image["type"] == "input_image"
        assert base64.b64decode(image["image_url"].split(",")[1]) == b"fixture"
        assert "tools" not in payload
        return httpx.Response(200, json=response_body())

    async def run() -> None:
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            adapter = LLMAdapter("openai", "test-vision",
                                 OpenAIResponsesTransport("test-key", client=client))
            result = await adapter.complete(request())
            assert result.text == "{}"
            assert result.metadata.actual_model == "actual-model"
            assert result.metadata.usage.input_tokens == 20
    asyncio.run(run())
    assert len(calls) == 1


@pytest.mark.parametrize("body,status,code", [
    ({"status": "incomplete"}, 200, "INCOMPLETE_OUTPUT"),
    ({"status": "completed", "output": [{
        "type": "message", "role": "assistant", "status": "completed",
        "content": [{"type": "refusal", "refusal": "private text"}],
    }]}, 200, "PROVIDER_REFUSED"),
    ({"status": "completed", "output": []}, 200, "INVALID_OUTPUT"),
    ({"status": "completed", "output": [{"type": "function_call"}]}, 200, "INVALID_OUTPUT"),
    ({"error": {"message": "private text"}}, 429, "RATE_LIMITED"),
    ({"error": {"message": "private text"}}, 500, "PROVIDER_UNAVAILABLE"),
])
def test_sanitized_errors_no_retry(body: dict, status: int, code: str) -> None:
    calls = 0

    def respond(req: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(status, json=body)

    async def run() -> None:
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            adapter = LLMAdapter("openai", "test-vision",
                                 OpenAIResponsesTransport("secret", client=client))
            with pytest.raises(LLMError) as err:
                await adapter.complete(request())
            assert err.value.code == code
            assert "private" not in str(err.value)
    asyncio.run(run())
    assert calls == 1


def test_timeout_and_redirect_not_replayed() -> None:
    calls = 0

    def respond(req: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if calls == 1:
            raise httpx.ReadTimeout("private", request=req)
        return httpx.Response(307, headers={"Location": "https://example.com/"})

    async def run() -> None:
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(respond), follow_redirects=True,
        ) as client:
            adapter = LLMAdapter("openai", "test-vision",
                                 OpenAIResponsesTransport("secret", client=client))
            for code in ("PROVIDER_TIMEOUT", "PROVIDER_UNAVAILABLE"):
                with pytest.raises(LLMError) as err:
                    await adapter.complete(request())
                assert err.value.code == code
    asyncio.run(run())
    assert calls == 2
