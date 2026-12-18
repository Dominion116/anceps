"""Checks that code makes, so nothing depends on a model being careful."""

from __future__ import annotations

import json
import os
import re
from typing import Any

from .config import MAX_PROGRAM_LINES, MAX_SPEC_WORDS

_SECRETS = [
    re.compile(r"org_[A-Za-z0-9]+"),
    re.compile(r"sk-ant-[A-Za-z0-9_\-]{8,}"),
    re.compile(r"gsk_[A-Za-z0-9]{8,}"),
]
_KEY_VARS = ("ANTHROPIC_API_KEY", "GROQ_API_KEY")


def redact(text: str) -> str:
    """Remove keys and organisation IDs before anything is stored, logged or shown."""
    for name in _KEY_VARS:
        value = os.environ.get(name, "")
        if len(value) >= 8:
            text = text.replace(value, "[removed]")
    for pattern in _SECRETS:
        text = pattern.sub("[removed]", text)
    return text


def contains_secret(text: str) -> bool:
    return redact(text) != text


def normalize(text: str) -> str:
    """One space between words, straight quotes: layout never decides a quote check."""
    text = text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    return " ".join(text.split())


def check_quote(spec: str, quote: str | None) -> bool:
    """True when the quoted words appear in the spec exactly, apart from spacing."""
    if not quote or not quote.strip():
        return False
    return normalize(quote) in normalize(spec)


def count_in_spec(spec: str, sentence: str) -> int:
    return normalize(spec).count(normalize(sentence)) if sentence.strip() else 0


def replace_once(spec: str, before: str, after: str) -> str | None:
    """Swap one sentence for another, keeping the spec's own spacing. None if it does not fit."""
    if not before.strip():
        return f"{spec.rstrip()} {after.strip()}"
    words = before.split()
    pattern = r"\s+".join(re.escape(word) for word in words)
    matches = list(re.finditer(pattern, spec))
    if len(matches) != 1:
        return None
    found = matches[0]
    return spec[: found.start()] + after.strip() + spec[found.end() :]


def spec_within_limit(spec: str) -> bool:
    return len(spec.split()) <= MAX_SPEC_WORDS


def program_problem(code: str) -> str | None:
    if not isinstance(code, str) or not code.strip():
        return "The program is empty. Write the whole function and submit it again."
    if "solve" not in code:
        return "The program has no function called solve."
    if len(code.splitlines()) > MAX_PROGRAM_LINES:
        return f"The program is longer than {MAX_PROGRAM_LINES} lines. Make it shorter."
    return None


def request_within_limit(text: str, max_tokens: int = 6000) -> bool:
    """A rough guard, four characters to a token, on what we ourselves send."""
    return len(text) // 4 <= max_tokens


def parse_json(value: Any) -> Any:
    """Accept JSON text, with or without a code fence, or a value that is already parsed."""
    if not isinstance(value, str):
        return value
    text = value.strip()
    fenced = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL)
    if fenced:
        text = fenced.group(1)
    return json.loads(text)
