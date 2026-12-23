"""Initial PRD Section 11 schema + customer_balances view.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-23
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("phone", sa.String(20), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_phone", "users", ["phone"], unique=True)

    op.create_table(
        "shops",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("owner_name", sa.String(120), nullable=False, server_default=""),
        sa.Column("city", sa.String(80), nullable=False, server_default="Karachi"),
        sa.Column("currency", sa.String(8), nullable=False, server_default="PKR"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_shops_owner_id", "shops", ["owner_id"])

    op.create_table(
        "customers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("phone_e164", sa.String(20), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("shop_id", "phone_e164", name="uq_customers_shop_phone"),
    )
    op.create_index("ix_customers_shop_id", "customers", ["shop_id"])
    op.create_index("ix_customers_shop_archived", "customers", ["shop_id", "archived_at"])

    op.create_table(
        "installment_plans",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("total_paisa", sa.BigInteger(), nullable=False),
        sa.Column("advance_paisa", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("count", sa.Integer(), nullable=False),
        sa.Column("frequency", sa.String(16), nullable=False),
        sa.Column("custom_day", sa.Integer(), nullable=True),
        sa.Column("first_due_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("total_paisa > 0", name="ck_plan_total_positive"),
        sa.CheckConstraint("advance_paisa >= 0 AND advance_paisa <= total_paisa", name="ck_plan_advance_valid"),
        sa.CheckConstraint("count >= 1", name="ck_plan_count_positive"),
        sa.CheckConstraint("frequency IN ('weekly', 'monthly', 'custom')", name="ck_plan_frequency_valid"),
        sa.CheckConstraint("status IN ('active', 'completed')", name="ck_plan_status_valid"),
        sa.CheckConstraint("custom_day IS NULL OR (custom_day >= 1 AND custom_day <= 31)", name="ck_plan_custom_day_valid"),
    )
    op.create_index("ix_installment_plans_shop_id", "installment_plans", ["shop_id"])
    op.create_index("ix_installment_plans_customer_id", "installment_plans", ["customer_id"])

    op.create_table(
        "ledger_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("type", sa.String(24), nullable=False),
        sa.Column("direction", sa.String(16), nullable=True),
        sa.Column("amount_paisa", sa.BigInteger(), nullable=False),
        sa.Column("plan_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("installment_plans.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("reverses_entry_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ledger_entries.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("note", sa.Text(), nullable=False, server_default=""),
        sa.Column("source", sa.String(16), nullable=False, server_default="manual"),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("type IN ('credit_sale', 'payment', 'adjustment', 'reversal')", name="ck_ledger_type_valid"),
        sa.CheckConstraint("direction IS NULL OR direction IN ('increase', 'decrease')", name="ck_ledger_direction_valid"),
        sa.CheckConstraint("amount_paisa > 0", name="ck_ledger_amount_positive"),
        sa.CheckConstraint("source IN ('voice', 'manual')", name="ck_ledger_source_valid"),
    )
    op.create_index("ix_ledger_entries_shop_id", "ledger_entries", ["shop_id"])
    op.create_index("ix_ledger_entries_customer_id", "ledger_entries", ["customer_id"])
    op.create_index("ix_ledger_shop_customer_created", "ledger_entries", ["shop_id", "customer_id", "created_at"])

    op.create_table(
        "installments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("plan_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("installment_plans.id", ondelete="CASCADE"), nullable=False),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("amount_paisa", sa.BigInteger(), nullable=False),
        sa.Column("paid_paisa", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(16), nullable=False, server_default="upcoming"),
        sa.UniqueConstraint("plan_id", "seq", name="uq_installment_plan_seq"),
        sa.CheckConstraint("seq >= 1", name="ck_inst_seq_positive"),
        sa.CheckConstraint("amount_paisa >= 0", name="ck_inst_amount_nonneg"),
        sa.CheckConstraint("paid_paisa >= 0", name="ck_inst_paid_nonneg"),
        sa.CheckConstraint("status IN ('upcoming', 'due', 'partly_paid', 'paid', 'overdue')", name="ck_inst_status_valid"),
    )
    op.create_index("ix_installments_plan_id", "installments", ["plan_id"])
    op.create_index("ix_installments_due_date", "installments", ["due_date"])

    op.create_table(
        "payments_applied",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("entry_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ledger_entries.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("installment_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("installments.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("amount_paisa", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("amount_paisa > 0", name="ck_pay_applied_amount_positive"),
    )
    op.create_index("ix_payments_applied_entry_id", "payments_applied", ["entry_id"])
    op.create_index("ix_payments_applied_installment_id", "payments_applied", ["installment_id"])

    op.create_table(
        "reminders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("customer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("installment_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("installments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("channel", sa.String(24), nullable=False, server_default="whatsapp"),
        sa.Column("template_id", sa.String(64), nullable=False, server_default="default"),
        sa.Column("message_text", sa.Text(), nullable=False, server_default=""),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_reminders_shop_id", "reminders", ["shop_id"])
    op.create_index("ix_reminders_customer_id", "reminders", ["customer_id"])

    op.create_table(
        "voice_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("audio_url", sa.Text(), nullable=True),
        sa.Column("transcript", sa.Text(), nullable=False, server_default=""),
        sa.Column("parsed_json", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("final_json", postgresql.JSONB(), nullable=True),
        sa.Column("provider", sa.String(40), nullable=False, server_default="mock"),
        sa.Column("latency_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("consent_training", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_voice_requests_shop_id", "voice_requests", ["shop_id"])

    op.create_table(
        "audit_log",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("action", sa.String(64), nullable=False),
        sa.Column("entity", sa.String(64), nullable=False),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("before", postgresql.JSONB(), nullable=True),
        sa.Column("after", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_log_shop_id", "audit_log", ["shop_id"])
    op.create_index("ix_audit_shop_entity", "audit_log", ["shop_id", "entity", "entity_id"])

    op.create_table(
        "idempotency_keys",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("shop_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("key", sa.String(128), nullable=False),
        sa.Column("method", sa.String(12), nullable=False),
        sa.Column("path", sa.String(200), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("response_body", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("shop_id", "key", name="uq_idempotency_shop_key"),
    )
    op.create_index("ix_idempotency_keys_shop_id", "idempotency_keys", ["shop_id"])

    # PRD Section 11 Integrity Rule #3:
    # Customer balance = credit sales minus payments plus adjustments, excluding reversed entries.
    op.execute(
        """
        CREATE OR REPLACE VIEW customer_balances AS
        SELECT
            c.id AS customer_id,
            c.shop_id AS shop_id,
            COALESCE(
                SUM(
                    CASE
                        WHEN le.id IS NULL THEN 0
                        WHEN EXISTS (
                            SELECT 1 FROM ledger_entries rev
                            WHERE rev.type = 'reversal'
                              AND rev.reverses_entry_id = le.id
                        ) THEN 0
                        WHEN le.type = 'credit_sale' THEN le.amount_paisa
                        WHEN le.type = 'payment' THEN -le.amount_paisa
                        WHEN le.type = 'adjustment' AND le.direction = 'decrease' THEN -le.amount_paisa
                        WHEN le.type = 'adjustment' THEN le.amount_paisa
                        ELSE 0
                    END
                ),
                0
            )::BIGINT AS balance_paisa
        FROM customers c
        LEFT JOIN ledger_entries le
            ON le.customer_id = c.id AND le.shop_id = c.shop_id
        GROUP BY c.id, c.shop_id;
        """
    )


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS customer_balances;")
    op.drop_table("idempotency_keys")
    op.drop_table("audit_log")
    op.drop_table("voice_requests")
    op.drop_table("reminders")
    op.drop_table("payments_applied")
    op.drop_table("installments")
    op.drop_table("ledger_entries")
    op.drop_table("installment_plans")
    op.drop_table("customers")
    op.drop_table("shops")
    op.drop_table("users")
