"""OpenAI chat-completions messages and tools, rewritten for Anthropic's Messages API."""

import json
from typing import Any

from app.llm_proxy.events import LlmRequest
from app.llm_proxy.schemas import ChatMessage, ChatRequest, InvalidChatRequest, Tool

SYSTEM_ROLES = ("system", "developer")
EMPTY_SCHEMA: dict[str, Any] = {"type": "object", "properties": {}}
FIRST_MUST_BE_USER = "Invalid request. The first message must be a user message, and there is none."
LAST_IS_ASSISTANT = "Invalid request. The last message must not be an assistant message."
TOOL_NEEDS_CALL_ID = "Invalid request. A tool message needs a tool_call_id."

Block = dict[str, Any]
Turn = tuple[str, list[Block]]


class TranslationError(InvalidChatRequest):
    """The conversation has a shape Anthropic's API does not take."""


def _plain_text(content: str | tuple[dict[str, Any], ...] | None) -> list[str]:
    """The text pieces of an OpenAI `content`, which is a string or a list of parts."""
    if content is None:
        return []
    if isinstance(content, str):
        return [content]
    return [part["text"] for part in content if isinstance(part.get("text"), str)]


def _text_blocks(content: str | tuple[dict[str, Any], ...] | None) -> list[Block]:
    return [{"type": "text", "text": text} for text in _plain_text(content) if text.strip()]


def _tool_input(arguments: str) -> dict[str, Any]:
    try:
        parsed = json.loads(arguments)
    except ValueError:
        return {}
    return parsed if isinstance(parsed, dict) else {}


def _tool_use_blocks(message: ChatMessage) -> list[Block]:
    return [
        {
            "type": "tool_use",
            "id": call.id,
            "name": call.function.name,
            "input": _tool_input(call.function.arguments),
        }
        for call in message.tool_calls or ()
    ]


def _tool_result_block(message: ChatMessage) -> Block:
    if not message.tool_call_id:
        raise TranslationError(TOOL_NEEDS_CALL_ID)
    return {
        "type": "tool_result",
        "tool_use_id": message.tool_call_id,
        "content": "\n".join(_plain_text(message.content)),
    }


def _turn(message: ChatMessage) -> Turn:
    """One message as an Anthropic role and its blocks. A tool result is a user block."""
    if message.role == "tool":
        return ("user", [_tool_result_block(message)])
    if message.role == "assistant":
        return ("assistant", _text_blocks(message.content) + _tool_use_blocks(message))
    return ("user", _text_blocks(message.content))


def _merge(turns: list[Turn]) -> tuple[dict[str, Any], ...]:
    """Drop empty turns and join neighbours of one role, so roles alternate."""
    merged: list[Turn] = []
    for role, blocks in turns:
        if not blocks:
            continue
        if merged and merged[-1][0] == role:
            merged = [*merged[:-1], (role, merged[-1][1] + blocks)]
        else:
            merged = [*merged, (role, blocks)]
    return tuple({"role": role, "content": blocks} for role, blocks in merged)


def _from_first_user(messages: tuple[dict[str, Any], ...]) -> tuple[dict[str, Any], ...]:
    """Drop assistant turns before the first user turn.

    The runtime keeps only the last 24 history entries (engine.js), so a long chat can
    reach the proxy starting with an assistant reply, and Anthropic needs a user turn first.
    """
    for position, message in enumerate(messages):
        if message["role"] == "user":
            return messages[position:]
    return ()


def _tool(tool: Tool) -> dict[str, Any]:
    function = tool.function
    described = {"description": function.description} if function.description else {}
    return {"name": function.name, **described, "input_schema": function.parameters or EMPTY_SCHEMA}


def build_request(chat: ChatRequest, *, model: str, max_tokens: int, effort: str) -> LlmRequest:
    """Translate a validated chat request. The browser's own `model` is never read."""
    system_texts = [
        text
        for message in chat.messages
        if message.role in SYSTEM_ROLES
        for text in _plain_text(message.content)
        if text.strip()
    ]
    turns = [_turn(message) for message in chat.messages if message.role not in SYSTEM_ROLES]
    messages = _from_first_user(_merge(turns))
    if not messages:
        raise TranslationError(FIRST_MUST_BE_USER)
    if messages[-1]["role"] == "assistant":
        raise TranslationError(LAST_IS_ASSISTANT)
    return LlmRequest(
        model=model,
        max_tokens=max_tokens,
        effort=effort,
        system="\n\n".join(system_texts) or None,
        messages=messages,
        tools=tuple(_tool(tool) for tool in chat.tools or ()),
    )
