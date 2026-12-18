from __future__ import annotations

import re

ORG_ID = re.compile(r"org_[A-Za-z0-9]+")


def redact(text: str) -> str:
    return ORG_ID.sub("org_[removed]", text)


def check_quote(spec: str, quote: str | None) -> bool:
    """True when a quoted sentence appears word for word in the spec."""
    if not quote:
        return False
    return quote in spec


def spec_within_limit(spec: str, max_words: int = 400) -> bool:
    return len(spec.split()) <= max_words


def program_within_limit(code: str, max_lines: int = 80) -> bool:
    return len(code.splitlines()) <= max_lines


def request_within_limit(prompt: str, max_tokens: int = 6000) -> bool:
    """Rough token guard: four characters per token."""
    return len(prompt) // 4 <= max_tokens
