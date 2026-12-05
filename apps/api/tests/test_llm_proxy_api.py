import asyncio
import json
import logging

import pytest
from sqlalchemy.exc import OperationalError

from app.limits.client_ip import hash_ip
from app.llm_proxy.events import StreamStarted, UpstreamError
from tests.llm_support import (
    MODEL,
    SCOUT,
    URL,
    FakeLedger,
    FakeLlmClient,
    chat_body,
    http_client,
    make_app,
    make_settings,
    read_sse,
)

NOT_SET_UP = (
    "This site's free assistant is not set up yet. "
    "Add your own key in ⚙ AI model settings to keep going."
)
ALLOWANCE_USED_UP = (
    "Today's free allowance on this site is used up. "
    "To keep going, add your own key in ⚙ AI model settings."
)


async def post(app, body=None, headers=None, **kwargs):
    async with http_client(app) as client:
        if body is not None or "content" not in kwargs:
            kwargs["json"] = body or chat_body()
        return await client.post(URL, headers={**SCOUT, **(headers or {})}, **kwargs)


def assert_plain_text(response, status, message):
    assert response.status_code == status
    assert response.headers["content-type"].startswith("text/plain")
    assert response.text == message


def assert_cors(response):
    assert response.headers["access-control-allow-origin"] == SCOUT["Origin"]


async def test_a_chat_request_streams_openai_sse_with_the_streaming_headers():
    fake = FakeLlmClient()

    response = await post(make_app(fake))

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert response.headers["cache-control"] == "no-cache"
    assert response.headers["x-accel-buffering"] == "no"
    assert_cors(response)
    result = read_sse([response.content])
    assert result["content"] == "Hello there"
    assert result["finishReason"] == "stop"
    assert result["model"] == MODEL
    assert result["usage"] == {"prompt_tokens": 12, "completion_tokens": 5, "total_tokens": 17}


async def test_the_browsers_model_is_ignored_and_settings_shape_the_upstream_request():
    fake = FakeLlmClient()
    settings = make_settings(anthropic_effort="medium", llm_max_tokens=512)

    await post(make_app(fake, settings=settings), chat_body(model="gpt-4o", temperature=0.2))

    request = fake.requests[0]
    assert (request.model, request.effort, request.max_tokens) == (MODEL, "medium", 512)
    assert "gpt-4o" not in repr(request)
    assert "temperature" not in repr(request)


async def test_an_authorization_header_is_never_passed_to_the_anthropic_client(caplog):
    fake = FakeLlmClient()
    caplog.set_level(logging.DEBUG)

    response = await post(make_app(fake), headers={"Authorization": "Bearer sk-visitor-secret"})

    assert response.status_code == 200
    assert len(fake.requests) == 1
    assert "sk-visitor-secret" not in repr(fake.requests[0])
    assert "authorization" not in repr(fake.requests[0]).lower()
    assert "sk-visitor-secret" not in caplog.text


async def test_a_missing_key_answers_503_plain_text_and_the_app_still_starts():
    app = make_app(client=None, settings=make_settings(anthropic_api_key=None))

    response = await post(app)

    assert_plain_text(response, 503, NOT_SET_UP)
    assert_cors(response)


async def test_an_empty_key_counts_as_not_configured():
    settings = make_settings(anthropic_api_key="")
    app = make_app(settings=settings)
    app.dependency_overrides.clear()

    response = await post(app)

    assert_plain_text(response, 503, NOT_SET_UP)


async def test_an_origin_outside_the_allowlist_is_refused_without_cors_headers():
    fake = FakeLlmClient()

    async with http_client(make_app(fake)) as client:
        response = await client.post(
            URL, json=chat_body(), headers={"Origin": "https://evil.example"}
        )

    assert_plain_text(response, 403, "This assistant only answers from its own sites.")
    assert "access-control-allow-origin" not in response.headers
    assert fake.requests == []


async def test_a_request_without_an_origin_is_refused():
    async with http_client(make_app(FakeLlmClient())) as client:
        response = await client.post(URL, json=chat_body())

    assert response.status_code == 403


async def test_the_rate_limit_answers_429_plain_text_with_cors_headers():
    fake = FakeLlmClient()
    app = make_app(fake, settings=make_settings(llm_rate_limit_per_minute=2))

    async with http_client(app) as client:
        responses = [await client.post(URL, json=chat_body(), headers=SCOUT) for _ in range(3)]

    assert [response.status_code for response in responses] == [200, 200, 429]
    assert_plain_text(responses[2], 429, "Too many requests. Wait a minute and try again.")
    assert_cors(responses[2])
    assert len(fake.requests) == 2


