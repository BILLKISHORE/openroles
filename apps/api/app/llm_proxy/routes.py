"""The LLM proxy the sites pay for: an OpenAI-compatible endpoint in front of Anthropic.

Every refusal is text/plain with a short message, because the runtime shows a text/plain
body to the visitor as written. No header from the browser is forwarded, and the
Authorization header is never read.
"""

import json
import logging
from collections.abc import AsyncIterator
from typing import Annotated, Any

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.responses import JSONResponse, PlainTextResponse, StreamingResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import Settings
from app.limits.client_ip import client_ip, hash_ip
from app.limits.ledger import UsageLedger, get_ledger
from app.limits.rate_limit import SlidingWindowRateLimiter
from app.llm_proxy.anthropic_client import AnthropicLlmClient
from app.llm_proxy.events import LlmClient, LlmEvent, LlmRequest, UpstreamError
from app.llm_proxy.schemas import NOT_AN_OBJECT, InvalidChatRequest, parse_chat_request
from app.llm_proxy.sse import ChunkMeta, Usage, encode_stream
from app.llm_proxy.translate import build_request

logger = logging.getLogger(__name__)

NOT_SET_UP = (
    "This site's free assistant is not set up yet. "
    "Add your own key in ⚙ AI model settings to keep going."
)
ORIGIN_DENIED = "This assistant only answers from its own sites."
RATE_LIMITED = "Too many requests. Wait a minute and try again."
ALLOWANCE_USED_UP = (
    "Today's free allowance on this site is used up. "
    "To keep going, add your own key in ⚙ AI model settings."
)
TOO_LARGE = "That conversation is too long for this assistant."
UNAVAILABLE = "The assistant is unavailable right now. Try again in a moment."
UPSTREAM_BUSY = "The assistant is busy. Try again in a moment."
UPSTREAM_FAILED = "The assistant could not answer. Please try again."
SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
MODEL_OWNER = "openroles"

router = APIRouter(prefix="/v1")


class ProxyError(Exception):
    """A refusal with a message written for the visitor."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


async def handle_proxy_error(_: Request, exc: Exception) -> PlainTextResponse:
    assert isinstance(exc, ProxyError)
    return PlainTextResponse(exc.message, status_code=exc.status_code)


def get_llm_client(request: Request) -> LlmClient | None:
    """FastAPI dependency: the provider client, or None when no key is configured."""
    return request.app.state.llm_client


ClientDep = Annotated[LlmClient | None, Depends(get_llm_client)]
LedgerDep = Annotated[UsageLedger, Depends(get_ledger)]


def _require_origin(request: Request, settings: Settings) -> str:
    origin = request.headers.get("origin")
    if origin is None or origin not in settings.allowed_origins:
        raise ProxyError(403, ORIGIN_DENIED)
    return origin


def _visitor_hash(request: Request, settings: Settings) -> str:
    peer = request.client.host if request.client else None
    forwarded_for = request.headers.get("x-forwarded-for")
    ip = client_ip(peer, forwarded_for, settings.trusted_proxy_hops)
    return hash_ip(ip, settings.ip_hash_salt.get_secret_value())


async def _read_body(request: Request, max_bytes: int) -> bytes:
    """The raw body, refused as soon as it is known to be over the limit."""
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > max_bytes:
        raise ProxyError(413, TOO_LARGE)
    body = b""
    async for piece in request.stream():
        body += piece
        if len(body) > max_bytes:
            raise ProxyError(413, TOO_LARGE)
    return body


def _llm_request(raw_body: bytes, settings: Settings) -> LlmRequest:
    try:
        body = json.loads(raw_body)
    except ValueError:
        raise ProxyError(400, NOT_AN_OBJECT) from None
    try:
        chat = parse_chat_request(body)
        return build_request(
            chat,
            model=settings.anthropic_model,
            max_tokens=settings.llm_max_tokens,
            effort=settings.anthropic_effort,
        )
    except InvalidChatRequest as exc:
        raise ProxyError(400, str(exc)) from None


async def _require_budget(ledger: UsageLedger, budget: int) -> None:
    try:
        used = await ledger.tokens_used_today()
    except (SQLAlchemyError, OSError) as exc:
        # Without a count the proxy cannot know the cap holds, so it refuses.
        logger.error("LLM budget could not be read: %s", type(exc).__name__)
        raise ProxyError(503, UNAVAILABLE) from None
    if used >= budget:
        raise ProxyError(429, ALLOWANCE_USED_UP)


async def _open_stream(client: LlmClient, llm_request: LlmRequest) -> AsyncIterator[LlmEvent]:
    """Start the provider call and wait for its first event, so a failure can still be a
    plain HTTP error instead of a broken stream."""
    events = aiter(client.stream(llm_request))
    try:
        first = await anext(events)
    except UpstreamError as exc:
        raise ProxyError(
            503 if exc.is_busy else 502, UPSTREAM_BUSY if exc.is_busy else UPSTREAM_FAILED
        ) from None
    except Exception as exc:
        logger.error("LLM stream did not start: %s", type(exc).__name__)
        raise ProxyError(502, UPSTREAM_FAILED) from None

    async def replay() -> AsyncIterator[LlmEvent]:
        yield first
        async for event in events:
            yield event

    return replay()


@router.post("/chat/completions")
async def chat_completions(
    request: Request, client: ClientDep, ledger: LedgerDep
) -> StreamingResponse:
    settings: Settings = request.app.state.settings
    origin = _require_origin(request, settings)
    if client is None:
        raise ProxyError(503, NOT_SET_UP)
    ip_hash = _visitor_hash(request, settings)
    limiter: SlidingWindowRateLimiter = request.app.state.llm_rate_limiter
    if not limiter.allow(ip_hash):
        raise ProxyError(429, RATE_LIMITED)
    raw_body = await _read_body(request, settings.llm_max_request_bytes)
    llm_request = _llm_request(raw_body, settings)
    await _require_budget(ledger, settings.daily_token_budget)
    events = await _open_stream(client, llm_request)

    async def record(usage: Usage) -> None:
        await ledger.record(origin, ip_hash, usage.input_tokens, usage.output_tokens)
        logger.info(
            "LLM reply sent origin=%s input_tokens=%s output_tokens=%s",
            origin,
            usage.input_tokens,
            usage.output_tokens,
        )

    lines = encode_stream(events, ChunkMeta.new(), record)
    return StreamingResponse(lines, media_type="text/event-stream", headers=SSE_HEADERS)


@router.get("/models")
async def list_models(request: Request) -> JSONResponse:
    """The names the agent network files publish, so the runtime's model check passes."""
    settings: Settings = request.app.state.settings
    models: list[dict[str, Any]] = [
        {"id": name, "object": "model", "created": 0, "owned_by": MODEL_OWNER}
        for name in settings.published_models
    ]
    return JSONResponse({"object": "list", "data": models})


def register_llm_proxy(app: FastAPI, settings: Settings) -> None:
    """Attach the proxy's state, its plain-text error handler and its routes."""
    key = settings.anthropic_key
    app.state.llm_client = AnthropicLlmClient(key) if key else None
    app.state.llm_rate_limiter = SlidingWindowRateLimiter(settings.llm_rate_limit_per_minute)
    app.add_exception_handler(ProxyError, handle_proxy_error)
    app.include_router(router)
