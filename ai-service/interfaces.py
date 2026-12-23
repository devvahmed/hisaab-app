"""
Provider abstraction interfaces (PRD Section 8 mandatory design rule).
No app or business code imports a vendor SDK directly.
"""
from abc import ABC, abstractmethod
from typing import Optional

from schemas import ParsedEntry, ShopContext, TranscriptResult


class SpeechToText(ABC):
    """Converts raw audio bytes (m4a/wav/webm) into text transcript + confidence."""

    @abstractmethod
    def transcribe(
        self,
        audio_bytes: bytes,
        filename: str = "audio.m4a",
        language_hint: Optional[str] = None,
    ) -> TranscriptResult:
        """Transcribe audio bytes into a TranscriptResult."""
        raise NotImplementedError


class EntityParser(ABC):
    """Extracts a schema-validated ParsedEntry from a transcript and shop context."""

    @abstractmethod
    def parse(self, transcript: str, context: ShopContext) -> ParsedEntry:
        """Parse transcript into ParsedEntry JSON."""
        raise NotImplementedError
