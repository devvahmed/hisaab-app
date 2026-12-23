"""
Groq Whisper SpeechToText adapter (PRD Section 8 MVP adapter).
"""
from typing import Optional
from groq import Groq

from interfaces import SpeechToText
from schemas import SpokenLanguage, TranscriptResult


def _map_language(raw_lang: Optional[str], text: str) -> SpokenLanguage:
    if any("\u0600" <= ch <= "\u06FF" for ch in text):
        return "urdu"
    lang = (raw_lang or "").lower()
    if lang.startswith("ur"):
        return "urdu"
    if lang.startswith("en") and not any(
        w in text.lower().split() for w in ("ko", "ka", "ki", "ke", "diya", "kist", "kiston", "udhaar", "baqi")
    ):
        return "english"
    return "roman_urdu"


class GroqWhisperSTT(SpeechToText):
    """Groq Whisper STT using whisper-large-v3-turbo (or whisper-large-v3)."""

    def __init__(self, api_key: str, model: str = "whisper-large-v3-turbo", timeout_s: float = 6.0):
        self.client = Groq(api_key=api_key, timeout=timeout_s)
        self.model = model

    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str = "audio.m4a",
        language_hint: Optional[str] = None,
    ) -> TranscriptResult:
        effective_lang = language_hint if language_hint in ("ur", "en") else "ur"
        kwargs = {
            "file": (filename, audio_bytes),
            "model": self.model,
            "temperature": 0,
            "response_format": "verbose_json",
            "language": effective_lang,
            "prompt": "Pakistani shopkeeper ledger in Urdu and Roman Urdu: udhaar, kist, kiston, baqaya, advance, wasooli, hazar, lakh.",
        }

        result = self.client.audio.transcriptions.create(**kwargs)
        text = (getattr(result, "text", "") or "").strip()
        detected = getattr(result, "language", None)
        return TranscriptResult(
            transcript=text,
            confidence=0.92 if text else 0.0,
            language=_map_language(detected, text),
            provider=f"groq:{self.model}",
        )
