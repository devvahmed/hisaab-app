"""
VoicePipeline: orchestrates STT -> EntityParser -> Customer Resolution -> Validation (PRD Section 8).
"""
import re
import time
from typing import List, Optional, Tuple

from interfaces import EntityParser, SpeechToText
from schemas import CustomerCandidate, ParsedEntry, ShopContext


def resolve_customer_candidates(
    spoken_name: Optional[str],
    transcript: str,
    customers: List[CustomerCandidate],
) -> Tuple[List[str], float]:
    """
    Resolve customer name against the shop's customer list (exact, then fuzzy/first-word match).
    Returns (matched_ids, confidence_adjustment).
    """
    if not customers:
        return [], 0.0

    target = (spoken_name or "").strip().lower()
    lower_tx = transcript.lower()

    exact_ids: List[str] = []
    partial_ids: List[str] = []

    for c in customers:
        cname = c.name.strip().lower()
        if not cname:
            continue
        if (target and cname == target) or cname in lower_tx:
            exact_ids.append(c.id)
            continue
        first_word = cname.split()[0]
        if len(first_word) >= 2:
            if (target and first_word in target) or re.search(rf"\b{re.escape(first_word)}\b", lower_tx):
                partial_ids.append(c.id)

    matched = exact_ids if exact_ids else partial_ids
    if len(matched) == 1:
        return matched, 0.93
    if len(matched) >= 2:
        return matched, 0.45  # Ambiguous: forces confirm highlight (US-07)
    return [], 0.4


def validate_business_rules(entry: ParsedEntry) -> ParsedEntry:
    """Enforce PRD Section 8 validation: amounts > 0, advance <= total, missing => null."""
    if entry.total_amount.value is not None and entry.total_amount.value <= 0:
        entry.total_amount.value = None
        entry.total_amount.confidence = 0.0

    if entry.advance_amount.value is not None and entry.advance_amount.value < 0:
        entry.advance_amount.value = None
        entry.advance_amount.confidence = 0.0

    if (
        entry.total_amount.value is not None
        and entry.advance_amount.value is not None
        and entry.advance_amount.value > entry.total_amount.value
    ):
        entry.advance_amount.confidence = min(entry.advance_amount.confidence, 0.4)

    return entry


class VoicePipeline:
    """End-to-end voice parse pipeline behind swappable STT + EntityParser adapters."""

    def __init__(
        self,
        stt: SpeechToText,
        parser: EntityParser,
        fallback_parser: Optional[EntityParser] = None,
    ):
        self.stt = stt
        self.parser = parser
        self.fallback_parser = fallback_parser

    def parse_audio(
        self,
        audio_bytes: bytes,
        filename: str,
        context: ShopContext,
        language_hint: Optional[str] = None,
    ) -> Tuple[ParsedEntry, str, int]:
        started = time.perf_counter()
        stt_res = self.stt.transcribe(audio_bytes, filename=filename, language_hint=language_hint)
        parsed = self._parse_with_fallback(stt_res.transcript, context)
        latency_ms = int((time.perf_counter() - started) * 1000)
        return parsed, stt_res.provider, latency_ms

    def parse_transcript(
        self,
        transcript: str,
        context: ShopContext,
    ) -> Tuple[ParsedEntry, str, int]:
        started = time.perf_counter()
        parsed = self._parse_with_fallback(transcript, context)
        latency_ms = int((time.perf_counter() - started) * 1000)
        return parsed, "text", latency_ms

    def _parse_with_fallback(self, transcript: str, context: ShopContext) -> ParsedEntry:
        if not transcript.strip():
            return ParsedEntry(transcript="")

        try:
            entry = self.parser.parse(transcript, context)
        except Exception:
            if self.fallback_parser is None:
                raise
            entry = self.fallback_parser.parse(transcript, context)

        matched_ids, conf = resolve_customer_candidates(
            entry.customer_name.value,
            entry.transcript or transcript,
            context.customer_names,
        )
        entry.matched_customer_ids = matched_ids
        if len(matched_ids) == 1:
            matched_cust = next((c for c in context.customer_names if c.id == matched_ids[0]), None)
            if matched_cust:
                entry.customer_name.value = matched_cust.name
                entry.customer_name.confidence = max(entry.customer_name.confidence, conf)
        elif len(matched_ids) >= 2:
            entry.customer_name.confidence = min(entry.customer_name.confidence or 0.45, 0.45)

        return validate_business_rules(entry)
