"""PostgreSQL integration tests. Skipped when no PostgreSQL is reachable.

Each test runs in a throw-away schema so it never touches real data. CI provides PostgreSQL;
locally run `docker compose up -d db` from the repository root first.
"""

import uuid
from collections.abc import Iterator
from datetime import date
from pathlib import Path

import pytest
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.exc import DBAPIError, IntegrityError, OperationalError
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

import app.models  # noqa: F401
from app.core.config import get_settings
from app.db.base import Base
from app.models.agent_run import AgentRun
from app.models.batch import Batch
from app.models.client import Client
from app.models.enums import FindingStatus, ReportLanguage, ReportStatus, Severity
from app.models.finding import InvoiceFinding
from app.models.idempotency import IdempotencyRecord
from app.models.invoice import CheckRecord, Invoice, InvoicePage, ProcessingAttempt
from app.models.report import ClientReport, SupplierNote


@pytest.fixture
def session() -> Iterator[Session]:
    url = get_settings().database_url
    admin = create_engine(url, poolclass=NullPool)
    try:
        with admin.connect() as conn:
            conn.execute(text("SELECT 1"))
    except OperationalError:
        admin.dispose()
        pytest.skip("PostgreSQL is not reachable")

    schema = f"t_{uuid.uuid4().hex[:12]}"
    with admin.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema}"'))
    engine = create_engine(
        url, poolclass=NullPool, connect_args={"options": f"-csearch_path={schema}"}
    )
    Base.metadata.create_all(engine)
    try:
        with Session(engine) as s:
            yield s
    finally:
        engine.dispose()
        with admin.begin() as conn:
            conn.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
        admin.dispose()


def make_invoice(s: Session, **kw: object) -> Invoice:
    client = Client(display_name="Example Trading LLC")
    batch = Batch(client=client)
    invoice = Invoice(batch=batch, **kw)  # type: ignore[arg-type]
    s.add_all([client, batch, invoice])
    s.flush()
    return invoice


def test_null_input_vat_round_trips_as_null_not_zero(session: Session) -> None:
    invoice = make_invoice(session)
    session.commit()
    session.expire_all()
    assert session.get(Invoice, invoice.id).input_vat_fils is None  # type: ignore[union-attr]


def test_negative_money_is_rejected(session: Session) -> None:
    with pytest.raises(IntegrityError):
        make_invoice(session, input_vat_fils=-1)
        session.flush()


def test_jsonb_and_enum_round_trip(session: Session) -> None:
    invoice = make_invoice(session)
    boxes = [{"page": 0, "x": 0.4, "y": 0.1, "width": 0.2, "height": 0.02}]
    session.add(
        InvoiceFinding(
            invoice_id=invoice.id, rule_id="R1_REQUIRED_DETAILS", severity=Severity.HIGH,
            field_key="supplier.trn", message="m", message_template_id="t",
            boxes_json=boxes, evidence_json={"k": 1}, source_ref="s", ruleset_version="v",
        )
    )  # fmt: skip
    session.commit()
    session.expire_all()
    found = session.scalars(select(InvoiceFinding)).one()
    assert found.boxes_json == boxes and found.severity is Severity.HIGH
    assert found.status is FindingStatus.OPEN


def test_invalid_enum_value_is_rejected(session: Session) -> None:
    invoice = make_invoice(session)
    with pytest.raises(DBAPIError):
        session.execute(
            text("UPDATE invoices SET status = 'BOGUS' WHERE id = :id"), {"id": invoice.id}
        )


def test_duplicate_finding_for_same_rule_and_field_is_rejected(session: Session) -> None:
    invoice = make_invoice(session)
    for _ in range(2):
        session.add(
            InvoiceFinding(
                invoice_id=invoice.id, rule_id="R2_VAT_ARITHMETIC", severity=Severity.HIGH,
                field_key="totals.total_vat_fils", message="m", message_template_id="t",
                source_ref="s", ruleset_version="v",
            )
        )  # fmt: skip
    with pytest.raises(IntegrityError):
        session.flush()


