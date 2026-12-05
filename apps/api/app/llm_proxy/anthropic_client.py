"""The only module that imports the Anthropic SDK.

It sends one streaming Messages request and turns the SDK's events into the proxy's own
event types. Thinking blocks and their deltas are dropped here, so they cannot reach a
visitor. Request rules for Claude Opus 5.5: no `thinking` field, no `budget_tokens`, no
`temperature` or `top_p`, `tool_choice` only ever `auto`, and depth set by
`output_config.effort`.
"""

import logging
from collections.abc import AsyncIterator, Iterator
from typing import Any

import anthropic

from app.llm_proxy.events import (
    LlmEvent,
    LlmRequest,
    ModelChanged,
    StreamFinished,
    StreamStarted,
    TextDelta,
    ToolArgumentsDelta,
    ToolCallStarted,
    UpstreamError,
)

logger = logging.getLogger(__name__)

# When the requested model declines for policy reasons, the API retries on the model's
# server-defined fallback. Field and header as typed in the SDK's beta message params.
FALLBACK_BETA = "server-side-fallback-2026-07-01"
FALLBACKS = "default"
BUSY_STATUS_CODES = frozenset({429, 529})


def _request_kwargs(request: LlmRequest) -> dict[str, Any]:
    kwargs: dict[str, Any] = {
        "model": request.model,
        "max_tokens": request.max_tokens,
        "messages": list(request.messages),
        "output_config": {"effort": request.effort},
        "fallbacks": FALLBACKS,
        "betas": [FALLBACK_BETA],
    }
    if request.system:
        kwargs["system"] = request.system
    if request.tools:
        kwargs["tools"] = list(request.tools)
        kwargs["tool_choice"] = {"type": "auto"}
    return kwargs


def _input_tokens(usage: Any) -> int | None:
    """Everything billed as input: fresh tokens plus cache writes and reads."""
    if usage.input_tokens is None:
        return None
    cached = (usage.cache_creation_input_tokens or 0) + (usage.cache_read_input_tokens or 0)
    return usage.input_tokens + cached


def _block_start(event: Any) -> Iterator[LlmEvent]:
    block = event.content_block
    if block.type == "tool_use":
        yield ToolCallStarted(block_index=event.index, call_id=block.id, name=block.name)
    elif block.type == "fallback":
        yield ModelChanged(model=block.to.model)


def _block_delta(event: Any) -> Iterator[LlmEvent]:
    delta = event.delta
    if delta.type == "text_delta":
        yield TextDelta(text=delta.text)
    elif delta.type == "input_json_delta":
        yield ToolArgumentsDelta(block_index=event.index, partial_json=delta.partial_json)


def convert_event(event: Any) -> Iterator[LlmEvent]:
    """The proxy events for one SDK stream event.

    Only raw API event types are read. The SDK's stream helper also yields derived events
    (`text`, `thinking`, `input_json` and others) that repeat the raw ones, and those fall
    through here with nothing emitted.
    """
    if event.type == "message_start":
        message = event.message
        yield StreamStarted(model=message.model, input_tokens=_input_tokens(message.usage) or 0)
    elif event.type == "content_block_start":
        yield from _block_start(event)
    elif event.type == "content_block_delta":
        yield from _block_delta(event)
    elif event.type == "message_delta":
        yield StreamFinished(
            stop_reason=event.delta.stop_reason,
            input_tokens=_input_tokens(event.usage),
            output_tokens=event.usage.output_tokens or 0,
        )


class AnthropicLlmClient:
    """Streams one Messages call. The key comes from the caller, never from a request."""

    def __init__(
        self, api_key: str, http_client: Any = None, max_retries: int | None = None
    ) -> None:
        options: dict[str, Any] = {"api_key": api_key}
        if http_client is not None:
            options["http_client"] = http_client
        if max_retries is not None:
            options["max_retries"] = max_retries
        self._client = anthropic.AsyncAnthropic(**options)

    async def stream(self, request: LlmRequest) -> AsyncIterator[LlmEvent]:
        try:
            async with self._client.beta.messages.stream(**_request_kwargs(request)) as stream:
                async for event in stream:
                    for converted in convert_event(event):
                        yield converted
        except anthropic.APIStatusError as exc:
            # Status and class only: the error body can quote the conversation.
            logger.error("Anthropic answered %s (%s)", exc.status_code, type(exc).__name__)
            raise UpstreamError(is_busy=exc.status_code in BUSY_STATUS_CODES) from None
        except anthropic.APIError as exc:
            logger.error("Anthropic call failed: %s", type(exc).__name__)
            raise UpstreamError(is_busy=False) from None
