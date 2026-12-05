"""In-memory sliding-window rate limit. One process only: each worker counts on its own."""

import time
from collections import deque
from collections.abc import Callable

WINDOW_SECONDS = 60.0


class SlidingWindowRateLimiter:
    """Allows `limit` calls per key in any `window_seconds` span."""

    def __init__(
        self,
        limit: int,
        window_seconds: float = WINDOW_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limit = limit
        self._window_seconds = window_seconds
        self._clock = clock
        self._calls: dict[str, deque[float]] = {}

    @property
    def tracked_keys(self) -> int:
        return len(self._calls)

    def allow(self, key: str) -> bool:
        """Count one call for `key` and say whether it fits in the window."""
        now = self._clock()
        self._forget_expired(now)
        calls = self._calls.setdefault(key, deque())
        if len(calls) >= self._limit:
            return False
        calls.append(now)
        return True

    def _forget_expired(self, now: float) -> None:
        cutoff = now - self._window_seconds
        for key in list(self._calls):
            calls = self._calls[key]
            while calls and calls[0] <= cutoff:
                calls.popleft()
            if not calls:
                del self._calls[key]
