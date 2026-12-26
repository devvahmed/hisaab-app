"""
DB-backed Voice parse & confirm endpoints (PRD Section 8 & 12):
- POST /api/v1/voice/parse
- POST /api/v1/voice/{voice_request_id}/confirm
"""
import asyncio
import json
import logging
import sys
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, File, Form, Header, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.idempotency import get_idempotent_response, store_idempotent_response
from app.core.ledger_math import write_audit_log
from app.db.models import Customer, VoiceRequest
from app.db.session import get_db

# Make sibling `ai-service/` importable as a clean package boundary
AI_SERVICE_DIR = Path(__file__).resolve().parents[4] / "ai-service"
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

from adapters.gemini_parser import GeminiFlashParser  # noqa: E402
from adapters.groq_stt import GroqWhisperSTT  # noqa: E402
from adapters.mock_provider import MockEntityParser, MockSpeechToText  # noqa: E402
from pipeline import VoicePipeline  # noqa: E402
from schemas import CustomerCandidate, ParsedEntry, ShopContext  # noqa: E402

logger = logging.getLogger("sbortix.voice")
router = APIRouter(prefix="/voice", tags=["Voice AI"])


def _check_daily_cap_db(db: Session, shop_id: uuid.UUID) -> None:
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    count = (
        db.query(func.count(VoiceRequest.id))
        .filter(VoiceRequest.shop_id == shop_id, VoiceRequest.created_at >= today_start)
        .scalar()
        or 0
    )
    if count >= settings.DAILY_VOICE_CAP_PER_SHOP:
        raise api_error(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "VOICE_QUOTA_EXCEEDED",
            "Daily voice request cap reached for this shop.",
        )


def build_voice_pipeline() -> VoicePipeline:
    """Build VoicePipeline based on config flags (swap adapters via env)."""
    mock_stt = MockSpeechToText()
    mock_parser = MockEntityParser()

    if settings.AI_PROVIDER == "mock":
        return VoicePipeline(stt=mock_stt, parser=mock_parser)

    stt = (
        GroqWhisperSTT(api_key=settings.GROQ_API_KEY, model=settings.GROQ_STT_MODEL)
        if settings.GROQ_API_KEY
        else mock_stt
    )
    parser = (
        GeminiFlashParser(api_key=settings.GEMINI_API_KEY, model=settings.GEMINI_PARSER_MODEL)
        if settings.GEMINI_API_KEY
        else mock_parser
    )
    return VoicePipeline(stt=stt, parser=parser, fallback_parser=mock_parser)


def _parse_customers_json(raw: Optional[str]) -> List[CustomerCandidate]:
    if not raw:
        return []
    try:
        items = json.loads(raw)
        if not isinstance(items, list):
            return []
        return [
            CustomerCandidate(id=str(item["id"]), name=str(item["name"]))
            for item in items
            if isinstance(item, dict) and item.get("id") and item.get("name")
        ]
    except Exception:
        return []


@router.post("/parse")
async def parse_voice_entry(
    audio: Optional[UploadFile] = File(default=None),
    transcript: Optional[str] = Form(default=None),
    shop_customers: Optional[str] = Form(default=None),
    current_date: Optional[str] = Form(default=None),
    language_hint: Optional[str] = Form(default=None),
    consent_training: bool = Form(default=False),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    if audio is None and not (transcript and transcript.strip()):
        raise api_error(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_AUDIO_OR_TRANSCRIPT",
            "Provide either an audio file or a transcript.",
            field="audio",
        )

    _check_daily_cap_db(db, ctx.shop.id)

    # Always prefer real shop customers from Postgres for accurate matching
    db_customers = (
        db.query(Customer)
        .filter(Customer.shop_id == ctx.shop.id, Customer.archived_at.is_(None))
        .all()
    )
    if db_customers:
        candidates = [CustomerCandidate(id=str(c.id), name=c.name) for c in db_customers]
    else:
        candidates = _parse_customers_json(shop_customers)

    context = ShopContext(
        customer_names=candidates,
        current_date=current_date or date.today().isoformat(),
    )
    pipeline = build_voice_pipeline()

    try:
        if audio is not None:
            audio_bytes = await audio.read()
            if not audio_bytes:
                raise ValueError("Uploaded audio file is empty")
            filename = audio.filename or "audio.m4a"
            parsed, provider, latency_ms = await asyncio.wait_for(
                asyncio.to_thread(
                    pipeline.parse_audio,
                    audio_bytes,
                    filename,
                    context,
                    language_hint,
                ),
                timeout=8.0,
            )
        else:
            parsed, provider, latency_ms = await asyncio.wait_for(
                asyncio.to_thread(
                    pipeline.parse_transcript,
                    transcript.strip(),
                    context,
                ),
                timeout=8.0,
            )
    except asyncio.TimeoutError:
        logger.warning("Voice parse timed out after 8s; returning manual fallback")
        fallback_text = (transcript or "").strip()
        parsed = MockEntityParser().parse(fallback_text, context) if fallback_text else ParsedEntry()
        provider = "timeout_fallback"
        latency_ms = 8000
    except Exception as exc:
        logger.exception("Voice parse error: %s", exc)
        raise api_error(
            status.HTTP_502_BAD_GATEWAY,
            "VOICE_PARSE_FAILED",
            "Could not parse voice entry; please enter manually.",
            retryable=True,
        )

    parsed_dict = parsed.model_dump()
    vr = VoiceRequest(
        shop_id=ctx.shop.id,
        audio_url=None,
        transcript=parsed.transcript or (transcript or ""),
        parsed_json=parsed_dict,
        provider=provider,
        latency_ms=latency_ms,
        consent_training=bool(consent_training),
    )
    db.add(vr)
    db.commit()
    db.refresh(vr)

    return {
        "voice_request_id": str(vr.id),
        "provider": provider,
        "latency_ms": latency_ms,
        "parsed": parsed_dict,
    }


class VoiceConfirmRequest(BaseModel):
    final_json: dict[str, Any] = Field(default_factory=dict)
    ledger_entry_id: Optional[str] = None
    consent_training: Optional[bool] = None


@router.post("/{voice_request_id}/confirm")
def confirm_voice_entry(
    voice_request_id: uuid.UUID,
    body: VoiceConfirmRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    cached = get_idempotent_response(db, ctx.shop.id, idempotency_key)
    if cached:
        return cached[1]

    vr = (
        db.query(VoiceRequest)
        .filter(VoiceRequest.id == voice_request_id, VoiceRequest.shop_id == ctx.shop.id)
        .first()
    )
    if not vr:
        raise api_error(
            status.HTTP_404_NOT_FOUND,
            "VOICE_REQUEST_NOT_FOUND",
            "Voice request not found for this shop.",
        )

    final_payload = dict(body.final_json)
    if body.ledger_entry_id:
        final_payload["ledger_entry_id"] = body.ledger_entry_id
    vr.final_json = final_payload
    if body.consent_training is not None:
        vr.consent_training = body.consent_training

    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="voice.confirmed",
        entity="voice_request",
        entity_id=vr.id,
        after=final_payload,
    )

    resp = {
        "voice_request_id": str(vr.id),
        "confirmed": True,
        "final_json": vr.final_json,
    }
    store_idempotent_response(
        db,
        ctx.shop.id,
        idempotency_key,
        "POST",
        f"/api/v1/voice/{voice_request_id}/confirm",
        200,
        resp,
    )
    db.commit()
    return resp
