"""PRD Section 12 structured API error helpers."""
import uuid
from typing import Optional
from fastapi import HTTPException


def api_error(
    status_code: int,
    code: str,
    message: str,
    *,
    retryable: bool = False,
    field: Optional[str] = None,
) -> HTTPException:
    return HTTPException(
        status_code=status_code,
        detail={
            "code": code,
            "message": message,
            "retryable": retryable,
            "field": field,
            "trace_id": uuid.uuid4().hex[:12],
        },
    )
