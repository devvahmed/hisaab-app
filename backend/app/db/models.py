"""
SQLAlchemy ORM models matching PRD Section 11 (Data Model & Integrity Rules).

All monetary values are stored as BIGINT in integer paisa (Rs 1 = 100 paisa).
All shop-scoped entities carry `shop_id` for strict tenant isolation (FR-02).
"""
import uuid
from datetime import date, datetime, timezone
from typing import Any, Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    phone: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Shop(Base):
    __tablename__ = "shops"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    owner_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    city: Mapped[str] = mapped_column(String(80), nullable=False, default="Karachi")
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="PKR")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Customer(Base):
    __tablename__ = "customers"
    __table_args__ = (
        UniqueConstraint("shop_id", "phone_e164", name="uq_customers_shop_phone"),
        Index("ix_customers_shop_archived", "shop_id", "archived_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    phone_e164: Mapped[str] = mapped_column(String(20), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    archived_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class InstallmentPlan(Base):
    __tablename__ = "installment_plans"
    __table_args__ = (
        CheckConstraint("total_paisa > 0", name="ck_plan_total_positive"),
        CheckConstraint("advance_paisa >= 0 AND advance_paisa <= total_paisa", name="ck_plan_advance_valid"),
        CheckConstraint("count >= 1", name="ck_plan_count_positive"),
        CheckConstraint("frequency IN ('weekly', 'monthly', 'custom')", name="ck_plan_frequency_valid"),
        CheckConstraint("status IN ('active', 'completed')", name="ck_plan_status_valid"),
        CheckConstraint("custom_day IS NULL OR (custom_day >= 1 AND custom_day <= 31)", name="ck_plan_custom_day_valid"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False, index=True)
    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False, index=True)
    total_paisa: Mapped[int] = mapped_column(BigInteger, nullable=False)
    advance_paisa: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    count: Mapped[int] = mapped_column(Integer, nullable=False)
    frequency: Mapped[str] = mapped_column(String(16), nullable=False)
    custom_day: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    first_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class LedgerEntry(Base):
    """Append-only immutable ledger entries (FR-06, FR-07, FR-08)."""
    __tablename__ = "ledger_entries"
    __table_args__ = (
        CheckConstraint("type IN ('credit_sale', 'payment', 'adjustment', 'reversal')", name="ck_ledger_type_valid"),
        CheckConstraint("direction IS NULL OR direction IN ('increase', 'decrease')", name="ck_ledger_direction_valid"),
        CheckConstraint("amount_paisa > 0", name="ck_ledger_amount_positive"),
        CheckConstraint("source IN ('voice', 'manual')", name="ck_ledger_source_valid"),
        Index("ix_ledger_shop_customer_created", "shop_id", "customer_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False, index=True)
    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(24), nullable=False)
    direction: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    amount_paisa: Mapped[int] = mapped_column(BigInteger, nullable=False)
    plan_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("installment_plans.id", ondelete="RESTRICT"), nullable=True)
    reverses_entry_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("ledger_entries.id", ondelete="RESTRICT"), nullable=True)
    note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source: Mapped[str] = mapped_column(String(16), nullable=False, default="manual")
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Installment(Base):
    __tablename__ = "installments"
    __table_args__ = (
        UniqueConstraint("plan_id", "seq", name="uq_installment_plan_seq"),
        CheckConstraint("seq >= 1", name="ck_inst_seq_positive"),
        CheckConstraint("amount_paisa >= 0", name="ck_inst_amount_nonneg"),
        CheckConstraint("paid_paisa >= 0", name="ck_inst_paid_nonneg"),
        CheckConstraint("status IN ('upcoming', 'due', 'partly_paid', 'paid', 'overdue')", name="ck_inst_status_valid"),
        Index("ix_installments_due_date", "due_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    plan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("installment_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    amount_paisa: Mapped[int] = mapped_column(BigInteger, nullable=False)
    paid_paisa: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="upcoming")


class PaymentApplied(Base):
    __tablename__ = "payments_applied"
    __table_args__ = (
        CheckConstraint("amount_paisa > 0", name="ck_pay_applied_amount_positive"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    entry_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("ledger_entries.id", ondelete="RESTRICT"), nullable=False, index=True)
    installment_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("installments.id", ondelete="RESTRICT"), nullable=False, index=True)
    amount_paisa: Mapped[int] = mapped_column(BigInteger, nullable=False)


class Reminder(Base):
    __tablename__ = "reminders"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False, index=True)
    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False, index=True)
    installment_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("installments.id", ondelete="SET NULL"), nullable=True)
    channel: Mapped[str] = mapped_column(String(24), nullable=False, default="whatsapp")
    template_id: Mapped[str] = mapped_column(String(64), nullable=False, default="default")
    message_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class VoiceRequest(Base):
    __tablename__ = "voice_requests"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False, index=True)
    audio_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    transcript: Mapped[str] = mapped_column(Text, nullable=False, default="")
    parsed_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    final_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    provider: Mapped[str] = mapped_column(String(40), nullable=False, default="mock")
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    consent_training: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class AuditLog(Base):
    """Immutable audit trail written for every create/edit/reverse/reschedule (SEC-09)."""
    __tablename__ = "audit_log"
    __table_args__ = (
        Index("ix_audit_shop_entity", "shop_id", "entity", "entity_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False, index=True)
    actor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    entity: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    before: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    after: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class IdempotencyRecord(Base):
    """Stores Idempotency-Key responses per shop so retries never create duplicates."""
    __tablename__ = "idempotency_keys"
    __table_args__ = (
        UniqueConstraint("shop_id", "key", name="uq_idempotency_shop_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shop_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("shops.id", ondelete="CASCADE"), nullable=False, index=True)
    key: Mapped[str] = mapped_column(String(128), nullable=False)
    method: Mapped[str] = mapped_column(String(12), nullable=False)
    path: Mapped[str] = mapped_column(String(200), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)
    response_body: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
