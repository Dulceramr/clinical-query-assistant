"""Who may use the AI feature, and how often.

On a public server anyone could press the AI button, and every press uses the
free AI quota. Two protections:

- Access codes (AI_ACCESS_CODES): if set, a request needs one of them. Give a
  different code to each recruiter, so you can see who used it and remove a
  code without affecting the others.
- Daily limits: per code (AI_DAILY_LIMIT_PER_CODE) and for the whole server
  (AI_DAILY_LIMIT).

Counters live in memory: they start again when the server restarts (free
hosting restarts after being idle). That is enough for a demo; a bigger app
would keep them in a database.
"""
import hmac
import threading
from collections import Counter
from collections.abc import Mapping
from datetime import date

DEFAULT_DAILY_LIMIT = 50
DEFAULT_DAILY_LIMIT_PER_CODE = 10


class AccessDenied(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class AIAccessGuard:
    def __init__(self, codes: list[str], daily_limit: int, per_code_daily_limit: int):
        self.codes = codes
        self.daily_limit = daily_limit
        self.per_code_daily_limit = per_code_daily_limit
        self._day: date | None = None
        self._total = 0
        self._by_code: Counter[str | None] = Counter()
        self._lock = threading.Lock()  # FastAPI runs sync endpoints in several threads

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> "AIAccessGuard":
        codes = [c.strip() for c in env.get("AI_ACCESS_CODES", "").split(",") if c.strip()]
        return cls(
            codes=codes,
            daily_limit=_positive_int(env, "AI_DAILY_LIMIT", DEFAULT_DAILY_LIMIT),
            per_code_daily_limit=_positive_int(env, "AI_DAILY_LIMIT_PER_CODE", DEFAULT_DAILY_LIMIT_PER_CODE),
        )

    @property
    def code_required(self) -> bool:
        return bool(self.codes)

    def check_code(self, code: str | None) -> None:
        """Raises AccessDenied (401) if codes are configured and this one is not valid."""
        if not self.code_required:
            return
        # compare_digest takes the same time for any wrong code (no timing hints).
        valid = code is not None and any(
            hmac.compare_digest(code.encode(), known.encode()) for known in self.codes
        )
        if not valid:
            raise AccessDenied(
                401, "A valid access code is needed to use AI drafts on this server.",
            )

    def count(self, code: str | None, today: date) -> None:
        """Counts one AI request, or raises AccessDenied (429) if a limit is reached."""
        with self._lock:
            if self._day != today:
                self._day, self._total = today, 0
                self._by_code.clear()

            if self._total >= self.daily_limit:
                raise AccessDenied(
                    429, "This demo reached its AI limit for today. Please try again tomorrow.",
                )
            if self.code_required and self._by_code[code] >= self.per_code_daily_limit:
                raise AccessDenied(
                    429, "This access code reached its AI daily limit. Please try again tomorrow.",
                )
            self._total += 1
            self._by_code[code] += 1


def _positive_int(env: Mapping[str, str], name: str, default: int) -> int:
    raw = env.get(name)
    if raw is None or raw.strip() == "":
        return default
    if not raw.strip().isdigit() or int(raw) < 1:
        raise ValueError(f"{name} must be a whole number of 1 or more, got {raw!r}.")
    return int(raw)
