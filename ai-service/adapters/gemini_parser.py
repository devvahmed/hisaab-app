"""
Gemini Flash EntityParser adapter (PRD Section 8 MVP adapter).
"""
import json
from typing import Any, Dict

from google import genai
from google.genai import types

from interfaces import EntityParser
from schemas import ParsedEntry, ShopContext

SYSTEM_PROMPT = """You are an AI parser for a Pakistani shopkeeper's udhaar (credit) and installment ledger app.
Convert the shopkeeper's spoken sentence (in Urdu, Roman Urdu, or English) into STRICT JSON matching this exact schema:
{
  "intent": "credit_sale | payment_received | installment_plan | unknown",
  "customer_name": { "value": string | null, "confidence": number 0..1 },
  "total_amount": { "value": integer_rupees | null, "confidence": number 0..1 },
  "advance_amount": { "value": integer_rupees | null, "confidence": number 0..1 },
  "installment_count": { "value": integer | null, "confidence": number 0..1 },
  "frequency": { "value": "weekly" | "monthly" | "custom" | null, "confidence": number 0..1 },
  "first_due_date": { "value": "YYYY-MM-DD" | null, "confidence": number 0..1 },
  "item_note": { "value": string | null, "confidence": number 0..1 },
  "transcript": string,
  "language": "roman_urdu" | "urdu" | "english"
}

RULES:
1. Convert number words in Urdu/Roman Urdu/English to integers: e.g. "bees hazar" -> 20000, "dhai lakh" -> 250000, "dedh hazar" -> 1500, "paanch kiston" -> 5.
2. NEVER invent missing values: if a field is not mentioned in the sentence, set "value": null and "confidence": 0.0.
3. All money amounts are integer RUPEES (e.g. 20000, not 20000.0).
4. If installments ("kist", "kiston", "installment") are mentioned, intent MUST be "installment_plan".
5. If the input transcript is in Urdu script (Arabic/Nastaliq) or Hindi (Devanagari), convert "transcript", "customer_name", and "item_note" into clean, natural Roman Urdu (Latin script, e.g. "Ali ko 20 hazar ka phone diya") and set "language": "roman_urdu".
6. Return ONLY valid JSON (no markdown fences, no commentary)."""


class GeminiFlashParser(EntityParser):
    """EntityParser backed by Gemini Flash with structured JSON output and 1 auto-retry."""

    def __init__(self, api_key: str, model: str = "gemini-2.5-flash"):
        self.client = genai.Client(api_key=api_key)
        self.model = model

    def parse(self, transcript: str, context: ShopContext) -> ParsedEntry:
        customer_list = ", ".join(c.name for c in context.customer_names[:100]) or "none"
        user_prompt = (
            f"Current date: {context.current_date or 'unknown'}\n"
            f"Known shop customers: {customer_list}\n"
            f"Spoken sentence: {transcript}"
        )

        last_err: Exception | None = None
        for attempt in range(2):  # 1 automatic retry on invalid JSON (PRD Section 8)
            retry_note = "\nPrevious output was invalid JSON; output ONLY raw valid JSON." if attempt == 1 else ""
            response = self.client.models.generate_content(
                model=self.model,
                contents=user_prompt + retry_note,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=0.0,
                    response_mime_type="application/json",
                ),
            )
            raw_text = (response.text or "").strip()
            try:
                data: Dict[str, Any] = json.loads(raw_text)
                data.setdefault("transcript", transcript)
                return ParsedEntry.model_validate(data)
            except Exception as exc:
                last_err = exc

        raise ValueError(f"GeminiFlashParser failed after retry: {last_err}")
