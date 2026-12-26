import ast
import json
import math
import operator
from pathlib import Path
from typing import Any

import numpy as np
from openai import OpenAI

from config import (
    EMBEDDING_MODEL,
    OPENROUTER_API_KEY,
    OPENROUTER_BASE_URL,
    PROCESSED_DIR,
    VECTOR_STORE_PATH,
)
from memory import add_memory

# Safe AST operators and functions for the calculator tool
_BINARY_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}

_MATH_FUNCS = {
    "sqrt": math.sqrt,
    "abs": abs,
    "round": round,
    "pow": pow,
    "min": min,
    "max": max,
    "log": math.log,
    "log10": math.log10,
    "exp": math.exp,
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "asin": math.asin,
    "acos": math.acos,
    "atan": math.atan,
    "degrees": math.degrees,
    "radians": math.radians,
    "pi": math.pi,
    "e": math.e,
}


def _eval_ast(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_ast(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name):
        if node.id in _MATH_FUNCS and isinstance(_MATH_FUNCS[node.id], (int, float)):
            return float(_MATH_FUNCS[node.id])
        raise ValueError(f"Unknown symbol: {node.id}")
    if isinstance(node, ast.BinOp) and type(node.op) in _BINARY_OPS:
        left = _eval_ast(node.left)
        right = _eval_ast(node.right)
        return _BINARY_OPS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
        return _UNARY_OPS[type(node.op)](_eval_ast(node.operand))
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
        func_name = node.func.id
        if func_name not in _MATH_FUNCS or not callable(_MATH_FUNCS[func_name]):
            raise ValueError(f"Unsupported function: {func_name}")
        args = [_eval_ast(arg) for arg in node.args]
        return float(_MATH_FUNCS[func_name](*args))
    raise ValueError(f"Unsupported expression element: {type(node).__name__}")


def calculator(expression: str) -> dict[str, Any]:
    """Safely evaluate a mathematical expression (supports +, -, *, /, **, sqrt, log, trig, pi, e)."""
    cleaned = expression.strip().replace("^", "**")
    try:
        tree = ast.parse(cleaned, mode="eval")
        result = _eval_ast(tree)
        # Format cleanly while preserving precision
        formatted = f"{result:.6g}" if abs(result) >= 1e-4 or result == 0 else f"{result:.6e}"
        return {
            "expression": expression,
            "result": result,
            "formatted": formatted,
        }
    except Exception as exc:
        return {
            "expression": expression,
            "error": str(exc),
        }


class VectorIndex:
    def __init__(self) -> None:
        self.chunks: list[dict[str, Any]] = []
        self.embeddings: np.ndarray | None = None
        self.reload()

    def reload(self) -> None:
        if not VECTOR_STORE_PATH.exists():
            self.chunks = []
            self.embeddings = None
            return
        data = json.loads(VECTOR_STORE_PATH.read_text(encoding="utf-8"))
        self.chunks = data.get("chunks", [])
        vectors = [c["embedding"] for c in self.chunks]
        if vectors:
            mat = np.array(vectors, dtype=np.float32)
            norms = np.linalg.norm(mat, axis=1, keepdims=True)
            norms[norms == 0] = 1.0
            self.embeddings = mat / norms
        else:
            self.embeddings = None

    @property
    def is_ready(self) -> bool:
        return self.embeddings is not None and len(self.chunks) > 0

    def search(self, query: str, top_k: int = 5, source_filter: str | None = None) -> list[dict[str, Any]]:
        if not self.is_ready:
            return []

        client = OpenAI(base_url=OPENROUTER_BASE_URL, api_key=OPENROUTER_API_KEY)
        resp = client.embeddings.create(model=EMBEDDING_MODEL, input=query)
        q_vec = np.array(resp.data[0].embedding, dtype=np.float32)
        q_norm = np.linalg.norm(q_vec)
        if q_norm > 0:
            q_vec = q_vec / q_norm

        scores = self.embeddings @ q_vec
        ranked_indices = np.argsort(scores)[::-1]

        results = []
        for idx in ranked_indices:
            chunk = self.chunks[int(idx)]
            if source_filter and source_filter.lower() not in chunk["source"].lower():
                continue
            results.append(
                {
                    "id": chunk["id"],
                    "source": chunk["source"],
                    "page": chunk["page"],
                    "section": chunk.get("section", ""),
                    "score": round(float(scores[int(idx)]), 4),
                    "content": chunk["content"],
                }
            )
            if len(results) >= top_k:
                break
        return results


vector_index = VectorIndex()


def search_lectures(query: str, top_k: int = 5, source_filter: str | None = None) -> dict[str, Any]:
    """Semantic search over the indexed lecture PDFs."""
    if not vector_index.is_ready:
        return {
            "error": "Vector store is empty. Run `python ingest.py` in backend/ first.",
            "results": [],
        }
    results = vector_index.search(query=query, top_k=min(max(top_k, 1), 10), source_filter=source_filter)
    return {"query": query, "count": len(results), "results": results}


def get_lecture_page(source: str, page: int) -> dict[str, Any]:
    """Retrieve the full parsed Markdown content of a specific lecture PDF page."""
    # Keep only the file name so a path such as "../x" cannot leave PROCESSED_DIR
    stem = Path(source.strip()).name.removesuffix(".pdf")
    md_path = PROCESSED_DIR / f"{stem}.json"
    if not md_path.exists():
        available = ", ".join(sorted(f"{p.stem}.pdf" for p in PROCESSED_DIR.glob("*.json"))) or "none"
        return {"error": f"Processed file not found for '{source}'. Available: {available}"}
    pages = json.loads(md_path.read_text(encoding="utf-8"))
    for p in pages:
        if p["page"] == page:
            return {"source": p["source"], "page": page, "content": p["content"]}
    return {"error": f"Page {page} not found in {source} (total pages: {len(pages)})."}


TOOLS_SCHEMA = [
    {
        "type": "function",
        "function": {
            "name": "search_lectures",
            "description": (
                "Search the indexed lecture PDFs for formulas, definitions, worked examples, circuit descriptions, and practice problems."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Natural language search query or specific topic/example/problem name.",
                    },
                    "top_k": {
                        "type": "integer",
                        "description": "Number of top chunks to return (1-10). Default 5.",
                        "default": 5,
                    },
                    "source_filter": {
                        "type": "string",
                        "description": "Optional filename filter, e.g. 'lecture 2.pdf'.",
                    },
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "calculator",
            "description": (
                "Evaluate mathematical expressions accurately. Always use this tool for any arithmetic, "
                "percentage error, shunt/multiplier resistance, sensitivity, RMS/average conversion, "
                "or standard deviation calculation instead of computing in your head."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "expression": {
                        "type": "string",
                        "description": (
                            "Math expression using Python syntax, e.g. '((1.414 * 100) - (2 * 0.7)) / 157e-6 - 1000' "
                            "or 'sqrt((0.001**2 + 0.002**2) / 2)'."
                        ),
                    }
                },
                "required": ["expression"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_lecture_page",
            "description": "Fetch the full parsed Markdown of a specific page from a lecture PDF when you need complete context.",
            "parameters": {
                "type": "object",
                "properties": {
                    "source": {
                        "type": "string",
                        "description": "Lecture filename, e.g. 'lecture 2.pdf'.",
                    },
                    "page": {
                        "type": "integer",
                        "description": "1-based page number.",
                    },
                },
                "required": ["source", "page"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "save_memory",
            "description": (
                "Save an important user preference, learning goal, or personal fact so it is remembered "
                "across future conversations (e.g. 'Prefers SI units with 3 significant figures', "
                "'Preparing for midterm on PMMC instruments')."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "fact": {
                        "type": "string",
                        "description": "Concise fact or preference to remember about the user.",
                    }
                },
                "required": ["fact"],
            },
        },
    },
]


_TOOLS = {
    "search_lectures": search_lectures,
    "calculator": calculator,
    "get_lecture_page": get_lecture_page,
    "save_memory": add_memory,
}


def execute_tool(name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    """Run a tool and return errors as data, so the model can correct a bad call."""
    tool = _TOOLS.get(name)
    if tool is None:
        return {"error": f"Unknown tool: {name}"}
    try:
        return tool(**arguments)
    except Exception as exc:
        return {"error": f"{name} failed: {exc}"}
