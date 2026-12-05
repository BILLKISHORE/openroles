import pytest

from app.llm_proxy.schemas import parse_chat_request
from app.llm_proxy.translate import TranslationError, build_request


def translate(messages, tools=None):
    body = {"model": "anything", "messages": messages, "stream": True}
    if tools is not None:
        body["tools"] = tools
        body["tool_choice"] = "auto"
    chat = parse_chat_request(body)
    return build_request(chat, model="claude-opus-5-5", max_tokens=2048, effort="low")


def text(value):
    return {"type": "text", "text": value}


WEATHER_TOOL = {
    "type": "function",
    "function": {
        "name": "get_weather",
        "description": "Weather for a city",
        "parameters": {"type": "object", "properties": {"city": {"type": "string"}}},
    },
}


def call(call_id, name, arguments):
    return {"id": call_id, "type": "function", "function": {"name": name, "arguments": arguments}}


def test_system_messages_join_into_the_top_level_system_with_blank_lines():
    request = translate(
        [
            {"role": "system", "content": "You are Scout."},
            {"role": "system", "content": "Be brief."},
            {"role": "user", "content": "Hi"},
        ]
    )

    assert request.system == "You are Scout.\n\nBe brief."
    assert request.messages == ({"role": "user", "content": [text("Hi")]},)


def test_request_carries_the_configured_model_tokens_and_effort_not_the_browsers_model():
    request = translate([{"role": "user", "content": "Hi"}])

    assert (request.model, request.max_tokens, request.effort) == ("claude-opus-5-5", 2048, "low")
    assert request.system is None
    assert request.tools == ()


def test_tools_become_name_description_and_input_schema():
    request = translate([{"role": "user", "content": "Hi"}], tools=[WEATHER_TOOL])

    assert request.tools == (
        {
            "name": "get_weather",
            "description": "Weather for a city",
            "input_schema": {"type": "object", "properties": {"city": {"type": "string"}}},
        },
    )


def test_a_tool_without_parameters_gets_an_empty_object_schema():
    tool = {"type": "function", "function": {"name": "ping"}}

    request = translate([{"role": "user", "content": "Hi"}], tools=[tool])

    assert request.tools == (
        {"name": "ping", "input_schema": {"type": "object", "properties": {}}},
    )


def test_results_of_a_multi_tool_turn_merge_into_one_user_message():
    request = translate(
        [
            {"role": "user", "content": "Weather in Paris and Rome?"},
            {
                "role": "assistant",
                "content": "Checking.",
                "tool_calls": [
                    call("toolu_1", "get_weather", '{"city": "Paris"}'),
                    call("toolu_2", "get_weather", '{"city": "Rome"}'),
                ],
            },
            {"role": "tool", "tool_call_id": "toolu_1", "content": "18C"},
            {"role": "tool", "tool_call_id": "toolu_2", "content": "24C"},
        ],
        tools=[WEATHER_TOOL],
    )

    assert request.messages == (
        {"role": "user", "content": [text("Weather in Paris and Rome?")]},
        {
            "role": "assistant",
            "content": [
                text("Checking."),
                {
                    "type": "tool_use",
                    "id": "toolu_1",
                    "name": "get_weather",
                    "input": {"city": "Paris"},
                },
                {
                    "type": "tool_use",
                    "id": "toolu_2",
                    "name": "get_weather",
                    "input": {"city": "Rome"},
                },
            ],
        },
        {
            "role": "user",
            "content": [
                {"type": "tool_result", "tool_use_id": "toolu_1", "content": "18C"},
                {"type": "tool_result", "tool_use_id": "toolu_2", "content": "24C"},
            ],
        },
    )


def test_user_text_after_tool_results_joins_the_same_user_turn_after_the_results():
    request = translate(
        [
            {"role": "user", "content": "Weather?"},
            {
                "role": "assistant",
                "content": None,
                "tool_calls": [call("toolu_1", "get_weather", "{}")],
            },
            {"role": "tool", "tool_call_id": "toolu_1", "content": "18C"},
            {"role": "user", "content": "And tomorrow?"},
        ],
        tools=[WEATHER_TOOL],
    )

    assert len(request.messages) == 3
    assert request.messages[2] == {
        "role": "user",
        "content": [
            {"type": "tool_result", "tool_use_id": "toolu_1", "content": "18C"},
            text("And tomorrow?"),
        ],
    }


@pytest.mark.parametrize("arguments", ["{not json", "[1, 2]", '"text"', ""])
def test_invalid_tool_arguments_become_an_empty_input(arguments):
    request = translate(
        [
            {"role": "user", "content": "Weather?"},
            {"role": "assistant", "tool_calls": [call("toolu_1", "get_weather", arguments)]},
            {"role": "tool", "tool_call_id": "toolu_1", "content": "18C"},
        ],
        tools=[WEATHER_TOOL],
    )

    assert request.messages[1]["content"] == [
        {"type": "tool_use", "id": "toolu_1", "name": "get_weather", "input": {}}
    ]


def test_consecutive_same_role_messages_merge_so_roles_alternate():
    request = translate(
        [
            {"role": "user", "content": "One"},
            {"role": "user", "content": "Two"},
            {"role": "assistant", "content": "A"},
            {"role": "assistant", "content": "B"},
            {"role": "user", "content": "Three"},
        ]
    )

    assert [message["role"] for message in request.messages] == ["user", "assistant", "user"]
    assert request.messages[0]["content"] == [text("One"), text("Two")]
    assert request.messages[1]["content"] == [text("A"), text("B")]


def test_empty_assistant_text_is_dropped_and_its_neighbours_merge():
    request = translate(
        [
            {"role": "user", "content": "One"},
            {"role": "assistant", "content": ""},
            {"role": "user", "content": "Two"},
        ]
    )

    assert request.messages == ({"role": "user", "content": [text("One"), text("Two")]},)


def test_content_parts_are_read_as_text_and_unknown_fields_are_ignored():
    request = translate(
        [
            {
                "role": "user",
                "content": [{"type": "text", "text": "Part one"}, {"type": "text", "text": "two"}],
                "extra_content": {"google": {"thought_signature": "abc"}},
            }
        ]
    )

    assert request.messages == ({"role": "user", "content": [text("Part one"), text("two")]},)


def test_a_last_assistant_message_is_refused_because_prefill_is_not_supported():
    with pytest.raises(TranslationError, match="last message"):
        translate(
            [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "The answer"}]
        )


def test_assistant_turns_before_the_first_user_turn_are_dropped():
    request = translate(
        [{"role": "assistant", "content": "Hello"}, {"role": "user", "content": "Hi"}]
    )

    assert request.messages == ({"role": "user", "content": [text("Hi")]},)


def test_a_conversation_without_any_user_message_is_refused():
    with pytest.raises(TranslationError, match="first message"):
        translate([{"role": "assistant", "content": "Hello"}])


def test_a_conversation_with_only_system_messages_is_refused():
    with pytest.raises(TranslationError, match="first message"):
        translate([{"role": "system", "content": "You are Scout."}])


def test_a_tool_message_without_a_call_id_is_refused():
    with pytest.raises(TranslationError, match="tool_call_id"):
        translate([{"role": "user", "content": "Hi"}, {"role": "tool", "content": "18C"}])