def test_page_index_and_attempt_number_are_unique(session: Session) -> None:
    invoice = make_invoice(session)
    session.add(InvoicePage(invoice_id=invoice.id, page_index=0, width_px=10, height_px=10,
                            file_key="k1", mime_type="image/png"))  # fmt: skip
    session.flush()
    session.add(InvoicePage(invoice_id=invoice.id, page_index=0, width_px=10, height_px=10,
                            file_key="k2", mime_type="image/png"))  # fmt: skip
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()

    invoice = make_invoice(session)
    session.add(ProcessingAttempt(invoice_id=invoice.id, attempt_number=1))
    session.flush()
    session.add(ProcessingAttempt(invoice_id=invoice.id, attempt_number=1))
    with pytest.raises(IntegrityError):
        session.flush()


def test_one_report_per_batch_language_and_one_note_per_supplier(session: Session) -> None:
    invoice = make_invoice(session)
    report = ClientReport(batch_id=invoice.batch_id, language=ReportLanguage.EN, body="b",
                          template_id="t")  # fmt: skip
    session.add(report)
    session.flush()
    assert report.status is ReportStatus.DRAFT
    session.add(SupplierNote(client_report_id=report.id, supplier_key="trn:1",
                             finding_ids=[uuid.uuid4()], body="b", template_id="t"))  # fmt: skip
    session.flush()
    session.add(SupplierNote(client_report_id=report.id, supplier_key="trn:1",
                             finding_ids=[], body="b", template_id="t"))  # fmt: skip
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()

    invoice = make_invoice(session)
    session.add(ClientReport(batch_id=invoice.batch_id, language=ReportLanguage.AR, body="b",
                             template_id="t"))  # fmt: skip
    session.flush()
    session.add(ClientReport(batch_id=invoice.batch_id, language=ReportLanguage.AR, body="b",
                             template_id="t"))  # fmt: skip
    with pytest.raises(IntegrityError):
        session.flush()


def test_idempotency_scope_key_is_unique_but_reusable_across_scopes(session: Session) -> None:
    invoice = make_invoice(session)
    client_id = invoice.batch.client_id

    def record(scope: uuid.UUID) -> IdempotencyRecord:
        return IdempotencyRecord(
            client_id=client_id,
            operation="report_event",
            scope_resource_id=scope,
            key="k",
            request_fingerprint="f",
        )

    scope_a, scope_b = uuid.uuid4(), uuid.uuid4()
    session.add_all([record(scope_a), record(scope_b)])  # same key, different report: fine
    session.flush()
    session.add(record(scope_a))
    with pytest.raises(IntegrityError):
        session.flush()


def test_deleting_client_cascades_to_children(session: Session) -> None:
    invoice = make_invoice(session, invoice_date=date(2026, 12, 1))
    session.add(InvoicePage(invoice_id=invoice.id, page_index=0, width_px=1, height_px=1,
                            file_key="k", mime_type="image/png"))  # fmt: skip
    session.commit()
    client = session.scalars(select(Client)).one()
    session.delete(client)
    session.commit()
    for model in (Batch, Invoice, InvoicePage):
        assert session.scalars(select(model)).first() is None


def test_invoice_current_attempt_must_belong_to_same_invoice(session: Session) -> None:
    owner_invoice = make_invoice(session)
    other_invoice = make_invoice(session)
    attempt = ProcessingAttempt(invoice_id=other_invoice.id, attempt_number=1)
    session.add(attempt)
    session.flush()

    owner_invoice.current_attempt_id = attempt.id
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_agent_run_finding_must_belong_to_same_invoice(session: Session) -> None:
    owner_invoice = make_invoice(session)
    other_invoice = make_invoice(session)
    finding = InvoiceFinding(
        invoice_id=other_invoice.id,
        rule_id="R1_REQUIRED_DETAILS",
        severity=Severity.HIGH,
        field_key="supplier.trn",
        message="m",
        message_template_id="t",
        source_ref="s",
        ruleset_version="v",
    )
    session.add(finding)
    session.flush()
    session.add(AgentRun(invoice_id=owner_invoice.id, finding_id=finding.id))

    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_agent_run_attempt_must_belong_to_same_invoice(session: Session) -> None:
    owner_invoice = make_invoice(session)
    other_invoice = make_invoice(session)
    attempt = ProcessingAttempt(invoice_id=other_invoice.id, attempt_number=1)
    session.add(attempt)
    session.flush()
    session.add(AgentRun(invoice_id=owner_invoice.id, attempt_id=attempt.id))

    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_deleting_current_attempt_preserves_set_null_behavior(session: Session) -> None:
    invoice = make_invoice(session)
    attempt = ProcessingAttempt(invoice_id=invoice.id, attempt_number=1)
    session.add(attempt)
    session.flush()
    invoice.current_attempt_id = attempt.id
    session.commit()

    session.delete(attempt)
    session.commit()
    session.refresh(invoice)
    assert invoice.current_attempt_id is None