async def test_the_rate_limit_counts_each_forwarded_client_separately_behind_a_trusted_proxy():
    app = make_app(
        FakeLlmClient(), settings=make_settings(llm_rate_limit_per_minute=1, trusted_proxy_hops=1)
    )

    async with http_client(app) as client:
        first = await client.post(
            URL, json=chat_body(), headers={**SCOUT, "X-Forwarded-For": "1.1.1.1"}
        )
        other = await client.post(
            URL, json=chat_body(), headers={**SCOUT, "X-Forwarded-For": "2.2.2.2"}
        )
        again = await client.post(
            URL, json=chat_body(), headers={**SCOUT, "X-Forwarded-For": "1.1.1.1"}
        )

    assert [first.status_code, other.status_code, again.status_code] == [200, 200, 429]


async def test_an_exhausted_daily_budget_answers_429_plain_text_with_cors_headers():
    fake = FakeLlmClient()
    ledger = FakeLedger(used=100)

    response = await post(make_app(fake, ledger, make_settings(daily_token_budget=100)))

    assert_plain_text(response, 429, ALLOWANCE_USED_UP)
    assert_cors(response)
    assert fake.requests == []


async def test_usage_is_added_to_the_ledger_under_the_origin_and_hashed_ip():
    ledger = FakeLedger()
    settings = make_settings(trusted_proxy_hops=1)

    await post(make_app(FakeLlmClient(), ledger, settings), headers={"X-Forwarded-For": "7.7.7.7"})

    assert ledger.records == [(SCOUT["Origin"], hash_ip("7.7.7.7", "test-salt-0123456789"), 12, 5)]


async def test_a_failing_ledger_write_still_delivers_the_reply(caplog):
    ledger = FakeLedger(write_error=RuntimeError("db down"))

    response = await post(make_app(FakeLlmClient(), ledger))

    assert read_sse([response.content])["content"] == "Hello there"
    assert "RuntimeError" in caplog.text


async def test_a_ledger_that_cannot_be_read_answers_503_plain_text_not_json():
    ledger = FakeLedger(read_error=OperationalError("SELECT", {}, Exception("boom")))

    response = await post(make_app(FakeLlmClient(), ledger))

    assert_plain_text(
        response, 503, "The assistant is unavailable right now. Try again in a moment."
    )
    assert_cors(response)


async def test_a_body_over_the_size_limit_answers_413_plain_text_with_cors_headers():
    app = make_app(FakeLlmClient(), settings=make_settings(llm_max_request_bytes=200))

    response = await post(app, chat_body(messages=[{"role": "user", "content": "x" * 500}]))

    assert_plain_text(response, 413, "That conversation is too long for this assistant.")
    assert_cors(response)


async def test_a_chunked_body_over_the_size_limit_is_also_refused():
    app = make_app(FakeLlmClient(), settings=make_settings(llm_max_request_bytes=200))

    async def pieces():
        for _ in range(10):
            yield b"x" * 50

    response = await post(app, content=pieces())

    assert response.status_code == 413


@pytest.mark.parametrize(
    ("body", "fragment"),
    [
        (chat_body(stream=False), "stream"),
        (chat_body(messages=[{"role": "user", "content": "x"}] * 201), "messages"),
        (chat_body(messages=[]), "messages"),
        (chat_body(tools=[{"type": "function", "function": {"name": "bad name!"}}]), "tools"),
        (
            chat_body(
                tools=[{"type": "function", "function": {"name": f"t{n}"}} for n in range(65)]
            ),
            "tools",
        ),
        (chat_body(messages=[{"role": "assistant", "content": "Hi"}]), "first message"),
        (
            chat_body(
                messages=[{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "A"}]
            ),
            "last message",
        ),
    ],
)
async def test_an_invalid_request_answers_400_plain_text(body, fragment):
    fake = FakeLlmClient()

    response = await post(make_app(fake), body)

    assert response.status_code == 400
    assert response.headers["content-type"].startswith("text/plain")
    assert fragment in response.text
    assert fake.requests == []


@pytest.mark.parametrize("content", [b"{not json", b"[1, 2]", b"\xff\xfe"])
async def test_a_body_that_is_not_a_json_object_answers_400_plain_text(content):
    response = await post(make_app(FakeLlmClient()), content=content)

    assert_plain_text(response, 400, "Invalid request. The body must be a JSON object.")


