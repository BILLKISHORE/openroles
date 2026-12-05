import asyncio

import pytest

from app.llm_proxy.events import (
    ModelChanged,
    StreamFinished,
    StreamStarted,
    TextDelta,
    ToolArgumentsDelta,
    ToolCallStarted,
)
from app.llm_proxy.sse import ChunkMeta, Usage, encode_stream
from tests.llm_support import MODEL, parse_chunks, read_sse

META = ChunkMeta(chunk_id="chatcmpl-test", created=1_800_000_000)

TOOL_EVENTS = (
    StreamStarted(model=MODEL, input_tokens=40),
    TextDelta(text="Let me "),
    TextDelta(text="check."),
    ToolCallStarted(block_index=2, call_id="toolu_a", name="get_weather"),
    ToolArgumentsDelta(block_index=2, partial_json='{"city": '),
    ToolArgumentsDelta(block_index=2, partial_json='"Paris"}'),
    ToolCallStarted(block_index=3, call_id="toolu_b", name="get_time"),
    ToolArgumentsDelta(block_index=3, partial_json='{"zone": "CET"}'),
    StreamFinished(stop_reason="tool_use", input_tokens=40, output_tokens=30),
)


async def replay(events, error=None):
    for event in events:
        yield event
    if error is not None:
        raise error


class Recorder:
    def __init__(self) -> None:
        self.usages: list[Usage] = []

    async def __call__(self, usage: Usage) -> None:
        self.usages.append(usage)


async def encode(events, error=None, recorder=None) -> str:
    recorder = recorder or Recorder()
    return "".join([line async for line in encode_stream(replay(events, error), META, recorder)])


def chunk(delta=None, finish_reason=None, model=MODEL):
    return {
        "id": "chatcmpl-test",
        "object": "chat.completion.chunk",
        "created": 1_800_000_000,
        "model": model,
        "choices": [{"index": 0, "delta": delta or {}, "finish_reason": finish_reason}],
    }


def tool_start(index, call_id, name):
    function = {"name": name, "arguments": ""}
    return {
        "tool_calls": [{"index": index, "id": call_id, "type": "function", "function": function}]
    }


def tool_piece(index, arguments):
    return {"tool_calls": [{"index": index, "function": {"arguments": arguments}}]}


async def test_stream_of_text_and_two_tool_calls_matches_the_expected_chunks():
    raw = await encode(TOOL_EVENTS)

    assert parse_chunks(raw) == [
        chunk({"role": "assistant"}),
        chunk({"content": "Let me "}),
        chunk({"content": "check."}),
        chunk(tool_start(0, "toolu_a", "get_weather")),
        chunk(tool_piece(0, '{"city": ')),
        chunk(tool_piece(0, '"Paris"}')),
        chunk(tool_start(1, "toolu_b", "get_time")),
        chunk(tool_piece(1, '{"zone": "CET"}')),
        chunk(finish_reason="tool_calls"),
        {
            "id": "chatcmpl-test",
            "object": "chat.completion.chunk",
            "created": 1_800_000_000,
            "model": MODEL,
            "choices": [],
            "usage": {"prompt_tokens": 40, "completion_tokens": 30, "total_tokens": 70},
        },
        "[DONE]",
    ]


@pytest.mark.parametrize("size", [1, 7, 64, 100_000])
async def test_the_llm_js_reader_reassembles_text_and_two_parallel_tool_calls(size):
    raw = (await encode(TOOL_EVENTS)).encode("utf-8")
    pieces = [raw[start : start + size] for start in range(0, len(raw), size)]

    result = read_sse(pieces)

    assert result == {
        "content": "Let me check.",
        "toolCalls": [
            {
                "id": "toolu_a",
                "type": "function",
                "function": {"name": "get_weather", "arguments": '{"city": "Paris"}'},
            },
            {
                "id": "toolu_b",
                "type": "function",
                "function": {"name": "get_time", "arguments": '{"zone": "CET"}'},
            },
        ],
        "finishReason": "tool_calls",
        "usage": {"prompt_tokens": 40, "completion_tokens": 30, "total_tokens": 70},
        "model": MODEL,
    }


async def test_every_line_is_a_data_line_ended_by_a_blank_line():
    raw = await encode(TOOL_EVENTS)

    events = raw.split("\n\n")

    assert events[-1] == ""
    assert all(event.startswith("data: ") and "\n" not in event for event in events[:-1])
    assert events[-2] == "data: [DONE]"