def test_agent_run_attempt_set_null_survives_composite_ownership_fk(
    session: Session,
) -> None:
    invoice = make_invoice(session)
    attempt = ProcessingAttempt(invoice_id=invoice.id, attempt_number=1)
    session.add(attempt)
    session.flush()
    run = AgentRun(invoice_id=invoice.id, attempt_id=attempt.id)
    session.add(run)
    session.commit()

    session.delete(attempt)
    session.commit()
    session.refresh(run)
    assert run.attempt_id is None


def test_invoice_upload_stores_canonical_private_page_and_check_record(
    session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from io import BytesIO

    from fastapi.testclient import TestClient
    from PIL import Image

    from app.db.session import get_session
    from app.main import app

    client_row = Client(display_name="Upload client")
    batch = Batch(client=client_row)
    session.add_all([client_row, batch])
    session.commit()

    settings = get_settings()
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))

    engine = session.get_bind()

    def override_session() -> Iterator[Session]:
        with Session(engine) as request_session:
            yield request_session

    app.dependency_overrides[get_session] = override_session
    try:
        image = Image.new("RGB", (128, 72), "white")
        buffer = BytesIO()
        image.save(buffer, format="PNG")
        image.close()
        png = buffer.getvalue()

        with TestClient(app) as http:
            response = http.post(
                f"/api/v1/batches/{batch.id}/invoices",
                files=[("files", ("../../sample.png", png, "image/png"))],
            )
            assert response.status_code == 202
            payload = response.json()
            assert payload["accepted"] == 1
            invoice_id = payload["invoices"][0]["id"]

            page = http.get(f"/api/v1/invoices/{invoice_id}/pages/0")
            assert page.status_code == 200
            assert page.headers["content-type"] == "image/png"
            assert page.headers["cache-control"] == "private, no-store"
            assert page.headers["x-content-type-options"] == "nosniff"
            assert page.content.startswith(b"\x89PNG\r\n\x1a\n")
            stored_page = session.scalar(
                select(InvoicePage).where(
                    InvoicePage.invoice_id == uuid.UUID(invoice_id),
                    InvoicePage.page_index == 0,
                )
            )
            assert stored_page is not None
            with Image.open(BytesIO(page.content)) as canonical:
                assert canonical.size == (stored_page.width_px, stored_page.height_px)

            missing = http.get(f"/api/v1/invoices/{invoice_id}/pages/1")
            assert missing.status_code == 404
            assert missing.json()["error"]["code"] == "RESOURCE_NOT_FOUND"

            check = http.post(
                f"/api/v1/invoices/{invoice_id}/check-records",
                data={"document_kind": "purchase_verification_record"},
                files={"file": ("proof.png", png, "image/png")},
            )
            assert check.status_code == 201
            record = check.json()
            assert record["invoice_id"] == invoice_id
            assert record["document_kind"] == "purchase_verification_record"
            assert record["page_count"] == 1
            assert "file_key" not in record
            assert "file_path" not in record
    finally:
        app.dependency_overrides.pop(get_session, None)


