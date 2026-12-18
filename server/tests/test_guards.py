from __future__ import annotations

from anceps.guards import check_quote, program_within_limit, request_within_limit, spec_within_limit


def test_check_quote():
    spec = "Members get 10% off their order."
    assert check_quote(spec, "Members get 10% off their order.") is True
    assert check_quote(spec, "Members get 20% off their order.") is False
    assert check_quote(spec, None) is False


def test_spec_limit():
    short = "a " * 399
    long = "a " * 401
    assert spec_within_limit(short) is True
    assert spec_within_limit(long) is False


def test_program_limit():
    short = "\n".join("x" for _ in range(80))
    long = "\n".join("x" for _ in range(81))
    assert program_within_limit(short) is True
    assert program_within_limit(long) is False


def test_request_limit():
    assert request_within_limit("a" * 24000) is True   # 6000 tokens
    assert request_within_limit("a" * 24004) is False   # 6001 tokens
