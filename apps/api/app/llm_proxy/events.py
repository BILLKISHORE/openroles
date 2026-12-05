"""What the proxy asks of a model provider, with no provider SDK in sight.

Routes, translation and SSE encoding depend only on these types. The one module that
imports the Anthropic SDK turns its stream into these events, and tests inject a fake.
"""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class LlmRequest:
    """One Anthropic Messages call. `messages` and `tools` are already in Anthropic's shape."""

    model: str
    max_tokens: int
    effort: str
    system: str | None
    messages: tuple[dict[str, Any], ...]
    tools: tuple[dict[str, Any], ...]


@dataclass(frozen=True)
class StreamStarted:
    model: str
    input_tokens: int


@dataclass(frozen=True)
class ModelChanged:
    """A server-side fallback handed the reply to another model."""

    model: str


@dataclass(frozen=True)
class TextDelta:
    text: str


@dataclass(frozen=True)
class ToolCallStarted:
    block_index: int
    call_id: str
    name: str


@dataclass(frozen=True)
class ToolArgumentsDelta:
    block_index: int
    partial_json: str


@dataclass(frozen=True)
class StreamFinished:
    """`input_tokens` is None when the provider sent no new count at the end."""

    stop_reason: str | None
    input_tokens: int | None
    output_tokens: int


LlmEvent = (
    StreamStarted | ModelChanged | TextDelta | ToolCallStarted | ToolArgumentsDelta | StreamFinished
)


class UpstreamError(Exception):
    """The provider call failed. Carries no provider message, so nothing leaks to logs."""

    def __init__(self, is_busy: bool) -> None:
        super().__init__("upstream busy" if is_busy else "upstream failed")
        self.is_busy = is_busy


class LlmClient(Protocol):
    def stream(self, request: LlmRequest) -> AsyncIterator[LlmEvent]: ...
