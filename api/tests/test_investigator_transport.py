import asyncio
import json

import httpx
import pytest

from app.integrations.llm_provider import LLMAdapter, LLMRequest, VisionPage
from app.integrations.openai_responses import OpenAIResponsesTransport


def request(**changes: object) -> LLMRequest:
    data = {
        "model": "fixture-model", "instructions": "Use only supplied verified facts.",
        "schema": {"type": "object"}, "pages": (), "prompt_version": "investigator-v1",
        "schema_version": "decision-v1", "timeout_seconds": 1, "max_output_tokens": 100,
        "text_context": '{"facts":[]}',
    }
    data.update(changes)
    return LLMRequest(**data)  # type: ignore[arg-type]


def test_text_only_transport_preserves_strict_separation() -> None:
    calls = 0

    def respond(req: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        payload = json.loads(req.content)
        assert payload["input"] == [{
            "role": "user", "content": [{"type": "input_text", "text": '{"facts":[]}'}],
        }]
        assert payload["instructions"] == "Use only supplied verified facts."
        assert payload["text"]["format"]["name"] == "investigator_decision"
        assert payload["text"]["format"]["strict"] is True
        assert payload["store"] is False
        return httpx.Response(200, json={
            "status": "completed", "output": [{
                "type": "message", "role": "assistant", "status": "completed",
                "content": [{"type": "output_text", "text": "{}"}],
            }],
        })

    async def execute() -> None:
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            adapter = LLMAdapter(
                "openai", "fixture-model", OpenAIResponsesTransport("fixture-key", client=client),
            )
            assert (await adapter.complete(request())).text == "{}"

    asyncio.run(execute())
    assert calls == 1


def test_text_and_image_inputs_are_mutually_exclusive() -> None:
    with pytest.raises(ValueError):
        request(pages=(VisionPage(0, "image/png", b"fixture", 1, 1),))
    with pytest.raises(ValueError):
        request(text_context=None)
    with pytest.raises(ValueError):
        request(text_context=" ")
