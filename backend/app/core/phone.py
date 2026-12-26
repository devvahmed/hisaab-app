"""FR-05 Pakistani mobile number validation and E.164 normalization."""
import re
from typing import Optional


def normalize_pk_phone(raw: str) -> Optional[str]:
    """Normalize PK mobile number to '+923XXXXXXXXX', or return None if invalid."""
    if not raw:
        return None
    cleaned = re.sub(r"[\s\-()]", "", raw.strip())
    if cleaned.startswith("+92"):
        cleaned = cleaned[3:]
    elif cleaned.startswith("92"):
        cleaned = cleaned[2:]
    elif cleaned.startswith("0"):
        cleaned = cleaned[1:]
    if not re.fullmatch(r"3\d{9}", cleaned):
        return None
    return f"+92{cleaned}"
