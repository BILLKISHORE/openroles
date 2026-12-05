"""The OpenAI chat-completions request the runtime sends. Unknown fields are ignored."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.careers.responses import validation_message

MAX_MESSAGES = 200
MAX_TOOLS = 64
TOOL_NAME_PATTERN = r"^[A-Za-z0-9_-]{1,64}$"
NOT_AN_OBJECT = "Invalid request. The body must be a JSON object."


class InvalidChatRequest(ValueError):
    """The request cannot be served. The message is safe to show the visitor."""


class _Model(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")


class FunctionCall(_Model):
    name: str
    arguments: str = ""


class ToolCall(_Model):
    id: str
    function: FunctionCall


class ChatMessage(_Model):
    role: Literal["system", "developer", "user", "assistant", "tool"]
    content: str | tuple[dict[str, Any], ...] | None = None
    tool_calls: tuple[ToolCall, ...] | None = None
    tool_call_id: str | None = None


class ToolFunction(_Model):
    name: str = Field(pattern=TOOL_NAME_PATTERN)
    description: str | None = None
    parameters: dict[str, Any] | None = None


class Tool(_Model):
    function: ToolFunction


class ChatRequest(_Model):
    messages: tuple[ChatMessage, ...] = Field(min_length=1, max_length=MAX_MESSAGES)
    stream: Literal[True]
    tools: tuple[Tool, ...] | None = Field(default=None, max_length=MAX_TOOLS)


def parse_chat_request(body: object) -> ChatRequest:
    """Validate a decoded JSON body. The error names fields and reasons, never the input."""
    if not isinstance(body, dict):
        raise InvalidChatRequest(NOT_AN_OBJECT)
    try:
        return ChatRequest.model_validate(body)
    except ValidationError as exc:
        errors = exc.errors(include_input=False, include_url=False, include_context=False)
        raise InvalidChatRequest(validation_message(errors)) from None
