"""Provider events encoded as OpenAI chat-completion chunks over SSE.

The reader is `_readSse` in apps/web/public/runtime/llm.js. Thinking never reaches this
module: the provider adapter does not turn it into events.
"""

import asyncio
import json
import logging
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass, replace
from typing import Any

from app.llm_proxy.events import (
    LlmEvent,
    ModelChanged,
    StreamFinished,
    StreamStarted,
    TextDelta,
    ToolArgumentsDelta,
    ToolCallStarted,
)

logger = logging.getLogger(__name__)

DECLINED_MESSAGE = "The model declined this request."
CUT_OFF_MESSAGE = "\n\n[The reply was cut off. Please try again.]"
DONE_LINE = "data: [DONE]\n\n"
FINISH_REASONS = {
    "end_turn": "stop",
    "tool_use": "tool_calls",
    "max_tokens": "length",
    "refusal": "content_filter",
}
DEFAULT_FINISH_REASON = "stop"

Delta = dict[str, Any]


@dataclass(frozen=True)
class ChunkMeta:
    chunk_id: str
    created: int

    @classmethod
    def new(cls) -> "ChunkMeta":
        return cls(chunk_id=f"chatcmpl-{uuid.uuid4().hex}", created=int(time.time()))


@dataclass(frozen=True)
class Usage:
    input_tokens: int
    output_tokens: int


@dataclass(frozen=True)
class StreamState:
    """What the stream has shown so far. `tool_blocks` holds each tool call's provider
    block index, so a call's position in it is the OpenAI tool-call index."""

    model: str = ""
    tool_blocks: tuple[int, ...] = ()
    has_text: bool = False
    input_tokens: int = 0
    output_tokens: int = 0
    stop_reason: str | None = None
    was_cut_off: bool = False


RecordUsage = Callable[[Usage], Awaitable[None]]

_settling: set[asyncio.Task[None]] = set()


def _tool_deltas(
    state: StreamState, event: ToolCallStarted | ToolArgumentsDelta
) -> tuple[StreamState, tuple[Delta, ...]]:
    if isinstance(event, ToolCallStarted):
        function = {"name": event.name, "arguments": ""}
        call = {
            "index": len(state.tool_blocks),
            "id": event.call_id,
            "type": "function",
            "function": function,
        }
        grown = replace(state, tool_blocks=(*state.tool_blocks, event.block_index))
        return grown, ({"tool_calls": [call]},)
    if event.block_index not in state.tool_blocks or not event.partial_json:
        return state, ()
    index = state.tool_blocks.index(event.block_index)
    piece = {"index": index, "function": {"arguments": event.partial_json}}
    return state, ({"tool_calls": [piece]},)


def apply_event(state: StreamState, event: LlmEvent) -> tuple[StreamState, tuple[Delta, ...]]:
    """The state after `event`, and the chunk deltas to send for it."""
    if isinstance(event, StreamStarted):
        started = replace(state, model=event.model, input_tokens=event.input_tokens)
        return started, ({"role": "assistant"},)
    if isinstance(event, ModelChanged):
        return replace(state, model=event.model), ()
    if isinstance(event, TextDelta):
        if not event.text:
            return state, ()
        return replace(state, has_text=True), ({"content": event.text},)
    if isinstance(event, StreamFinished):
        input_tokens = state.input_tokens if event.input_tokens is None else event.input_tokens
        finished = replace(
            state,
            stop_reason=event.stop_reason,
            input_tokens=input_tokens,
            output_tokens=event.output_tokens,
        )
        return finished, ()
    return _tool_deltas(state, event)


def _chunk(meta: ChunkMeta, model: str, choices: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "id": meta.chunk_id,
        "object": "chat.completion.chunk",
        "created": meta.created,
        "model": model,
        "choices": choices,
    }


def _choice(delta: Delta, finish_reason: str | None = None) -> list[dict[str, Any]]:
    return [{"index": 0, "delta": delta, "finish_reason": finish_reason}]


def _line(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload, separators=(',', ':'))}\n\n"


def closing_chunks(meta: ChunkMeta, state: StreamState) -> tuple[dict[str, Any], ...]:
    """A note for the visitor when one is due, then the finish chunk, then the usage chunk."""
    finish_reason = FINISH_REASONS.get(state.stop_reason or "", DEFAULT_FINISH_REASON)
    notes: tuple[str, ...] = ()
    if state.was_cut_off:
        finish_reason = DEFAULT_FINISH_REASON
        notes = (CUT_OFF_MESSAGE,)
    elif state.stop_reason == "refusal" and not state.has_text:
        notes = (DECLINED_MESSAGE,)
    usage = {
        "prompt_tokens": state.input_tokens,
        "completion_tokens": state.output_tokens,
        "total_tokens": state.input_tokens + state.output_tokens,
    }
    return (
        *(_chunk(meta, state.model, _choice({"content": note})) for note in notes),
        _chunk(meta, state.model, _choice({}, finish_reason)),
        {**_chunk(meta, state.model, []), "usage": usage},
    )


async def _settle(events: AsyncIterator[LlmEvent], record: RecordUsage, usage: Usage) -> None:
    try:
        await record(usage)
    except Exception as exc:
        # Class name only: a database error message can carry statement parameters.
        logger.error("LLM usage could not be recorded: %s", type(exc).__name__)
    close = getattr(events, "aclose", None)
    if close is not None:
        try:
            await close()
        except Exception as exc:
            logger.error("LLM upstream stream did not close cleanly: %s", type(exc).__name__)


async def _settle_shielded(
    events: AsyncIterator[LlmEvent], record: RecordUsage, usage: Usage
) -> None:
    """Record usage in a task of its own, so a visitor who aborts is still counted."""
    task = asyncio.ensure_future(_settle(events, record, usage))
    _settling.add(task)
    task.add_done_callback(_settling.discard)
    await asyncio.shield(task)


async def encode_stream(
    events: AsyncIterator[LlmEvent], meta: ChunkMeta, record: RecordUsage
) -> AsyncIterator[str]:
    """SSE lines for one reply. `record` gets the usage once, however the stream ends."""
    state = StreamState()
    try:
        async for event in events:
            state, deltas = apply_event(state, event)
            for delta in deltas:
                yield _line(_chunk(meta, state.model, _choice(delta)))
    except Exception as exc:
        # Class name only: provider error text can quote the conversation.
        logger.error("LLM stream failed mid-reply: %s", type(exc).__name__)
        state = replace(state, was_cut_off=True)
    finally:
        await _settle_shielded(events, record, Usage(state.input_tokens, state.output_tokens))
    for payload in closing_chunks(meta, state):
        yield _line(payload)
    yield DONE_LINE
