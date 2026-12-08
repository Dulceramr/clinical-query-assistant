"""Access codes and daily limits for the AI feature (protects the free AI quota)."""
from datetime import timedelta

import pytest

from app.ai_access import AccessDenied, AIAccessGuard
from tests.factories import TODAY


def guard(codes=(), daily=50, per_code=10):
    return AIAccessGuard(codes=list(codes), daily_limit=daily, per_code_daily_limit=per_code)


# --- Access codes ---

def test_without_codes_configured_no_code_is_needed():
    g = guard()
    assert g.code_required is False
    g.check_code(None)  # does not raise


def test_with_codes_configured_a_code_is_needed():
    g = guard(codes=["acme-ana"])
    assert g.code_required is True
    with pytest.raises(AccessDenied) as error:
        g.check_code(None)
    assert error.value.status_code == 401
    assert "access code" in error.value.message.lower()


@pytest.mark.parametrize("code", ["wrong", "", "ACME-ANA", "acme-ana ", "acme"])
def test_wrong_codes_are_rejected(code):
    with pytest.raises(AccessDenied) as error:
        guard(codes=["acme-ana"]).check_code(code)
    assert error.value.status_code == 401


def test_any_configured_code_works():
    g = guard(codes=["acme-ana", "interview-2026"])
    g.check_code("acme-ana")
    g.check_code("interview-2026")


# --- Daily limits ---

def test_each_code_has_its_own_daily_limit():
    g = guard(codes=["a", "b"], per_code=2)
    g.count("a", TODAY)
    g.count("a", TODAY)

    with pytest.raises(AccessDenied) as error:
        g.count("a", TODAY)
    assert error.value.status_code == 429

    g.count("b", TODAY)  # another recruiter is not affected


def test_the_whole_server_has_a_daily_limit():
    g = guard(codes=["a", "b"], daily=3, per_code=10)
    g.count("a", TODAY)
    g.count("a", TODAY)
    g.count("b", TODAY)

    with pytest.raises(AccessDenied) as error:
        g.count("b", TODAY)
    assert error.value.status_code == 429
    assert "today" in error.value.message.lower()


def test_without_codes_only_the_server_limit_applies():
    g = guard(daily=2, per_code=1)
    g.count(None, TODAY)
    g.count(None, TODAY)
    with pytest.raises(AccessDenied):
        g.count(None, TODAY)


def test_limits_start_again_the_next_day():
    g = guard(codes=["a"], daily=1, per_code=1)
    g.count("a", TODAY)
    with pytest.raises(AccessDenied):
        g.count("a", TODAY)

    g.count("a", TODAY + timedelta(days=1))  # does not raise


def test_a_rejected_request_is_not_counted():
    g = guard(codes=["a", "b"], daily=2, per_code=1)
    g.count("a", TODAY)
    with pytest.raises(AccessDenied):
        g.count("a", TODAY)  # over the code limit: must not use the server limit
    g.count("b", TODAY)


# --- Settings from environment variables ---

def test_reads_settings_from_the_environment():
    g = AIAccessGuard.from_env({
        "AI_ACCESS_CODES": " acme-ana, interview-2026 ,, ",
        "AI_DAILY_LIMIT": "20",
        "AI_DAILY_LIMIT_PER_CODE": "5",
    })
    assert g.codes == ["acme-ana", "interview-2026"]
    assert (g.daily_limit, g.per_code_daily_limit) == (20, 5)


def test_safe_defaults_when_nothing_is_set():
    g = AIAccessGuard.from_env({})
    assert g.code_required is False
    assert (g.daily_limit, g.per_code_daily_limit) == (50, 10)


@pytest.mark.parametrize("value", ["abc", "-1", "0", "1.5"])
def test_invalid_limits_stop_the_server_with_a_clear_message(value):
    with pytest.raises(ValueError, match="AI_DAILY_LIMIT"):
        AIAccessGuard.from_env({"AI_DAILY_LIMIT": value})
