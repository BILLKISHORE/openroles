"""Which address a request came from, and the salted hash stored in its place."""

import hashlib
import hmac

UNKNOWN_IP = "unknown"


def client_ip(peer: str | None, forwarded_for: str | None, trusted_hops: int) -> str:
    """The visitor's address.

    With `trusted_hops` reverse proxies in front, each appends the address it saw to
    X-Forwarded-For, so the visitor is the Nth address from the right. Anything further
    left is whatever the client chose to send, so it is never used.
    """
    if trusted_hops > 0 and forwarded_for:
        addresses = [part.strip() for part in forwarded_for.split(",") if part.strip()]
        if len(addresses) >= trusted_hops:
            return addresses[-trusted_hops]
    return peer or UNKNOWN_IP


def hash_ip(ip: str, salt: str) -> str:
    """A keyed hash of the address. Without the secret salt it cannot be matched to an IP."""
    return hmac.new(salt.encode(), ip.encode(), hashlib.sha256).hexdigest()
