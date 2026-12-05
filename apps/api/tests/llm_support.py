"""Shared fakes and helpers for the LLM proxy tests."""

import json
from collections.abc import AsyncIterator, Sequence
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.config import Settings
from app.limits.ledger import get_ledger
from app.llm_proxy.events import (
    LlmEvent,
    LlmRequest,
    StreamFinished,
    StreamStarted,
    TextDelta,
    UpstreamError,
)
from app.llm_proxy.routes import get_llm_client
from app.main import create_app

SCOUT = {"Origin": "https://scout.example"}
MODEL = "claude-opus-5-5"
URL = "/v1/chat/completions"


def make_settings(**overrides: Any) -> Settings:
    """Every proxy value is set here, so a key in the shell's environment cannot leak in."""
    values: dict[str, Any] = {
        "database_url": "postgresql+asyncpg://user:pass@localhost:5433/db",
        "origin_scout": "https://scout.example",
        "origin_northwind": "https://northwind.example",
        "origin_kestrel": "https://kestrel.example",
        "origin_brightline": "https://brightline.example",
        "anthropic_api_key": "test-key-not-real",
        "anthropic_model": MODEL,
        "anthropic_effort": "low",
        "llm_max_tokens": 2048,
        "published_model_names": "alibaba/qwen3.8-flash",
        "llm_rate_limit_per_minute": 20,
        "trusted_proxy_hops": 0,
        "daily_token_budget": 2_000_000,
        "ip_hash_salt": "test-salt-0123456789",
        "llm_max_request_bytes": 262_144,
    }
    return Settings(_env_file=None, **{**values, **overrides})


TEXT_EVENTS: tuple[LlmEvent, ...] = (
    StreamStarted(model=MODEL, input_tokens=12),
    TextDelta(text="Hello"),
    TextDelta(text=" there"),
    StreamFinished(stop_reason="end_turn", input_tokens=12, output_tokens=5),
)


class FakeLlmClient:
    """Records each request and replays scripted events, with optional failures."""

    def __init__(
        self,
        events: Sequence[LlmEvent] = TEXT_EVENTS,
        error_before: Exception | None = None,
        error_after: Exception | None = None,
    ) -> None:
        self.events = tuple(events)
        self.error_before = error_before
        self.error_after = error_after
        self.requests: list[LlmRequest] = []

    async def stream(self, request: LlmRequest) -> AsyncIterator[LlmEvent]:
        self.requests.append(request)
        if self.error_before is not None:
            raise self.error_before
        for event in self.events:
            yield event
        if self.error_after is not None:
            raise self.error_after


@dataclass
class FakeLedger:
    used: int = 0
    records: list[tuple[str, str, int, int]] = field(default_factory=list)
    read_error: Exception | None = None
    write_error: Exception | None = None

    async def tokens_used_today(self) -> int:
        if self.read_error is not None:
            raise self.read_error
        return self.used

    async def record(
        self, origin: str, ip_hash: str, input_tokens: int, output_tokens: int
    ) -> None:
        if self.write_error is not None:
            raise self.write_error
        self.records.append((origin, ip_hash, input_tokens, output_tokens))


def make_app(
    client: FakeLlmClient | None = None,
    ledger: Any = None,
    settings: Settings | None = None,
):
    app = create_app(settings or make_settings())
    app.dependency_overrides[get_llm_client] = lambda: client
    app.dependency_overrides[get_ledger] = lambda: ledger if ledger is not None else FakeLedger()
    return app


def http_client(app) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


def chat_body(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "model": "alibaba/qwen3.8-flash",
        "messages": [{"role": "user", "content": "Hi"}],
        "stream": True,
    }
    return {**body, **overrides}


def parse_chunks(raw: str) -> list[Any]:
    """Every `data:` payload in order; the [DONE] marker stays a string."""
    payloads = [line[5:].strip() for line in raw.splitlines() if line.startswith("data:")]
    return [payload if payload == "[DONE]" else json.loads(payload) for payload in payloads]


def upstream_busy() -> UpstreamError:
    return UpstreamError(is_busy=True)


def _tool_call_slot(tool_calls: list[Any], piece: dict[str, Any], slots: dict[str, dict]) -> int:
    """Port of LlmClient.toolCallSlot in apps/web/public/runtime/llm.js."""
    raw_index = piece.get("index")
    index = raw_index if isinstance(raw_index, int) and not isinstance(raw_index, bool) else None
    slot = slots["by_id"].get(piece["id"]) if piece.get("id") else None
    if slot is None:
        slot = slots["by_index"].get(index)
        call = None if slot is None or slot >= len(tool_calls) else tool_calls[slot]
        name = (piece.get("function") or {}).get("name")
        second_name = index is None and name and call and call["function"]["name"]
        if not call or (piece.get("id") and call.get("id")) or second_name:
            is_free = index is not None and (index >= len(tool_calls) or not tool_calls[index])
            slot = index if is_free else len(tool_calls)
    slots["by_index"][index] = slot
    if piece.get("id"):
        slots["by_id"][piece["id"]] = slot
    return slot


def _apply_tool_piece(tool_calls: list[Any], piece: dict[str, Any], slots: dict[str, dict]) -> None:
    index = _tool_call_slot(tool_calls, piece, slots)
    while len(tool_calls) <= index:
        tool_calls.append(None)
    if not tool_calls[index]:
        tool_calls[index] = {
            "id": piece.get("id"),
            "type": "function",
            "function": {"name": "", "arguments": ""},
        }
    call = tool_calls[index]
    function = piece.get("function") or {}
    if piece.get("id"):
        call["id"] = piece["id"]
    if function.get("name"):
        call["function"]["name"] += function["name"]
    if function.get("arguments"):
        call["function"]["arguments"] += function["arguments"]


def _handle_chunk(chunk: dict[str, Any], result: dict[str, Any], slots: dict[str, dict]) -> None:
    if chunk.get("model"):
        result["model"] = chunk["model"]
    if chunk.get("usage"):
        result["usage"] = chunk["usage"]
    choices = chunk.get("choices") or []
    if not choices:
        return
    delta = choices[0].get("delta") or {}
    if delta.get("content"):
        result["content"] += delta["content"]
    for piece in delta.get("tool_calls") or []:
        _apply_tool_piece(result["toolCalls"], piece, slots)
    if choices[0].get("finish_reason"):
        result["finishReason"] = choices[0]["finish_reason"]


def read_sse(byte_chunks: Sequence[bytes]) -> dict[str, Any]:
    """Port of LlmClient._readSse: buffers bytes, splits on newlines, reads `data:` lines."""
    result: dict[str, Any] = {
        "content": "",
        "toolCalls": [],
        "finishReason": None,
        "usage": None,
        "model": None,
    }
    slots: dict[str, dict] = {"by_index": {}, "by_id": {}}
    buffer = b""
    for piece in byte_chunks:
        buffer += piece
        while b"\n" in buffer:
            raw_line, buffer = buffer.split(b"\n", 1)
            line = raw_line.decode("utf-8").strip()
            if not line.startswith("data:"):
                continue
            payload = line[5:].strip()
            if payload == "[DONE]":
                continue
            try:
                _handle_chunk(json.loads(payload), result, slots)
            except ValueError:
                continue
    return {**result, "toolCalls": [call for call in result["toolCalls"] if call]}