def test_invoice_upload_batch_cap_rejects_whole_request(
    session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from io import BytesIO

    from fastapi.testclient import TestClient
    from PIL import Image

    from app.db.session import get_session
    from app.main import app

    client_row = Client(display_name="Batch limit client")
    batch = Batch(client=client_row)
    session.add_all([client_row, batch])
    session.flush()
    session.add_all([Invoice(batch_id=batch.id) for _ in range(19)])
    session.commit()

    settings = get_settings()
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))

    engine = session.get_bind()

    def override_session() -> Iterator[Session]:
        with Session(engine) as request_session:
            yield request_session

    app.dependency_overrides[get_session] = override_session
    try:
        image = Image.new("RGB", (16, 16), "white")
        buffer = BytesIO()
        image.save(buffer, format="PNG")
        image.close()
        png = buffer.getvalue()
        with TestClient(app) as http:
            response = http.post(
                f"/api/v1/batches/{batch.id}/invoices",
                files=[
                    ("files", ("one.png", png, "image/png")),
                    ("files", ("two.png", png, "image/png")),
                ],
            )
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "BATCH_LIMIT_REACHED"
        assert (
            session.scalar(select(func.count(Invoice.id)).where(Invoice.batch_id == batch.id)) == 19
        )
        assert not list(tmp_path.glob("*.png"))
    finally:
        app.dependency_overrides.pop(get_session, None)


def test_concurrent_uploads_cannot_exceed_batch_cap(
    session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from concurrent.futures import ThreadPoolExecutor
    from io import BytesIO

    from fastapi.testclient import TestClient
    from PIL import Image

    from app.db.session import get_session
    from app.main import app

    client_row = Client(display_name="Concurrent upload client")
    batch = Batch(client=client_row)
    session.add_all([client_row, batch])
    session.flush()
    batch_id = batch.id  # Snapshot before commit/worker threads.
    session.add_all([Invoice(batch_id=batch_id) for _ in range(19)])
    session.commit()

    engine = session.get_bind()
    settings = get_settings()
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))

    def override_session() -> Iterator[Session]:
        with Session(engine) as request_session:
            yield request_session

    app.dependency_overrides[get_session] = override_session
    image = Image.new("RGB", (24, 24), "white")
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    image.close()
    png = buffer.getvalue()

    def upload_one(filename: str) -> tuple[int, dict[str, object]]:
        with TestClient(app) as http:
            response = http.post(
                f"/api/v1/batches/{batch_id}/invoices",
                files={"files": (filename, png, "image/png")},
            )
            return response.status_code, response.json()

    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(upload_one, ["first.png", "second.png"]))

        assert sorted(status for status, _ in results) == [202, 409]
        rejected = next(payload for status, payload in results if status == 409)
        error_payload = rejected.get("error")
        assert isinstance(error_payload, dict)
        assert error_payload.get("code") == "BATCH_LIMIT_REACHED"
        assert (
            session.scalar(select(func.count(Invoice.id)).where(Invoice.batch_id == batch_id)) == 20
        )
        assert len(list(tmp_path.glob("*.png"))) == 1
    finally:
        app.dependency_overrides.pop(get_session, None)


def test_upload_rejects_unsupported_content_with_stable_error_envelope(
    session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from fastapi.testclient import TestClient

    from app.db.session import get_session
    from app.main import app

    client_row = Client(display_name="Invalid upload client")
    batch = Batch(client=client_row)
    session.add_all([client_row, batch])
    session.commit()

    settings = get_settings()
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))

    engine = session.get_bind()

    def override_session() -> Iterator[Session]:
        with Session(engine) as request_session:
            yield request_session

    app.dependency_overrides[get_session] = override_session
    try:
        with TestClient(app) as http:
            response = http.post(
                f"/api/v1/batches/{batch.id}/invoices",
                files={"files": ("not-an-invoice.txt", b"not a supported document", "text/plain")},
            )

        assert response.status_code == 415
        payload = response.json()["error"]
        assert payload["code"] == "UPLOAD_TYPE_NOT_ALLOWED"
        assert payload["request_id"]
        assert response.headers["x-request-id"] == payload["request_id"]
        assert (
            session.scalar(select(func.count(Invoice.id)).where(Invoice.batch_id == batch.id)) == 0
        )
        assert not list((tmp_path / ".staging").glob("*"))
    finally:
        app.dependency_overrides.pop(get_session, None)


