import json

import pytest

import memory
from tools import calculator, execute_tool


@pytest.mark.parametrize(
    "expression, expected",
    [("2 + 3 * 4", 14), ("2^3", 8), ("sqrt(16) / 2", 2), ("((1.414 * 100) - 1.4) / 157e-6 - 1000", 890719.745)],
)
def test_calculator(expression, expected):
    assert calculator(expression)["result"] == pytest.approx(expected)


@pytest.mark.parametrize("expression", ["__import__('os')", "(1).real", "1 / 0", "open('x')", "2 +"])
def test_calculator_rejects_anything_but_maths(expression):
    result = calculator(expression)
    assert "error" in result and "result" not in result


def test_reads_one_page(temp_storage):
    pages = [{"source": "a.pdf", "page": 1, "content": "one"}, {"source": "a.pdf", "page": 2, "content": "two"}]
    (temp_storage / "a.json").write_text(json.dumps(pages))
    assert execute_tool("get_lecture_page", {"source": "a.pdf", "page": 2})["content"] == "two"
    assert "Available: a.pdf" in execute_tool("get_lecture_page", {"source": "b.pdf", "page": 1})["error"]


def test_page_lookup_stays_in_its_folder(temp_storage):
    outside = temp_storage.parent / "secret.json"
    outside.write_text(json.dumps([{"source": "secret", "page": 1, "content": "private"}]))
    assert "error" in execute_tool("get_lecture_page", {"source": "../secret.pdf", "page": 1})


def test_bad_tool_calls_return_errors():
    assert "Unknown tool" in execute_tool("nope", {})["error"]
    assert "error" in execute_tool("calculator", {"wrong": 1})


def test_memory_is_saved_once():
    execute_tool("save_memory", {"fact": "Prefers SI units"})
    execute_tool("save_memory", {"fact": "Prefers SI units"})
    assert memory.load_profile()["memories"] == ["Prefers SI units"]
    assert "Prefers SI units" in memory.format_profile_for_prompt()
