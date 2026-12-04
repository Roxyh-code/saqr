import asyncio
from dataclasses import replace

import pytest

from app.integrations.execution_budget import ExecutionBudget, ExecutionLimits, run_batch
from app.integrations.llm_provider import (
    LLMAdapter,
    LLMError,
    LLMReply,
    LLMRequest,
    TokenUsage,
    VisionPage,
)


def request(*, retry: bool = False, image: bool = False) -> LLMRequest:
    return LLMRequest(
        model="fixture", instructions="Read data", schema={"type": "object"},
        pages=(VisionPage(0, "image/png", b"fixture", 1, 1),) if image else (),
        prompt_version="p1", schema_version="s1", timeout_seconds=1, max_output_tokens=100,
        text_context=None if image else '{"facts":[]}', is_retry=retry,
    )


class Model:
    def __init__(self, *replies: LLMReply | BaseException) -> None:
        self.replies = list(replies)
        self.calls = 0

    async def complete(self, request: LLMRequest) -> LLMReply:
        self.calls += 1
        reply = self.replies.pop(0)
        if isinstance(reply, BaseException):
            raise reply
        return reply


def limits(**changes: int | float) -> ExecutionLimits:
    return replace(ExecutionLimits(2, 4, 400, 400, 1, 5, 2), **changes)


def test_image_and_text_share_reservations_and_retry_cap() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(), lambda _: 100)
        model = Model(LLMReply("{}", TokenUsage(60, 20)), LLMReply("{}"), LLMReply("{}"))
        a = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        b = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        await a.complete(request(image=True))
        await a.complete(request(image=True, retry=True))
        await b.complete(request())
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED"):
            await b.complete(request(retry=True))
        assert shared.model_calls == 3 and shared.retries == 1
        assert shared.reserved_input_tokens == 300
        assert shared.reserved_output_tokens == 300
        assert shared.records[0].input_tokens == 60
        assert shared.records[1].input_tokens is None
        assert model.calls == 3
    asyncio.run(execute())


def test_failed_and_refused_calls_keep_reservation_and_available_usage() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(max_model_calls=2), lambda _: 100)
        model = Model(RuntimeError("private"), LLMReply(None, TokenUsage(80, 9), refused=True))
        adapter = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        for code in ("PROVIDER_UNAVAILABLE", "PROVIDER_REFUSED", "EXECUTION_BUDGET_EXHAUSTED"):
            with pytest.raises(LLMError, match=code):
                await adapter.complete(request())
        assert shared.model_calls == 2
        assert shared.reserved_output_tokens == 200
        assert shared.records[0].input_tokens is None
        assert shared.records[1].input_tokens == 80
        assert model.calls == 2
    asyncio.run(execute())


def test_estimator_overrun_closes_ledger() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(), lambda _: 100)
        model = Model(LLMReply("{}", TokenUsage(101, 10)))
        adapter = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED"):
            await adapter.complete(request())
        assert shared.records[0].input_tokens == 101
        assert shared.records[0].outcome == "overrun"
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED"):
            await adapter.complete(request())
        assert model.calls == 1
    asyncio.run(execute())


def test_shared_model_and_tool_concurrency_and_batch_cap() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(max_concurrent_calls=1), lambda _: 100)
        active = peak = 0

        async def work(value: int) -> int:
            nonlocal active, peak
            active += 1
            peak = max(peak, active)
            try:
                await asyncio.sleep(0.01)
                return value
            finally:
                active -= 1

        class SlowModel:
            async def complete(self, request: LLMRequest) -> LLMReply:
                await work(0)
                return LLMReply("{}")

        adapter = LLMAdapter("fixture", "fixture", SlowModel(), execution_budget=shared)
        await asyncio.gather(
            adapter.complete(request()), shared.run_tool(lambda: work(1)),
            adapter.complete(request()), shared.run_tool(lambda: work(2)),
        )
        assert peak == 1
        assert shared.model_calls == shared.tool_calls == 2
        assert await run_batch([1, 2, 3], work, max_workers=2) == [1, 2, 3]
        with pytest.raises(ValueError):
            await run_batch(list(range(21)), work, max_workers=2)
    asyncio.run(execute())


def test_cancelled_admission_is_not_refunded_and_releases_slot() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(max_concurrent_calls=1), lambda _: 100)
        started = asyncio.Event()

        async def pending() -> int:
            started.set()
            await asyncio.sleep(10)
            return 1

        task = asyncio.create_task(shared.run_tool(pending))
        await started.wait()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
        assert shared.records[0].outcome == "cancelled"
        assert shared.tool_calls == 1
        assert await shared.run_tool(lambda: asyncio.sleep(0, result=2)) == 2
    asyncio.run(execute())


def test_deadline_and_input_limit_prevent_transport_calls() -> None:
    async def execute() -> None:
        model = Model()
        shared = ExecutionBudget(limits(max_input_tokens=99), lambda _: 100)
        adapter = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED"):
            await adapter.complete(request())
        assert shared.model_calls == 0 and model.calls == 0
        shared = ExecutionBudget(limits(timeout_seconds=0.01), lambda _: 100)
        await asyncio.sleep(0.02)
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED"):
            await shared.run_tool(lambda: asyncio.sleep(0))
        assert shared.tool_calls == 0
    asyncio.run(execute())


def test_duplicate_correlated_call_is_not_replayed() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(), lambda _: 100)
        model = Model(LLMReply("{}"))
        adapter = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        await adapter.complete(replace(request(), correlation_id="run-1:model:1"))
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED") as error:
            await adapter.complete(replace(request(), correlation_id="run-1:model:1"))
        assert error.value.admitted is False
        assert model.calls == shared.model_calls == 1
        assert shared.records[0].correlation_id == "run-1:model:1"
    asyncio.run(execute())


def test_output_overrun_retains_actual_usage_and_blocks_future_effects() -> None:
    async def execute() -> None:
        shared = ExecutionBudget(limits(), lambda _: 100)
        model = Model(LLMReply("{}", TokenUsage(50, 101)))
        adapter = LLMAdapter("fixture", "fixture", model, execution_budget=shared)
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED") as error:
            await adapter.complete(request())
        assert error.value.admitted is True
        assert shared.records[0].output_tokens == 101
        with pytest.raises(LLMError, match="EXECUTION_BUDGET_EXHAUSTED"):
            await shared.run_tool(lambda: asyncio.sleep(0))
        assert shared.tool_calls == 0
    asyncio.run(execute())