def test_invoice_upload_rolls_back_rows_and_promoted_files_on_storage_failure(
    session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from io import BytesIO

    from fastapi.testclient import TestClient
    from PIL import Image

    from app.db.session import get_session
    from app.main import app
    from app.services.private_storage import PrivateFileStorage

    client_row = Client(display_name="Upload rollback client")
    batch = Batch(client=client_row)
    session.add_all([client_row, batch])
    session.commit()

    settings = get_settings()
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))
    engine = session.get_bind()

    def override_session() -> Iterator[Session]:
        with Session(engine) as request_session:
            yield request_session

    app.dependency_overrides[get_session] = override_session
    original_promote = PrivateFileStorage.promote
    promote_calls = 0

    def fail_on_second_page(storage: PrivateFileStorage, staged_path: Path, key: str) -> Path:
        nonlocal promote_calls
        promote_calls += 1
        if promote_calls == 2:
            raise OSError("simulated storage failure")
        return original_promote(storage, staged_path, key)

    monkeypatch.setattr(PrivateFileStorage, "promote", fail_on_second_page)

    first = Image.new("RGB", (24, 24), "white")
    second = Image.new("RGB", (32, 24), "black")
    buffer = BytesIO()
    first.save(buffer, format="PDF", save_all=True, append_images=[second], resolution=72)
    first.close()
    second.close()

    try:
        with TestClient(app) as http:
            response = http.post(
                f"/api/v1/batches/{batch.id}/invoices",
                files={"files": ("two-pages.pdf", buffer.getvalue(), "application/pdf")},
            )

        assert response.status_code == 500
        assert response.json()["error"]["code"] == "INTERNAL_ERROR"
        assert (
            session.scalar(select(func.count(Invoice.id)).where(Invoice.batch_id == batch.id)) == 0
        )
        assert not list(tmp_path.glob("*.png"))
        assert not list((tmp_path / ".staging").iterdir())
    finally:
        app.dependency_overrides.pop(get_session, None)

def test_invoice_upload_multipart_file_count_is_bounded() -> None:
    from fastapi.testclient import TestClient

    from app.main import app

    files = [
        ("files", (f"invoice-{index}.png", b"x", "image/png"))
        for index in range(get_settings().max_batch_invoices + 2)
    ]
    with TestClient(app) as http:
        response = http.post(f"/api/v1/batches/{uuid.uuid4()}/invoices", files=files)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "REQUEST_VALIDATION_FAILED"
    assert response.json()["error"]["request_id"]
    assert response.headers["x-request-id"] == response.json()["error"]["request_id"]


def test_invoice_upload_at_batch_cap_plus_one_returns_domain_conflict() -> None:
    from fastapi.testclient import TestClient

    from app.main import app

    files = [
        ("files", (f"invoice-{index}.png", b"x", "image/png"))
        for index in range(get_settings().max_batch_invoices + 1)
    ]
    with TestClient(app) as http:
        response = http.post(f"/api/v1/batches/{uuid.uuid4()}/invoices", files=files)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "BATCH_LIMIT_REACHED"
    assert response.json()["error"]["request_id"]


def test_check_record_upload_multipart_file_count_is_bounded() -> None:
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as http:
        response = http.post(
            f"/api/v1/invoices/{uuid.uuid4()}/check-records",
            data={"document_kind": "purchase_verification_record"},
            files=[
                ("file", ("one.png", b"x", "image/png")),
                ("file", ("two.png", b"x", "image/png")),
            ],
        )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "REQUEST_VALIDATION_FAILED"
    assert response.json()["error"]["request_id"]


def test_check_record_upload_rejects_extra_text_fields() -> None:
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as http:
        response = http.post(
            f"/api/v1/invoices/{uuid.uuid4()}/check-records",
            data={
                "document_kind": "purchase_verification_record",
                "unexpected": "not-allowed",
            },
            files={"file": ("proof.png", b"x", "image/png")},
        )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "REQUEST_VALIDATION_FAILED"


