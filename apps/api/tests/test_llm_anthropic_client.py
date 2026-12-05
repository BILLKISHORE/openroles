"""The SDK adapter, driven over real Anthropic SSE bytes through a mock HTTP transport."""

import json

import httpx2
import pytest

from app.llm_proxy.anthropic_client import AnthropicLlmClient
from app.llm_proxy.events import (
    LlmRequest,
    ModelChanged,
    StreamFinished,
    StreamStarted,
    TextDelta,
    ToolArgumentsDelta,
    ToolCallStarted,
    UpstreamError,
)

REQUEST = LlmRequest(
    model="claude-opus-5-5",
    max_tokens=2048,
    effort="low",
    system="You are Scout.",
    messages=({"role": "user", "content": [{"type": "text", "text": "Weather in Paris?"}]},),
    tools=({"name": "get_weather", "input_schema": {"type": "object", "properties": {}}},),
)

MESSAGE = {
    "id": "msg_1",
    "type": "message",
    "role": "assistant",
    "model": "claude-opus-5-5",
    "content": [],
    "stop_reason": None,
    "stop_sequence": None,
    "usage": {"input_tokens": 25, "cache_read_input_tokens": 5, "output_tokens": 1},
}


def block_start(index, block):
    return ("content_block_start", {"index": index, "content_block": block})


def block_delta(index, delta):
    return ("content_block_delta", {"index": index, "delta": delta})


def block_stop(index):
    return ("content_block_stop", {"index": index})


UPSTREAM_EVENTS = [
    ("message_start", {"message": MESSAGE}),
    block_start(0, {"type": "thinking", "thinking": "", "signature": ""}),
    block_delta(0, {"type": "thinking_delta", "thinking": "SECRET REASONING"}),
    block_delta(0, {"type": "signature_delta", "signature": "c2ln"}),
    block_stop(0),
    block_start(1, {"type": "text", "text": ""}),
    block_delta(1, {"type": "text_delta", "text": "Let me "}),
    block_delta(1, {"type": "text_delta", "text": "check."}),
    block_stop(1),
    block_start(2, {"type": "tool_use", "id": "toolu_a", "name": "get_weather", "input": {}}),
    block_delta(2, {"type": "input_json_delta", "partial_json": '{"city": '}),
    block_delta(2, {"type": "input_json_delta", "partial_json": '"Paris"}'}),
    block_stop(2),
    (
        "message_delta",
        {
            "delta": {"stop_reason": "tool_use", "stop_sequence": None},
            "usage": {"output_tokens": 30},
        },
    ),
    ("message_stop", {}),
]


def sse_bytes(events) -> bytes:
    lines = [
        f"event: {name}\ndata: {json.dumps({'type': name, **data})}\n\n" for name, data in events
    ]
    return "".join(lines).encode()


def make_client(handler) -> AnthropicLlmClient:
    transport = httpx2.MockTransport(handler)
    return AnthropicLlmClient(
        api_key="test-key-not-real",
        http_client=httpx2.AsyncClient(transport=transport),
        max_retries=0,
    )


def streaming_handler(events, seen=None):
    def handler(request: httpx2.Request) -> httpx2.Response:
        if seen is not None:
            seen.append(request)
        return httpx2.Response(
            200, headers={"content-type": "text/event-stream"}, content=sse_bytes(events)
        )

    return handler


def error_handler(status, error_type):
    def handler(request: httpx2.Request) -> httpx2.Response:
        body = {"type": "error", "error": {"type": error_type, "message": "upstream detail"}}
        return httpx2.Response(status, json=body)

    return handler


async def collect(client, request=REQUEST):
    return [event async for event in client.stream(request)]


async def test_text_and_tool_events_come_through_once_and_thinking_never_does():
    client = make_client(streaming_handler(UPSTREAM_EVENTS))

    events = await collect(client)

    assert events == [
        StreamStarted(model="claude-opus-5-5", input_tokens=30),
        TextDelta(text="Let me "),
        TextDelta(text="check."),
        ToolCallStarted(block_index=2, call_id="toolu_a", name="get_weather"),
        ToolArgumentsDelta(block_index=2, partial_json='{"city": '),
        ToolArgumentsDelta(block_index=2, partial_json='"Paris"}'),
        StreamFinished(stop_reason="tool_use", input_tokens=None, output_tokens=30),
    ]
    assert "SECRET REASONING" not in repr(events)


async def test_the_upstream_request_follows_the_opus_rules_and_enables_fallbacks():
    seen: list[httpx2.Request] = []
    client = make_client(streaming_handler(UPSTREAM_EVENTS, seen))

    await collect(client)

    body = json.loads(seen[0].content)
    assert seen[0].url.path == "/v1/messages"
    assert seen[0].headers["authorization"] == "Bearer test-key-not-real"
    assert "server-side-fallback-2026-07-01" in seen[0].headers["anthropic-beta"]
    assert body == {
        "model": "claude-opus-5-5",
        "max_tokens": 2048,
        "stream": True,
        "system": "You are Scout.",
        "messages": list(REQUEST.messages),
        "tools": list(REQUEST.tools),
        "tool_choice": {"type": "auto"},
        "output_config": {"effort": "low"},
        "fallbacks": "default",
    }


async def test_a_request_without_system_or_tools_leaves_those_fields_out():
    seen: list[httpx2.Request] = []
    client = make_client(streaming_handler(UPSTREAM_EVENTS, seen))
    request = LlmRequest(
        model="claude-opus-5-5",
        max_tokens=64,
        effort="high",
        system=None,
        messages=REQUEST.messages,
        tools=(),
    )

    await collect(client, request)

    body = json.loads(seen[0].content)
    assert not {"system", "tools", "tool_choice", "thinking", "temperature", "top_p"} & body.keys()


async def test_a_fallback_block_reports_the_model_that_took_over():
    fallback = {
        "type": "fallback",
        "from": {"model": "claude-opus-5-5"},
        "to": {"model": "claude-other-model"},
        "trigger": {"type": "refusal"},
    }
    events = [
        UPSTREAM_EVENTS[0],
        block_start(0, fallback),
        block_stop(0),
        block_start(1, {"type": "text", "text": ""}),
        block_delta(1, {"type": "text_delta", "text": "Hi"}),
        block_stop(1),
        (
            "message_delta",
            {
                "delta": {"stop_reason": "end_turn", "stop_sequence": None},
                "usage": {"input_tokens": 40, "cache_creation_input_tokens": 2, "output_tokens": 3},
            },
        ),
        ("message_stop", {}),
    ]
    client = make_client(streaming_handler(events))

    result = await collect(client)

    assert result[1] == ModelChanged(model="claude-other-model")
    assert result[-1] == StreamFinished(stop_reason="end_turn", input_tokens=42, output_tokens=3)


@pytest.mark.parametrize(
    ("status", "error_type", "is_busy"),
    [
        (429, "rate_limit_error", True),
        (529, "overloaded_error", True),
        (500, "api_error", False),
        (400, "invalid_request_error", False),
        (401, "authentication_error", False),
    ],
)
async def test_upstream_http_errors_become_upstream_errors(status, error_type, is_busy, caplog):
    client = make_client(error_handler(status, error_type))

    with pytest.raises(UpstreamError) as raised:
        await collect(client)

    assert raised.value.is_busy is is_busy
    assert "upstream detail" not in caplog.text
    assert "test-key-not-real" not in caplog.text


async def test_a_connection_failure_becomes_an_upstream_error():
    def handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("no route", request=request)

    with pytest.raises(UpstreamError) as raised:
        await collect(make_client(handler))

    assert raised.value.is_busy is False
