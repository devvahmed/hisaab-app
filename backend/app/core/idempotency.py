"""Idempotency-Key persistence per shop so retries never create duplicates (PRD Section 11 & 12)."""
import uuid
from typing import Any, Optional, Tuple

from fastapi.encoders import jsonable_encoder
from sqlalchemy.orm import Session

from app.db.models import IdempotencyRecord


def get_idempotent_response(
    db: Session,
    shop_id: uuid.UUID,
    key: Optional[str],
) -> Optional[Tuple[int, dict[str, Any]]]:
    if not key or not key.strip():
        return None
    clean_key = key.strip()[:128]
    rec = (
        db.query(IdempotencyRecord)
        .filter(IdempotencyRecord.shop_id == shop_id, IdempotencyRecord.key == clean_key)
        .first()
    )
    if not rec:
        return None
    return rec.status_code, rec.response_body


def store_idempotent_response(
    db: Session,
    shop_id: uuid.UUID,
    key: Optional[str],
    method: str,
    path: str,
    status_code: int,
    body: Any,
) -> None:
    if not key or not key.strip():
        return
    clean_key = key.strip()[:128]
    exists = (
        db.query(IdempotencyRecord)
        .filter(IdempotencyRecord.shop_id == shop_id, IdempotencyRecord.key == clean_key)
        .first()
    )
    if exists:
        return
    rec = IdempotencyRecord(
        shop_id=shop_id,
        key=clean_key,
        method=method.upper()[:12],
        path=path[:200],
        status_code=status_code,
        response_body=jsonable_encoder(body),
    )
    db.add(rec)
