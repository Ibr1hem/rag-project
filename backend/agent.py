import json
import re
from typing import Any, Generator

from openai import OpenAI

from config import CHAT_MODEL, OPENROUTER_API_KEY, OPENROUTER_BASE_URL
from memory import format_profile_for_prompt
from tools import TOOLS_SCHEMA, execute_tool, vector_index


def _build_system_prompt(use_tools: bool) -> str:
    sources = sorted({c["source"] for c in vector_index.chunks})
    sources_str = ", ".join(f"`{s}`" for s in sources) if sources else "none indexed yet"

    if not use_tools:
        return (
            "You are an expert Electrical & Electronic Instrumentation tutor and assistant. "
            "Tool calling is currently disabled by the user, so answer directly from your knowledge "
            "using clean LaTeX (`$...$` and `$$...$$`) for equations."
            + format_profile_for_prompt()
        )

    return (
        "You are an expert Electrical & Electronic Instrumentation tutor and assistant.\n"
        f"You have access to the user's indexed PDF knowledge base ({sources_str}) and external tools.\n\n"
        "Rules:\n"
        "1. Always use `search_lectures` to look up definitions, formulas, circuit descriptions, worked examples, "
        "or practice problems from the PDFs before answering domain questions. If a chunk references a neighboring "
        "page or figure, you may also call `get_lecture_page`.\n"
        "2. Always use the `calculator` tool for ANY numerical computation (sums, percentage errors, shunt/multiplier "
        "resistors, voltmeter sensitivity, RMS/average conversions, standard deviation, solving problems). Never do arithmetic in your head.\n"
        "3. Use `save_memory` whenever the user explicitly asks you to remember something or shares a lasting preference/study goal.\n"
        "4. Format mathematical equations cleanly in LaTeX (`$...$` for inline math, `$$...$$` for display equations).\n"
        "5. Cite ONLY the PDFs and page numbers you actually used in your answer using the exact format `[filename.pdf, p. Y]`.\n"
        "6. If something is not covered in the indexed PDFs, state that clearly without citing irrelevant PDFs."
        + format_profile_for_prompt()
    )


def _filter_used_sources(collected: dict[str, dict[str, Any]], final_text: str) -> list[dict[str, Any]]:
    """Keep only deduplicated sources from the PDF(s)/page(s) actually cited in the final response."""
    if not collected or not final_text.strip():
        return []

    by_page: dict[tuple[str, int], dict[str, Any]] = {}
    for src in collected.values():
        key = (src["source"], int(src["page"]))
        if key not in by_page or float(src.get("score", 0)) > float(by_page[key].get("score", 0)):
            by_page[key] = src

    known_sources = {src["source"].lower(): src["source"] for src in by_page.values()}
    cited_pairs: set[tuple[str, int]] = set()

    for match in re.finditer(r"([A-Za-z0-9_.\- ]+\.pdf)[^\n\]]{0,45}?(?:p\.?|page)\s*(\d+)", final_text, re.IGNORECASE):
        raw_name = re.sub(r"\s+", " ", match.group(1).lower()).strip()
        page_num = int(match.group(2))
        for known_lower in known_sources:
            if known_lower in raw_name or raw_name in known_lower:
                cited_pairs.add((known_lower, page_num))

    if cited_pairs:
        exact = [
            src
            for (source, page), src in by_page.items()
            if (source.lower(), page) in cited_pairs
        ]
        if exact:
            return sorted(exact, key=lambda s: (s["source"], int(s["page"])))

    mentioned_pdfs = {
        src["source"]
        for src in by_page.values()
        if src["source"].lower() in final_text.lower()
    }
    if mentioned_pdfs:
        filtered = [src for src in by_page.values() if src["source"] in mentioned_pdfs]
        return sorted(filtered, key=lambda s: float(s.get("score", 0)), reverse=True)[:4]

    return []


def run_agent_stream(
    messages: list[dict[str, Any]],
    model: str | None = None,
    use_tools: bool = True,
    thinking_level: str = "medium",
    max_steps: int = 15,
) -> Generator[str, None, None]:
    """Stream the agent's events, reporting a failure as an error event instead of cutting the stream."""
    try:
        yield from _agent_events(messages, model, use_tools, thinking_level, max_steps)
    except Exception as exc:
        yield _sse({"type": "error", "message": str(exc)})