@pytest.mark.parametrize(
    ("stop_reason", "expected"),
    [
        ("end_turn", "stop"),
        ("tool_use", "tool_calls"),
        ("max_tokens", "length"),
        ("refusal", "content_filter"),
        ("stop_sequence", "stop"),
        ("pause_turn", "stop"),
        ("model_context_window_exceeded", "stop"),
        (None, "stop"),
    ],
)
async def test_finish_reason_mapping(stop_reason, expected):
    events = (
        StreamStarted(model=MODEL, input_tokens=1),
        TextDelta(text="x"),
        StreamFinished(stop_reason=stop_reason, input_tokens=1, output_tokens=1),
    )

    chunks = parse_chunks(await encode(events))

    assert chunks[-3]["choices"][0]["finish_reason"] == expected


async def test_a_refusal_without_text_tells_the_visitor_the_model_declined():
    events = (
        StreamStarted(model=MODEL, input_tokens=9),
        StreamFinished(stop_reason="refusal", input_tokens=9, output_tokens=0),
    )

    result = read_sse([(await encode(events)).encode()])

    assert result["content"] == "The model declined this request."
    assert result["finishReason"] == "content_filter"


async def test_a_refusal_after_some_text_adds_no_extra_message():
    events = (
        StreamStarted(model=MODEL, input_tokens=9),
        TextDelta(text="I can"),
        StreamFinished(stop_reason="refusal", input_tokens=9, output_tokens=2),
    )

    result = read_sse([(await encode(events)).encode()])

    assert result["content"] == "I can"


async def test_a_mid_stream_failure_ends_with_a_cut_off_note_stop_usage_and_done(caplog):
    events = (StreamStarted(model=MODEL, input_tokens=12), TextDelta(text="Half an ans"))
    recorder = Recorder()

    raw = await encode(events, error=RuntimeError("secret upstream detail"), recorder=recorder)

    chunks = parse_chunks(raw)
    result = read_sse([raw.encode()])
    assert result["content"] == "Half an ans\n\n[The reply was cut off. Please try again.]"
    assert result["finishReason"] == "stop"
    assert result["usage"] == {"prompt_tokens": 12, "completion_tokens": 0, "total_tokens": 12}
    assert chunks[-1] == "[DONE]"
    assert recorder.usages == [Usage(input_tokens=12, output_tokens=0)]
    assert "RuntimeError" in caplog.text
    assert "secret upstream detail" not in caplog.text


async def test_chunks_after_a_fallback_carry_the_model_that_took_over():
    events = (
        StreamStarted(model=MODEL, input_tokens=5),
        ModelChanged(model="claude-fallback-model"),
        TextDelta(text="Hi"),
        StreamFinished(stop_reason="end_turn", input_tokens=5, output_tokens=1),
    )

    chunks = parse_chunks(await encode(events))

    assert [item["model"] for item in chunks[:-1]] == [MODEL, *["claude-fallback-model"] * 3]


async def test_usage_is_recorded_once_when_the_stream_completes():
    recorder = Recorder()

    await encode(TOOL_EVENTS, recorder=recorder)

    assert recorder.usages == [Usage(input_tokens=40, output_tokens=30)]


async def test_usage_is_recorded_when_the_reader_closes_the_stream_early():
    recorder = Recorder()
    stream = encode_stream(replay(TOOL_EVENTS), META, recorder)

    await anext(stream)
    await anext(stream)
    await stream.aclose()

    assert recorder.usages == [Usage(input_tokens=40, output_tokens=0)]


async def test_usage_is_still_recorded_when_the_request_task_is_cancelled():
    recorder = Recorder()
    gate = asyncio.Event()

    async def stalled():
        yield StreamStarted(model=MODEL, input_tokens=40)
        await gate.wait()

    async def consume():
        async for _ in encode_stream(stalled(), META, recorder):
            pass

    task = asyncio.create_task(consume())
    await asyncio.sleep(0.01)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    await asyncio.sleep(0.01)

    assert recorder.usages == [Usage(input_tokens=40, output_tokens=0)]


async def test_a_failing_usage_recorder_does_not_break_the_reply(caplog):
    async def failing(usage: Usage) -> None:
        raise RuntimeError("ledger password=hunter2")

    raw = "".join([line async for line in encode_stream(replay(TOOL_EVENTS), META, failing)])

    assert parse_chunks(raw)[-1] == "[DONE]"
    assert "RuntimeError" in caplog.text
    assert "hunter2" not in caplog.text
