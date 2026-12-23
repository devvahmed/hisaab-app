"""
Deterministic MockProvider for dev, CI, and offline fallback (PRD Section 8).
Never calls any paid external API.
"""
import re
from typing import Dict, List, Optional

from interfaces import EntityParser, SpeechToText
from schemas import (
    ParsedEntry,
    ParsedFrequencyField,
    ParsedIntField,
    ParsedTextField,
    ShopContext,
    SpokenLanguage,
    TranscriptResult,
    VoiceIntent,
)

WORD_NUMBERS: Dict[str, float] = {
    "ek": 1, "aik": 1, "one": 1,
    "do": 2, "two": 2,
    "teen": 3, "three": 3,
    "char": 4, "chaar": 4, "four": 4,
    "panch": 5, "paanch": 5, "five": 5,
    "che": 6, "chay": 6, "six": 6,
    "saat": 7, "seven": 7,
    "aath": 8, "eight": 8,
    "nau": 9, "nine": 9,
    "das": 10, "ten": 10,
    "barah": 12, "twelve": 12,
    "pandrah": 15, "fifteen": 15,
    "bees": 20, "twenty": 20,
    "pachis": 25, "pachees": 25,
    "tees": 30,
    "chalis": 40,
    "pachas": 50,
    "saath": 60,
    "sattar": 70,
    "assi": 80,
    "nawwe": 90,
    "dedh": 1.5,
    "dhai": 2.5,
}

AMOUNT_RE = re.compile(
    r"\b(\d+|ek|aik|one|do|two|teen|three|char|chaar|four|panch|paanch|five|che|chay|six|"
    r"saat|seven|aath|eight|nau|nine|das|ten|barah|twelve|pandrah|fifteen|bees|twenty|"
    r"pachis|pachees|tees|chalis|pachas|saath|sattar|assi|nawwe|dedh|dhai)"
    r"\s*(hazar|hazaar|thousand|lakh|lac|sau|hundred|k)?\b",
    re.IGNORECASE,
)

KNOWN_ITEMS = [
    "phone", "mobile", "fridge", "ac", "bike", "motor", "tv", "led",
    "washing machine", "kapra", "kapray", "saman", "saaman", "rashan",
    "dawai", "laptop", "battery", "solar",
]


def _token_to_int(num_tok: str, unit: Optional[str] = None) -> Optional[int]:
    lower = num_tok.lower().strip()
    base: Optional[float] = float(int(lower)) if lower.isdigit() else WORD_NUMBERS.get(lower)
    if base is None or base <= 0:
        return None
    u = (unit or "").lower()
    mult = 1
    if u in ("hazar", "hazaar", "thousand", "k"):
        mult = 1000
    elif u in ("lakh", "lac"):
        mult = 100000
    elif u in ("sau", "hundred"):
        mult = 100
    val = int(round(base * mult))
    return val if val > 0 else None


def _detect_lang(text: str) -> SpokenLanguage:
    if any("\u0600" <= c <= "\u06FF" for c in text):
        return "urdu"
    if re.search(r"\b(ko|ka|ki|ke|diya|diye|baqi|kist|kiston|wasool|udhaar|mahine|hafte)\b", text, re.I):
        return "roman_urdu"
    return "english"


class MockSpeechToText(SpeechToText):
    """Fixed-fixture STT used in tests/CI when no live audio API is called."""

    def __init__(self, fixture_text: str = "Ali ko 20 hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein"):
        self.fixture_text = fixture_text

    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str = "audio.m4a",
        language_hint: Optional[str] = None,
    ) -> TranscriptResult:
        return TranscriptResult(
            transcript=self.fixture_text,
            confidence=0.95,
            language=_detect_lang(self.fixture_text),
            provider="mock",
        )


