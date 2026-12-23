"""
Voice parse endpoint (PRD Section 8 & 12): POST /api/v1/voice/parse.

Uses the provider-agnostic `ai-service/` layer (Groq Whisper + Gemini Flash,
with MockProvider fallback in dev/CI or when keys are missing).
"""
import asyncio
import json
import logging
import sys
import uuid
from datetime import date
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.core.config import settings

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

# In-memory daily cap tracker per shop (PRD Section 8 cost guard: default 200/day)
_daily_voice_counts: Dict[str, int] = {}


def _check_daily_cap(shop_key: str) -> None:
    today_key = f"{shop_key}:{date.today().isoformat()}"
    count = _daily_voice_counts.get(today_key, 0)
    if count >= settings.DAILY_VOICE_CAP_PER_SHOP:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "VOICE_QUOTA_EXCEEDED",
                "message": "Daily voice request cap reached for this shop.",
                "retryable": False,
                "field": None,
                "trace_id": uuid.uuid4().hex[:12],
            },
        )
    _daily_voice_counts[today_key] = count + 1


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
        out: List[CustomerCandidate] = []
        for item in items:
            if isinstance(item, dict) and item.get("id") and item.get("name"):
                out.append(CustomerCandidate(id=str(item["id"]), name=str(item["name"])))
        return out
    except Exception:
        return []


@router.post("/parse")
async def parse_voice_entry(
    audio: Optional[UploadFile] = File(default=None),
    transcript: Optional[str] = Form(default=None),
    shop_customers: Optional[str] = Form(default=None),
    current_date: Optional[str] = Form(default=None),
    language_hint: Optional[str] = Form(default=None),
    shop_id: str = Form(default="default_shop"),
):
    """
    Accepts either an uploaded audio file (m4a/wav/webm) or a raw transcript,
    runs STT -> EntityParser -> customer resolution -> business validation
    with an 8-second end-to-end timeout (PRD Section 8).
    """
    if audio is None and not (transcript and transcript.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "MISSING_AUDIO_OR_TRANSCRIPT",
                "message": "Provide either an audio file or a transcript.",
                "retryable": False,
                "field": "audio",
                "trace_id": uuid.uuid4().hex[:12],
            },
        )

    _check_daily_cap(shop_id)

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
        fallback = MockEntityParser().parse(fallback_text, context) if fallback_text else ParsedEntry()
        return {
            "voice_request_id": f"vr_{uuid.uuid4().hex[:12]}",
            "provider": "timeout_fallback",
            "latency_ms": 8000,
            "parsed": fallback.model_dump(),
        }
    except Exception as exc:
        logger.exception("Voice parse error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "VOICE_PARSE_FAILED",
                "message": "Could not parse voice entry; please enter manually.",
                "retryable": True,
                "field": None,
                "trace_id": uuid.uuid4().hex[:12],
            },
        )

    return {
        "voice_request_id": f"vr_{uuid.uuid4().hex[:12]}",
        "provider": provider,
        "latency_ms": latency_ms,
        "parsed": parsed.model_dump(),
    }
