import json

import agent
from ingest import chunk_pages


def test_chunks_split_on_headings_and_keep_the_page():
    pages = [{"source": "a.pdf", "page": 3, "content": "# Errors\ntext\n\n**Example 2-1**\nworked"}]
    chunks = chunk_pages(pages)
    assert [(c["section"], c["page"]) for c in chunks] == [("Errors", 3), ("Example 2-1", 3)]


def test_long_sections_are_split_without_losing_text():
    paragraphs = [f"paragraph {i} " + "x" * 80 for i in range(40)]
    pages = [{"source": "a.pdf", "page": 1, "content": "\n\n".join(paragraphs)}]
    chunks = chunk_pages(pages, max_chars=500)
    assert len(chunks) > 1
    assert all(len(c["content"]) <= 500 for c in chunks)
    assert "\n\n".join(c["content"] for c in chunks) == "\n\n".join(paragraphs)
    assert len({c["id"] for c in chunks}) == len(chunks)


def test_only_cited_pages_are_shown_as_sources():
    found = {str(p): {"source": "a.pdf", "page": p, "score": 0.5} for p in (1, 2, 3)}
    assert [s["page"] for s in agent._filter_used_sources(found, "Use this [a.pdf, p. 2].")] == [2]
    assert agent._filter_used_sources(found, "Not covered in the lectures.") == []


def test_failures_reach_the_chat(monkeypatch):
    def broken_client(**_):
        raise RuntimeError("no connection")

    monkeypatch.setattr(agent, "OPENROUTER_API_KEY", "test-key")
    monkeypatch.setattr(agent, "OpenAI", broken_client)
    events = list(agent.run_agent_stream([{"role": "user", "content": "hi"}]))
    assert json.loads(events[-1][6:]) == {"type": "error", "message": "no connection"}