class MockEntityParser(EntityParser):
    """Deterministic rule-based parser used in dev/CI and as offline fallback."""

    def parse(self, transcript: str, context: ShopContext) -> ParsedEntry:
        text = transcript.strip()
        lower = text.lower()
        language = _detect_lang(text)

        has_kist = bool(re.search(r"\b(kist|kiston|kistein|qist|installment|installments)\b", lower))
        has_pay = bool(re.search(r"\b(wasool|wasooli|ada|paid|payment|wapas|mile|jama|received)\b", lower))
        has_sale = bool(re.search(r"\b(udhaar|udhar|diya|becha|credit|saman|saaman|phone|mobile|bike|fridge)\b", lower))

        intent: VoiceIntent = "unknown"
        if has_kist:
            intent = "installment_plan"
        elif has_pay and not has_sale:
            intent = "payment_received"
        elif has_sale:
            intent = "credit_sale"

        # Installment count
        inst_count = ParsedIntField()
        cm = re.search(
            r"\b(\d+|ek|do|teen|char|chaar|panch|paanch|che|chay|saat|aath|nau|das|barah)\s*"
            r"(?:kist|kiston|kistein|qist|installment|installments)\b",
            lower,
        )
        if cm:
            cnt = _token_to_int(cm.group(1))
            if cnt and 1 <= cnt <= 60:
                inst_count = ParsedIntField(value=cnt, confidence=0.9)

        # Advance amount
        adv = ParsedIntField()
        am = re.search(
            r"\b(\d+|ek|do|teen|char|chaar|panch|paanch|che|chay|saat|aath|nau|das|pandrah|bees|"
            r"pachis|tees|chalis|pachas|dedh|dhai)\s*(hazar|hazaar|thousand|lakh|lac|sau|hundred|k)?\s*"
            r"(?:ka\s+)?advance\b",
            lower,
        )
        if am:
            av = _token_to_int(am.group(1), am.group(2))
            if av:
                adv = ParsedIntField(value=av, confidence=0.94)

        # Total amount
        candidates: List[tuple[int, bool]] = []
        for m in AMOUNT_RE.finditer(lower):
            v = _token_to_int(m.group(1), m.group(2))
            if v and (m.group(2) or v >= 50):
                candidates.append((v, bool(m.group(2))))

        total = ParsedIntField()
        non_adv = next(
            (c for c in candidates if adv.value is None or c[0] != adv.value or len(candidates) == 1),
            None,
        )
        if non_adv:
            total = ParsedIntField(value=non_adv[0], confidence=0.96 if non_adv[1] else 0.8)
        elif adv.value is not None and candidates:
            total = ParsedIntField(value=candidates[0][0], confidence=0.65)

        # Frequency
        freq = ParsedFrequencyField()
        if re.search(r"\b(hafta|hafte|weekly|week)\b", lower):
            freq = ParsedFrequencyField(value="weekly", confidence=0.92)
        elif re.search(r"\b(mahina|mahine|mahana|monthly|month)\b", lower):
            freq = ParsedFrequencyField(value="monthly", confidence=0.9)
        elif intent == "installment_plan":
            freq = ParsedFrequencyField(value="monthly", confidence=0.6)

        # Item note
        item_note = ParsedTextField()
        matched_item = next((it for it in KNOWN_ITEMS if it in lower), None)
        if matched_item:
            item_note = ParsedTextField(value=matched_item.capitalize(), confidence=0.88)

        # Customer name guess from leading word ("Ali ko ...", "Tariq se ...")
        cust_name = ParsedTextField()
        nm = re.match(r"^\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+(?:ko|se|ne|ka|ki)\b", text, re.I)
        if nm:
            cust_name = ParsedTextField(value=nm.group(1).strip(), confidence=0.85)

        return ParsedEntry(
            intent=intent,
            customer_name=cust_name,
            total_amount=total,
            advance_amount=adv,
            installment_count=inst_count,
            frequency=freq,
            first_due_date=ParsedTextField(value=None, confidence=0.0),
            item_note=item_note,
            transcript=text,
            language=language,
        )
