"""
Shared ParsedEntry contract (PRD Section 8) between AI service, Backend, and Mobile.
"""
from typing import List, Literal, Optional
from pydantic import BaseModel, Field

VoiceIntent = Literal["credit_sale", "payment_received", "installment_plan", "unknown"]
PlanFrequency = Literal["weekly", "monthly", "custom"]
SpokenLanguage = Literal["roman_urdu", "urdu", "english"]


class ParsedTextField(BaseModel):
    value: Optional[str] = None
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)


class ParsedIntField(BaseModel):
    value: Optional[int] = None
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)


class ParsedFrequencyField(BaseModel):
    value: Optional[PlanFrequency] = None
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)


class CustomerCandidate(BaseModel):
    id: str
    name: str


class ParsedEntry(BaseModel):
    intent: VoiceIntent = "unknown"
    customer_name: ParsedTextField = Field(default_factory=ParsedTextField)
    total_amount: ParsedIntField = Field(default_factory=ParsedIntField)
    advance_amount: ParsedIntField = Field(default_factory=ParsedIntField)
    installment_count: ParsedIntField = Field(default_factory=ParsedIntField)
    frequency: ParsedFrequencyField = Field(default_factory=ParsedFrequencyField)
    first_due_date: ParsedTextField = Field(default_factory=ParsedTextField)
    item_note: ParsedTextField = Field(default_factory=ParsedTextField)
    transcript: str = ""
    language: SpokenLanguage = "roman_urdu"
    matched_customer_ids: List[str] = Field(default_factory=list)


class TranscriptResult(BaseModel):
    transcript: str
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    language: SpokenLanguage = "roman_urdu"
    provider: str = "mock"


class ShopContext(BaseModel):
    customer_names: List[CustomerCandidate] = Field(default_factory=list)
    current_date: str = ""
