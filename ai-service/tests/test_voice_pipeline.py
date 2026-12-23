"""
Unit & contract tests for ai-service VoicePipeline + MockProvider (PRD Section 8 & 15).
Uses MockProvider so CI never calls paid APIs.
"""
import sys
from pathlib import Path

AI_SERVICE_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = AI_SERVICE_DIR.parent / "backend"
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402

from adapters.mock_provider import MockEntityParser, MockSpeechToText  # noqa: E402
from pipeline import VoicePipeline  # noqa: E402
from schemas import CustomerCandidate, ShopContext  # noqa: E402
from app.main import app  # noqa: E402
from app.core.config import settings  # noqa: E402


def _make_context() -> ShopContext:
    return ShopContext(
        current_date="2026-12-23",
        customer_names=[
            CustomerCandidate(id="ali-raza", name="Ali Raza"),
            CustomerCandidate(id="tariq-mehmood", name="Tariq Mehmood"),
            CustomerCandidate(id="bilal-kiryana", name="Bilal Kiryana"),
            CustomerCandidate(id="bilal-ahmed", name="Bilal Ahmed"),
        ],
    )


def test_parse_installment_sentence_with_word_numbers():
    pipeline = VoicePipeline(stt=MockSpeechToText(), parser=MockEntityParser())
    entry, provider, _ = pipeline.parse_transcript(
        "Ali ko bees hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein",
        _make_context(),
    )
    assert provider == "text"
    assert entry.intent == "installment_plan"
    assert entry.total_amount.value == 20000
    assert entry.advance_amount.value == 5000
    assert entry.installment_count.value == 5
    assert entry.frequency.value == "monthly"
    assert entry.first_due_date.value is None
    assert entry.first_due_date.confidence == 0.0
    assert entry.matched_customer_ids == ["ali-raza"]
    assert entry.customer_name.value == "Ali Raza"


def test_parse_payment_received():
    pipeline = VoicePipeline(stt=MockSpeechToText(), parser=MockEntityParser())
    entry, _, _ = pipeline.parse_transcript(
        "Tariq se 3 hazar wasool hue",
        _make_context(),
    )
    assert entry.intent == "payment_received"
    assert entry.total_amount.value == 3000
    assert entry.matched_customer_ids == ["tariq-mehmood"]


def test_ambiguous_customer_forces_low_confidence():
    pipeline = VoicePipeline(stt=MockSpeechToText(), parser=MockEntityParser())
    entry, _, _ = pipeline.parse_transcript(
        "Bilal ko 1500 ka saman udhaar diya",
        _make_context(),
    )
    assert entry.intent == "credit_sale"
    assert set(entry.matched_customer_ids) == {"bilal-kiryana", "bilal-ahmed"}
    assert entry.customer_name.confidence < 0.7


def test_audio_pipeline_mock_stt():
    pipeline = VoicePipeline(stt=MockSpeechToText(), parser=MockEntityParser())
    entry, provider, _ = pipeline.parse_audio(
        b"RIFFmockdata",
        "voice.wav",
        _make_context(),
    )
    assert provider == "mock"
    assert entry.intent == "installment_plan"
    assert entry.total_amount.value == 20000
    assert entry.matched_customer_ids == ["ali-raza"]


def test_fastapi_voice_parse_endpoint_mock_mode():
    prev_provider = settings.AI_PROVIDER
    settings.AI_PROVIDER = "mock"
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/voice/parse",
            files={"audio": ("sample.m4a", b"fake-m4a-bytes", "audio/mp4")},
            data={
                "shop_customers": '[{"id": "ali-raza", "name": "Ali Raza"}]',
                "current_date": "2026-12-23",
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["provider"] == "mock"
        assert body["parsed"]["intent"] == "installment_plan"
        assert body["parsed"]["total_amount"]["value"] == 20000
        assert body["parsed"]["matched_customer_ids"] == ["ali-raza"]
    finally:
        settings.AI_PROVIDER = prev_provider
