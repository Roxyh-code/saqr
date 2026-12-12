"""Run the fixed synthetic evaluation dataset through the actual local Saqr API.

This runner intentionally accepts loopback API URLs only: the current API has no
authentication or tenant isolation and must never receive customer data.
"""

from __future__ import annotations

import asyncio
import ipaddress
import json
import mimetypes
import time
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlparse

import httpx

from app.services.evaluation_dataset import (
    CASES,
    DATASET_VERSION,
    RULESET_VERSION,
    BY_ID,
    Case,
    render,
    write_fixture,
)


_TERMINAL = frozenset({"READY", "NEEDS_MANUAL_REVIEW", "FAILED"})


class ActualAppEvaluationError(RuntimeError):
    """A sanitized failure while exercising the actual application API."""


def _loopback_base_url(value: str) -> str:
    parsed = urlparse(value)
    if (
        parsed.scheme not in {"http", "https"}
        or parsed.hostname is None
        or parsed.username is not None
        or parsed.password is not None
        or parsed.query
        or parsed.fragment
    ):
        raise ActualAppEvaluationError("API base URL must be an HTTP(S) loopback URL")
    hostname = parsed.hostname.lower()
    is_loopback = hostname == "localhost"
    if not is_loopback:
        try:
            is_loopback = ipaddress.ip_address(hostname).is_loopback
        except ValueError:
            is_loopback = False
    if not is_loopback:
        raise ActualAppEvaluationError(
            "Refusing a non-loopback API: this application is not authenticated"
        )
    path = parsed.path.rstrip("/")
    if not path.endswith("/api/v1"):
        raise ActualAppEvaluationError("API base URL must end with /api/v1")
    return f"{parsed.scheme}://{parsed.netloc}{path}"


async def _request(
    client: httpx.AsyncClient,
    method: str,
    path: str,
    **kwargs: object,
) -> dict[str, object] | list[object]:
    try:
        response = await client.request(method, path, **kwargs)
    except httpx.HTTPError as exc:
        raise ActualAppEvaluationError(
            f"{method} {path} failed ({type(exc).__name__})"
        ) from None
    if response.is_error:
        raise ActualAppEvaluationError(
            f"{method} {path} returned HTTP {response.status_code}"
        )
    try:
        payload = response.json()
    except ValueError:
        raise ActualAppEvaluationError(f"{method} {path} returned invalid JSON") from None
    if not isinstance(payload, (dict, list)):
        raise ActualAppEvaluationError(f"{method} {path} returned an invalid response shape")
    return payload


def _object(value: object, label: str) -> dict[str, object]:
    if not isinstance(value, dict):
        raise ActualAppEvaluationError(f"Invalid {label} response")
    return value