def test_upload_routes_declare_total_body_and_multipart_limits() -> None:
    from fastapi.routing import APIRoute

    from app.api.v1.batches import router as batches_router
    from app.api.v1.invoices import router as invoices_router
    from app.main import app

    openapi_paths = app.openapi()["paths"]
    assert "/api/v1/batches/{batch_id}/invoices" in openapi_paths
    assert "/api/v1/invoices/{invoice_id}/check-records" in openapi_paths

    routes = {
        route.path: route
        for router in (batches_router, invoices_router)
        for route in router.routes
        if isinstance(route, APIRoute)
    }

    settings = get_settings()
    overhead = 64 * 1024

    invoice_route = routes["/{batch_id}/invoices"]
    assert invoice_route.max_body_size == (
        settings.max_upload_bytes + (settings.max_batch_invoices + 1) * overhead
    )
    assert invoice_route.form_limits == {
        "max_files": settings.max_batch_invoices + 1,
        "max_fields": 0,
        "max_part_size": 1024,
    }

    check_record_route = routes["/{invoice_id}/check-records"]
    assert check_record_route.max_body_size == settings.max_upload_bytes + 128 * 1024
    assert check_record_route.form_limits == {
        "max_files": 1,
        "max_fields": 1,
        "max_part_size": 1024,
    }


def test_check_record_refresh_failure_rolls_back_row_and_promoted_file(
    session: Session, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from io import BytesIO

    from fastapi.testclient import TestClient
    from PIL import Image

    from app.db.session import get_session
    from app.main import app

    client_row = Client(display_name="Check-record rollback client")
    batch = Batch(client=client_row)
    invoice = Invoice(batch=batch)
    session.add_all([client_row, batch, invoice])
    session.commit()
    invoice_id = invoice.id

    settings = get_settings()
    monkeypatch.setattr(settings, "upload_dir", str(tmp_path))
    engine = session.get_bind()

    def override_session() -> Iterator[Session]:
        with Session(engine) as request_session:
            yield request_session

    app.dependency_overrides[get_session] = override_session
    original_refresh = Session.refresh

    def fail_check_record_refresh(
        request_session: Session, instance: object, *args: object, **kwargs: object
    ) -> None:
        if isinstance(instance, CheckRecord):
            raise RuntimeError("simulated CheckRecord refresh failure")
        original_refresh(request_session, instance, *args, **kwargs)  # type: ignore[arg-type]

    monkeypatch.setattr(Session, "refresh", fail_check_record_refresh)

    image = Image.new("RGB", (24, 24), "white")
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    image.close()

    try:
        with TestClient(app) as http:
            response = http.post(
                f"/api/v1/invoices/{invoice_id}/check-records",
                data={"document_kind": "purchase_verification_record"},
                files={"file": ("proof.png", buffer.getvalue(), "image/png")},
            )

        assert response.status_code == 500
        assert response.json()["error"]["code"] == "INTERNAL_ERROR"
        assert session.scalar(
            select(func.count(CheckRecord.id)).where(CheckRecord.invoice_id == invoice_id)
        ) == 0
        assert not [
            path for path in tmp_path.iterdir() if path.name != ".staging"
        ]
        assert not list((tmp_path / ".staging").glob("*"))
    finally:
        app.dependency_overrides.pop(get_session, None)

def test_total_upload_body_limit_returns_stable_error_envelope() -> None:
    from typing import Annotated

    from fastapi import FastAPI, File, UploadFile
    from fastapi.testclient import TestClient
    from starlette.exceptions import HTTPException as StarletteHTTPException

    from app.main import app as saqr_app
    from app.main import request_id_middleware

    bounded_app = FastAPI()
    bounded_app.add_exception_handler(
        StarletteHTTPException,
        saqr_app.exception_handlers[StarletteHTTPException],
    )
    bounded_app.middleware("http")(request_id_middleware)

    @bounded_app.post(
        "/upload",
        max_body_size=256,
        form_limits={"max_files": 1, "max_fields": 0, "max_part_size": 1024},
    )
    async def receive_upload(
        file: Annotated[UploadFile, File()],
    ) -> dict[str, str]:
        return {"filename": file.filename or ""}

    with TestClient(bounded_app) as http:
        response = http.post(
            "/upload",
            files={"file": ("large.bin", b"x" * 2048, "application/octet-stream")},
        )

    assert response.status_code == 413
    payload = response.json()["error"]
    assert payload["code"] == "UPLOAD_TOO_LARGE"
    assert payload["request_id"]
    assert response.headers["x-request-id"] == payload["request_id"]