def _agent_events(
    messages: list[dict[str, Any]],
    model: str | None,
    use_tools: bool,
    thinking_level: str,
    max_steps: int,
) -> Generator[str, None, None]:
    """Run an agentic OpenRouter LLM loop with optional tool calling & reasoning effort."""
    if not OPENROUTER_API_KEY:
        yield _sse({"type": "error", "message": "OPENROUTER_API_KEY is not configured in backend/.env"})
        return

    client = OpenAI(base_url=OPENROUTER_BASE_URL, api_key=OPENROUTER_API_KEY)
    active_model = model or CHAT_MODEL

    system_content = _build_system_prompt(use_tools=use_tools)
    conversation: list[dict[str, Any]] = [{"role": "system", "content": system_content}, *messages]
    collected_sources: dict[str, dict[str, Any]] = {}

    extra_body: dict[str, Any] = {}
    if thinking_level in ("low", "medium", "high"):
        extra_body["reasoning"] = {"effort": thinking_level}

    iterations = max_steps if use_tools else 1

    for _step in range(iterations):
        kwargs: dict[str, Any] = {
            "model": active_model,
            "messages": conversation,
            "stream": True,
            "extra_headers": {
                "HTTP-Referer": "http://localhost:5173",
                "X-Title": "Instrumentation RAG Agent",
            },
        }
        if use_tools:
            kwargs["tools"] = TOOLS_SCHEMA
            kwargs["tool_choice"] = "auto"
        if extra_body:
            kwargs["extra_body"] = extra_body

        stream = client.chat.completions.create(**kwargs)

        assistant_content = ""
        tool_calls_acc: dict[int, dict[str, Any]] = {}

        for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta

            if delta.content:
                assistant_content += delta.content
                yield _sse({"type": "token", "content": delta.content})

            if use_tools and delta.tool_calls:
                for tc in delta.tool_calls:
                    idx = tc.index
                    if idx not in tool_calls_acc:
                        tool_calls_acc[idx] = {
                            "id": tc.id or f"call_{idx}",
                            "type": "function",
                            "function": {"name": "", "arguments": ""},
                        }
                    if tc.id:
                        tool_calls_acc[idx]["id"] = tc.id
                    if tc.function:
                        if tc.function.name:
                            tool_calls_acc[idx]["function"]["name"] += tc.function.name
                        if tc.function.arguments:
                            tool_calls_acc[idx]["function"]["arguments"] += tc.function.arguments

        if not tool_calls_acc:
            used_sources = _filter_used_sources(collected_sources, assistant_content)
            if used_sources:
                yield _sse({"type": "sources", "sources": used_sources})
            yield _sse({"type": "done"})
            return

        ordered_calls = [tool_calls_acc[i] for i in sorted(tool_calls_acc.keys())]
        conversation.append(
            {
                "role": "assistant",
                "content": assistant_content or None,
                "tool_calls": ordered_calls,
            }
        )

        for tc in ordered_calls:
            fn_name = tc["function"]["name"]
            raw_args = tc["function"]["arguments"] or "{}"
            try:
                parsed_args = json.loads(raw_args)
            except json.JSONDecodeError:
                parsed_args = {}

            yield _sse(
                {
                    "type": "tool_start",
                    "id": tc["id"],
                    "name": fn_name,
                    "arguments": parsed_args,
                }
            )

            result = execute_tool(fn_name, parsed_args)

            if fn_name == "search_lectures" and isinstance(result, dict):
                for item in result.get("results", []):
                    collected_sources[item["id"]] = item
            elif fn_name == "get_lecture_page" and isinstance(result, dict) and "content" in result:
                key = f"{result['source']}_p{result['page']}"
                collected_sources[key] = {
                    "id": key,
                    "source": result["source"],
                    "page": result["page"],
                    "section": f"Full Page {result['page']}",
                    "score": 1.0,
                    "content": result["content"],
                }

            yield _sse(
                {
                    "type": "tool_result",
                    "id": tc["id"],
                    "name": fn_name,
                    "result": result,
                }
            )
            if fn_name == "save_memory" and isinstance(result, dict) and result.get("saved"):
                yield _sse({"type": "memory_updated"})

            conversation.append(
                {
                    "role": "tool",
                    "tool_call_id": tc["id"],
                    "content": json.dumps(result, ensure_ascii=False),
                }
            )

    # Final synthesis turn if max_steps was reached
    final_kwargs: dict[str, Any] = {
        "model": active_model,
        "messages": conversation,
        "stream": True,
        "extra_headers": {
            "HTTP-Referer": "http://localhost:5173",
            "X-Title": "Instrumentation RAG Agent",
        },
    }
    if extra_body:
        final_kwargs["extra_body"] = extra_body

    final_stream = client.chat.completions.create(**final_kwargs)
    final_text = ""
    for chunk in final_stream:
        if not chunk.choices:
            continue
        delta = chunk.choices[0].delta
        if delta.content:
            final_text += delta.content
            yield _sse({"type": "token", "content": delta.content})

    used_sources = _filter_used_sources(collected_sources, final_text)
    if used_sources:
        yield _sse({"type": "sources", "sources": used_sources})
    yield _sse({"type": "done"})


def _sse(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