def _required_text(value: object, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ActualAppEvaluationError(f"Missing {label} in API response")
    return value


def _select_cases(selected_ids: tuple[str, ...] | None) -> tuple[Case, ...]:
    selected = tuple(case for case in CASES if selected_ids is None or case.id in selected_ids)
    if not selected:
        raise ActualAppEvaluationError("No evaluation cases selected")
    if len(selected) != len(set(selected_ids or (case.id for case in selected))):
        raise ActualAppEvaluationError("Duplicate evaluation case selection")
    selected_ids_set = {case.id for case in selected}
    missing_prerequisites = {
        case.prior_case for case in selected if case.prior_case is not None
    } - selected_ids_set
    if missing_prerequisites:
        raise ActualAppEvaluationError(
            "Selected cases require prerequisite(s): " + ", ".join(sorted(missing_prerequisites))
        )
    return selected


async def _wait_for_terminal_invoice(
    client: httpx.AsyncClient,
    batch_id: str,
    invoice_id: str,
    *,
    timeout_seconds: float,
    poll_interval_seconds: float,
) -> str:
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        payload = await _request(client, "GET", f"/batches/{batch_id}")
        batch = _object(payload, "batch")
        invoices = batch.get("invoices")
        if not isinstance(invoices, list):
            raise ActualAppEvaluationError("Batch response omitted its invoice list")
        matching = [
            _object(item, "invoice summary")
            for item in invoices
            if isinstance(item, dict) and item.get("id") == invoice_id
        ]
        if len(matching) != 1:
            raise ActualAppEvaluationError("Uploaded invoice was not found exactly once")
        status = _required_text(matching[0].get("status"), "invoice status")
        if status in _TERMINAL:
            return status
        await asyncio.sleep(poll_interval_seconds)
    raise ActualAppEvaluationError(
        f"Invoice processing timed out after {timeout_seconds:g} seconds"
    )


def _observation(
    case: Case,
    invoice_payload: dict[str, object],
    *,
    context_verified: bool,
):
    from app.services.evaluation_harness import Observation, ObservedFinding

    status = _required_text(invoice_payload.get("status"), "invoice detail status")
    if status not in _TERMINAL:
        raise ActualAppEvaluationError("Invoice detail returned a non-terminal status")
    raw_findings = invoice_payload.get("findings")
    if not isinstance(raw_findings, list):
        raise ActualAppEvaluationError("Invoice detail omitted findings")
    findings = []
    for raw in raw_findings:
        item = _object(raw, "finding")
        findings.append(ObservedFinding(
            rule_id=_required_text(item.get("rule_id"), "finding rule ID"),
            field_key=(
                item["field_key"]
                if isinstance(item.get("field_key"), str) and item["field_key"].strip()
                else "__unknown_field__"
            ),
        ))
    return Observation(
        case_id=case.id,
        status=status,
        findings=findings,
        context_verified=context_verified,
    )


async def run_actual_app_evaluation(
    *,
    api_base_url: str,
    output_dir: Path,
    selected_ids: tuple[str, ...] | None = None,
    arabic_font: Path | None = None,
    timeout_seconds: float = 180.0,
    poll_interval_seconds: float = 1.0,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, object]:
    """Upload each fixed fixture sequentially, collect sanitized findings and score them."""
    from app.services.evaluation_harness import AppObservations, manifest, score_app

    base_url = _loopback_base_url(api_base_url)
    if timeout_seconds <= 0 or poll_interval_seconds <= 0:
        raise ActualAppEvaluationError("Timeout and poll interval must be positive")
    selected = _select_cases(selected_ids)
    started_at = datetime.now(UTC)
    run_dir = output_dir / f"actual-app-{started_at.strftime('%Y%m%dT%H%M%SZ')}"
    fixture_dir = run_dir / "fixtures"
    fixture_dir.mkdir(parents=True, exist_ok=False)

    prepared: list[tuple[Case, Path, dict[str, object], int]] = []
    for case in selected:
        try:
            rendered = render(case, arabic_font)
            filename = write_fixture(case, rendered, fixture_dir)
        except (OSError, ValueError) as exc:
            raise ActualAppEvaluationError(
                f"{case.id} fixture could not be rendered ({type(exc).__name__})"
            ) from None
        prepared.append((case, fixture_dir / filename, manifest(case, rendered, filename), 0))

    timeout = httpx.Timeout(20.0, connect=5.0)
    observations = []
    case_runs: list[dict[str, object]] = []
    statuses_by_case: dict[str, str] = {}
    invoice_ids_by_case: dict[str, str] = {}
    client_id = ""
    batch_id = ""

    async with httpx.AsyncClient(
        base_url=base_url, timeout=timeout, transport=transport,
    ) as client:
        client_payload = _object(await _request(
            client,
            "POST",
            "/clients",
            json={"display_name": f"Saqr synthetic evaluation {DATASET_VERSION}"},
        ), "client")
        client_id = _required_text(client_payload.get("id"), "client ID")

        batch_payload = _object(await _request(
            client, "POST", "/batches", json={"client_id": client_id},
        ), "batch receipt")
        batch_id = _required_text(batch_payload.get("id"), "batch ID")

        for case, path, _fixture_manifest, _ in prepared:
            case_started = time.monotonic()
            media_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            try:
                with path.open("rb") as handle:
                    receipt_payload = _object(await _request(
                        client,
                        "POST",
                        f"/batches/{batch_id}/invoices",
                        files=[("files", (path.name, handle, media_type))],
                    ), "upload receipt")
            except OSError as exc:
                raise ActualAppEvaluationError(
                    f"{case.id} fixture could not be opened ({type(exc).__name__})"
                ) from None

            if receipt_payload.get("batch_id") != batch_id or receipt_payload.get("accepted") != 1:
                raise ActualAppEvaluationError(f"{case.id} upload was not accepted exactly once")
            uploaded = receipt_payload.get("invoices")
            if not isinstance(uploaded, list) or len(uploaded) != 1:
                raise ActualAppEvaluationError(f"{case.id} upload returned an invalid invoice receipt")
            invoice_id = _required_text(
                _object(uploaded[0], "uploaded invoice").get("id"), "invoice ID",
            )
            terminal = await _wait_for_terminal_invoice(
                client,
                batch_id,
                invoice_id,
                timeout_seconds=timeout_seconds,
                poll_interval_seconds=poll_interval_seconds,
            )
            detail_payload = _object(
                await _request(client, "GET", f"/invoices/{invoice_id}"),
                "invoice detail",
            )
            detail_status = _required_text(detail_payload.get("status"), "invoice status")
            if terminal != detail_status:
                raise ActualAppEvaluationError(f"{case.id} status changed during evaluation")

            context_verified = False
            if case.prior_case is not None:
                prior_id = invoice_ids_by_case.get(case.prior_case)
                context_verified = (
                    prior_id is not None
                    and statuses_by_case.get(case.prior_case) == "READY"
                    and prior_id != invoice_id
                )
            elif case.id == "TC07":
                # A new invoice was created in this isolated run; this runner never uploads
                # a supporting CheckRecord, so the prerequisite is known without a lookup.
                context_verified = True

            observation = _observation(
                case, detail_payload, context_verified=context_verified,
            )
            observations.append(observation)
            statuses_by_case[case.id] = detail_status
            invoice_ids_by_case[case.id] = invoice_id
            case_runs.append({
                "case_id": case.id,
                "status": detail_status,
                "elapsed_ms": int((time.monotonic() - case_started) * 1000),
            })

    payload = AppObservations(
        dataset_version=DATASET_VERSION,
        ruleset_version=RULESET_VERSION,
        source="actual_app",
        cases=observations,
    )
    scoring = score_app(payload, selected)
    run_dir.mkdir(parents=True, exist_ok=True)
    (run_dir / "observations.json").write_text(
        payload.model_dump_json(indent=2), encoding="utf-8",
    )
    (run_dir / "scoring-report.json").write_text(
        json.dumps(scoring, indent=2), encoding="utf-8",
    )
    (run_dir / "manifest.json").write_text(
        json.dumps({
            "dataset_version": DATASET_VERSION,
            "ruleset_version": RULESET_VERSION,
            "synthetic": True,
            "source": "actual_app",
            "cases": [item[2] for item in prepared],
        }, indent=2),
        encoding="utf-8",
    )
    report: dict[str, object] = {
        "mode": "actual_app_api",
        "dataset_version": DATASET_VERSION,
        "ruleset_version": RULESET_VERSION,
        "base_url": base_url,
        "started_at": started_at.isoformat(),
        "finished_at": datetime.now(UTC).isoformat(),
        "client_created": bool(client_id),
        "batch_created": bool(batch_id),
        "cases": case_runs,
        "scoring": scoring,
        "output_dir": str(run_dir),
        "limitations": [
            "The API has no authentication or tenant isolation; this runner is loopback-only.",
            "Only synthetic fixtures are uploaded; no customer data is permitted.",
            "The runner measures API observations, not hidden model reasoning or legal compliance.",
            "TC06 is context-scored only after its same-client TC01 prerequisite completed READY.",
            "Supplier CheckRecords are never uploaded; TC07 context is verified by runner isolation.",
        ],
    }
    (run_dir / "run-report.json").write_text(
        json.dumps(report, indent=2), encoding="utf-8",
    )
    return report
