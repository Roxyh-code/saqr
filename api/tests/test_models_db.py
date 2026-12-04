"""PostgreSQL integration tests. Skipped when no PostgreSQL is reachable.

Each test runs in a throw-away schema so it never touches real data. CI provides PostgreSQL;
locally run `docker compose up -d db` from the repository root first.
"""

import uuid
from collections.abc import Iterator
from datetime import date

import pytest
from sqlalchemy import create_engine, select, text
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
from app.models.invoice import Invoice, InvoicePage, ProcessingAttempt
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
