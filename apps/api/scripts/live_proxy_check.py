"""Live check of the LLM proxy against the real Anthropic API. Not run in CI.

Start the API with ANTHROPIC_API_KEY set, then:

    uv run python scripts/live_proxy_check.py

PROXY_URL (default http://localhost:8000/v1) is the proxy base URL, and PROXY_ORIGIN
(default http://localhost:3000) must be one of the API's allowed origins. The script sends
no key: the proxy holds it. It runs a two-turn tool conversation and prints PASS or FAIL
for each step. The exit code is 1 when a step fails.
"""

import json
import os
import sys
from dataclasses import dataclass
from typing import Any

import httpx

PROXY_URL = os.environ.get("PROXY_URL", "http://localhost:8000/v1").rstrip("/")
PROXY_ORIGIN = os.environ.get("PROXY_ORIGIN", "http://localhost:3000")
MODEL_NAME = os.environ.get("BYOK_MODEL_NAME", "alibaba/qwen3.8-flash")
TIMEOUT_SECONDS = 120.0
ALLOWED_DELTA_KEYS = frozenset({"role", "content", "tool_calls"})
TOOL_RESULT = "18 degrees Celsius and sunny."
SYSTEM = "You answer weather questions. Always call get_weather before you answer."
QUESTION = {"role": "user", "content": "What is the weather in Paris right now?"}
WEATHER_TOOL = {
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "Current weather for a city.",
        "parameters": {
            "type": "object",
            "properties": {"city": {"type": "string", "description": "City name"}},
            "required": ["city"],
        },
    },
}


@dataclass(frozen=True)
class Reply:
    status: int
    content: str
    tool_calls: tuple[dict[str, Any], ...]
    finish_reason: str | None
    usage: dict[str, int] | None
    model: str | None
    raw: str


def report(is_ok: bool, step: str, detail: str = "") -> bool:
    suffix = f" ({detail})" if detail else ""
    sys.stdout.write(f"{'PASS' if is_ok else 'FAIL'} {step}{suffix}\n")
    return is_ok


def has_only_openai_deltas(raw: str) -> bool:
    """True when no chunk delta carries a field beyond role, content and tool_calls."""
    for line in raw.splitlines():
        if not line.startswith("data:") or line[5:].strip() == "[DONE]":
            continue
        for choice in json.loads(line[5:]).get("choices") or []:
            if set(choice.get("delta") or {}) - ALLOWED_DELTA_KEYS:
                return False
    return True


def read_reply(status: int, raw: str) -> Reply:
    """Put the stream together the way the runtime does: tool-call pieces join by index."""
    content, finish_reason, usage, model = "", None, None, None
    calls: dict[int, dict[str, Any]] = {}
    for line in raw.splitlines():
        if not line.startswith("data:") or line[5:].strip() == "[DONE]":
            continue
        chunk = json.loads(line[5:])
        model = chunk.get("model") or model
        usage = chunk.get("usage") or usage
        for choice in chunk.get("choices") or []:
            delta = choice.get("delta") or {}
            content += delta.get("content") or ""
            finish_reason = choice.get("finish_reason") or finish_reason
            for piece in delta.get("tool_calls") or []:
                call = calls.setdefault(piece["index"], {"id": "", "name": "", "arguments": ""})
                function = piece.get("function") or {}
                call["id"] = piece.get("id") or call["id"]
                call["name"] += function.get("name") or ""
                call["arguments"] += function.get("arguments") or ""
    ordered = tuple(calls[index] for index in sorted(calls))
    return Reply(status, content, ordered, finish_reason, usage, model, raw)


def chat(client: httpx.Client, messages: list[dict[str, Any]]) -> Reply:
    body = {
        "model": MODEL_NAME,
        "messages": [{"role": "system", "content": SYSTEM}, *messages],
        "stream": True,
        "tools": [WEATHER_TOOL],
        "tool_choice": "auto",
    }
    response = client.post(f"{PROXY_URL}/chat/completions", json=body)
    if response.status_code != 200:
        return Reply(response.status_code, "", (), None, None, None, response.text)
    return read_reply(response.status_code, response.text)


def check_tool_turn(reply: Reply) -> bool:
    if reply.status != 200:
        report(False, "turn 1 answers 200", f"{reply.status} {reply.raw[:200]}")
        return False
    names = [call["name"] for call in reply.tool_calls]
    checks = [
        report(reply.finish_reason == "tool_calls", "turn 1 finishes with tool_calls"),
        report(names == ["get_weather"], "turn 1 calls get_weather once", str(names)),
        report(bool(reply.model), "turn 1 names the model", str(reply.model)),
        report(bool(reply.usage), "turn 1 reports usage", json.dumps(reply.usage)),
        report(has_only_openai_deltas(reply.raw), "turn 1 stream carries no thinking fields"),
    ]
    try:
        arguments = json.loads(reply.tool_calls[0]["arguments"]) if reply.tool_calls else None
    except ValueError:
        arguments = None
    checks.append(report(isinstance(arguments, dict), "turn 1 tool arguments are a JSON object"))
    return all(checks)


def second_turn(reply: Reply) -> list[dict[str, Any]]:
    """Replay the assistant's tool call with no thinking blocks, then give the tool result."""
    call = reply.tool_calls[0]
    function = {"name": call["name"], "arguments": call["arguments"]}
    assistant = {
        "role": "assistant",
        "content": reply.content,
        "tool_calls": [{"id": call["id"], "type": "function", "function": function}],
    }
    result = {"role": "tool", "tool_call_id": call["id"], "content": TOOL_RESULT}
    return [QUESTION, assistant, result]


def check_answer_turn(reply: Reply) -> bool:
    if reply.status != 200:
        report(False, "turn 2 answers 200", f"{reply.status} {reply.raw[:200]}")
        return False
    checks = [
        report(bool(reply.content.strip()), "turn 2 answers in text", reply.content[:80]),
        report(
            reply.finish_reason == "stop", "turn 2 finishes with stop", str(reply.finish_reason)
        ),
        report(not reply.tool_calls, "turn 2 makes no tool call"),
        report(has_only_openai_deltas(reply.raw), "turn 2 stream carries no thinking fields"),
    ]
    return all(checks)


def main() -> int:
    headers = {"Origin": PROXY_ORIGIN, "Content-Type": "application/json"}
    with httpx.Client(headers=headers, timeout=TIMEOUT_SECONDS) as client:
        first = chat(client, [QUESTION])
        if not check_tool_turn(first):
            return 1
        second = chat(client, second_turn(first))
        return 0 if check_answer_turn(second) else 1


if __name__ == "__main__":
    sys.exit(main())