async def test_an_invalid_request_message_never_echoes_what_was_sent():
    body = chat_body(tools=[{"type": "function", "function": {"name": "private data!"}}])

    response = await post(make_app(FakeLlmClient()), body)

    assert "private data" not in response.text


async def test_an_upstream_failure_before_the_first_byte_answers_502_plain_text(caplog):
    fake = FakeLlmClient(error_before=UpstreamError(is_busy=False))
    ledger = FakeLedger()

    response = await post(make_app(fake, ledger))

    assert_plain_text(response, 502, "The assistant could not answer. Please try again.")
    assert_cors(response)
    assert ledger.records == []


@pytest.mark.parametrize("error", [RuntimeError("boom"), None])
async def test_an_unexpected_or_empty_upstream_start_also_answers_502(error):
    fake = FakeLlmClient(events=(), error_before=error)

    response = await post(make_app(fake))

    assert response.status_code == 502
    assert response.headers["content-type"].startswith("text/plain")


async def test_an_overloaded_upstream_answers_503_plain_text_with_cors_headers():
    fake = FakeLlmClient(error_before=UpstreamError(is_busy=True))

    response = await post(make_app(fake))

    assert_plain_text(response, 503, "The assistant is busy. Try again in a moment.")
    assert_cors(response)


async def test_a_mid_stream_upstream_failure_still_ends_the_stream_cleanly_and_bills_usage():
    fake = FakeLlmClient(events=FakeLlmClient().events[:2], error_after=UpstreamError(is_busy=True))
    ledger = FakeLedger()

    response = await post(make_app(fake, ledger))

    result = read_sse([response.content])
    assert response.status_code == 200
    assert result["content"] == "Hello\n\n[The reply was cut off. Please try again.]"
    assert result["finishReason"] == "stop"
    assert response.text.rstrip().endswith("data: [DONE]")
    assert [record[2:] for record in ledger.records] == [(12, 0)]


async def test_preflight_for_post_with_content_type_succeeds_for_a_site_origin():
    headers = {
        **SCOUT,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    }

    async with http_client(make_app(FakeLlmClient())) as client:
        response = await client.options(URL, headers=headers)

    assert response.status_code == 200
    assert_cors(response)
    assert "authorization" not in response.headers["access-control-allow-headers"].lower()


async def test_preflight_asking_to_send_authorization_is_refused():
    headers = {
        **SCOUT,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization, content-type",
    }

    async with http_client(make_app(FakeLlmClient())) as client:
        response = await client.options(URL, headers=headers)

    assert response.status_code == 400


async def test_models_lists_the_published_model_names_in_the_openai_shape():
    settings = make_settings(published_model_names="alibaba/qwen3.8-flash, other/model ,")

    async with http_client(make_app(settings=settings)) as client:
        response = await client.get("/v1/models", headers=SCOUT)

    body = response.json()
    assert response.status_code == 200
    assert body["object"] == "list"
    assert [model["id"] for model in body["data"]] == ["alibaba/qwen3.8-flash", "other/model"]
    assert all(model["object"] == "model" for model in body["data"])
    assert_cors(response)


async def test_careers_errors_keep_their_json_envelope():
    async with http_client(make_app()) as client:
        response = await client.get("/no-such-path")

    assert response.json()["success"] is False


class StalledLlmClient:
    """Starts a reply, then waits for ever, like a slow upstream."""

    async def stream(self, request):
        yield StreamStarted(model=MODEL, input_tokens=40)
        await asyncio.Event().wait()


async def test_a_visitor_who_disconnects_mid_reply_is_still_billed_once():
    ledger = FakeLedger()
    app = make_app(StalledLlmClient(), ledger)
    body = json.dumps(chat_body()).encode()
    headers = [(b"origin", SCOUT["Origin"].encode()), (b"content-type", b"application/json")]
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "path": URL,
        "raw_path": URL.encode(),
        "query_string": b"",
        "headers": headers,
        "client": ("9.9.9.9", 1234),
        "server": ("test", 80),
        "scheme": "http",
    }
    first_chunk_sent = asyncio.Event()
    requests = iter([{"type": "http.request", "body": body, "more_body": False}])

    async def receive():
        for message in requests:
            return message
        await first_chunk_sent.wait()
        return {"type": "http.disconnect"}

    async def send(message):
        if message["type"] == "http.response.body" and message.get("body"):
            first_chunk_sent.set()

    await asyncio.wait_for(app(scope, receive, send), timeout=5)
    await asyncio.sleep(0.05)

    assert [record[2:] for record in ledger.records] == [(40, 0)]
