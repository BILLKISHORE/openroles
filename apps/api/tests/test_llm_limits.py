import hashlib
import hmac

from app.limits.client_ip import client_ip, hash_ip
from app.limits.rate_limit import SlidingWindowRateLimiter


class ManualClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def test_rate_limiter_allows_up_to_the_limit_then_refuses():
    limiter = SlidingWindowRateLimiter(limit=3, clock=ManualClock())

    answers = [limiter.allow("a") for _ in range(4)]

    assert answers == [True, True, True, False]


def test_rate_limiter_counts_each_key_separately():
    limiter = SlidingWindowRateLimiter(limit=1, clock=ManualClock())

    assert limiter.allow("a") is True
    assert limiter.allow("b") is True
    assert limiter.allow("a") is False


def test_rate_limiter_window_slides_so_old_requests_stop_counting():
    clock = ManualClock()
    limiter = SlidingWindowRateLimiter(limit=2, clock=clock)
    limiter.allow("a")
    clock.now += 30
    limiter.allow("a")

    clock.now += 31
    first_after_slide = limiter.allow("a")
    second_after_slide = limiter.allow("a")

    assert first_after_slide is True
    assert second_after_slide is False


def test_rate_limiter_forgets_keys_whose_window_emptied():
    clock = ManualClock()
    limiter = SlidingWindowRateLimiter(limit=2, clock=clock)
    limiter.allow("a")

    clock.now += 61
    limiter.allow("b")

    assert limiter.tracked_keys == 1


def test_client_ip_is_the_socket_peer_when_no_proxy_is_trusted():
    assert client_ip("10.0.0.1", "1.2.3.4, 5.6.7.8", trusted_hops=0) == "10.0.0.1"


def test_client_ip_takes_the_nth_address_from_the_right_of_forwarded_for():
    forwarded = "9.9.9.9, 1.2.3.4, 5.6.7.8"

    assert client_ip("10.0.0.1", forwarded, trusted_hops=1) == "5.6.7.8"
    assert client_ip("10.0.0.1", forwarded, trusted_hops=2) == "1.2.3.4"


def test_client_ip_falls_back_to_the_peer_when_forwarded_for_is_too_short_or_missing():
    assert client_ip("10.0.0.1", "5.6.7.8", trusted_hops=2) == "10.0.0.1"
    assert client_ip("10.0.0.1", None, trusted_hops=1) == "10.0.0.1"
    assert client_ip(None, None, trusted_hops=0) == "unknown"


def test_hash_ip_is_a_keyed_hash_and_never_the_raw_ip():
    hashed = hash_ip("1.2.3.4", "pepper")

    expected = hmac.new(b"pepper", b"1.2.3.4", hashlib.sha256).hexdigest()
    assert hashed == expected
    assert "1.2.3.4" not in hashed
    assert hash_ip("1.2.3.4", "other-salt") != hashed
