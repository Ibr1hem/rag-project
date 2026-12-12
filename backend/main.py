import json
from pathlib import Path
from typing import Any
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from agent import run_agent_stream
from config import CHAT_MODEL, DATA_DIR, EMBEDDING_MODEL, OPENROUTER_API_KEY, VISION_MODEL
from ingest import ingest_single_pdf
from memory import load_profile, save_profile
from tools import vector_index

app = FastAPI(title="Instrumentation RAG Agent API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    messages: list[dict[str, Any]]
    model: str | None = None
    use_tools: bool = True
    thinking_level: str = "medium"


@app.get("/api/status")
def get_status() -> dict[str, Any]:
    sources = sorted({c["source"] for c in vector_index.chunks})
    return {
        "api_key_configured": bool(OPENROUTER_API_KEY and not OPENROUTER_API_KEY.startswith("sk-or-v1-your-key")),
        "index_ready": vector_index.is_ready,
        "chunk_count": len(vector_index.chunks),
        "indexed_sources": sources,
        "models": {
            "chat": CHAT_MODEL,
            "vision": VISION_MODEL,
            "embedding": EMBEDDING_MODEL,
        },
    }


@app.get("/api/lectures")
def list_lectures() -> dict[str, Any]:
    pdfs = sorted(DATA_DIR.glob("*.pdf"))
    counts: dict[str, int] = {}
    for c in vector_index.chunks:
        counts[c["source"]] = counts.get(c["source"], 0) + 1
    return {
        "lectures": [
            {
                "name": p.name,
                "size_kb": round(p.stat().st_size / 1024, 1),
                "chunks": counts.get(p.name, 0),
                "indexed": p.name in counts,
            }
            for p in pdfs
        ]
    }


@app.post("/api/reload-index")
def reload_index() -> dict[str, Any]:
    vector_index.reload()
    return {"index_ready": vector_index.is_ready, "chunk_count": len(vector_index.chunks)}


class ProfileUpdate(BaseModel):
    name: str = ""
    role: str = ""
    style: str = "step-by-step"
    custom_instructions: str = ""
    memories: list[str] = []


@app.get("/api/profile")
def get_profile() -> dict[str, Any]:
    return load_profile()


@app.put("/api/profile")
def update_profile(req: ProfileUpdate) -> dict[str, Any]:
    return save_profile(req.model_dump())


CURATED_MODELS = [
    # Google (Latest Gemini)
    {"id": "google/gemini-3.8-flash", "name": "Gemini 3.8 Flash", "provider": "Google", "context_length": 1048576},
    {"id": "google/gemini-4-hydrogen", "name": "Gemini 4 Hydrogen", "provider": "Google", "context_length": 1048576},
    {"id": "google/gemini-4-neon", "name": "Gemini 4 Neon", "provider": "Google", "context_length": 1048576},
    {"id": "google/gemini-4-carbon", "name": "Gemini 4 Carbon", "provider": "Google", "context_length": 1048576},
    # OpenAI (Latest GPT)
    {"id": "openai/gpt-6.3-astra", "name": "GPT-6.3 Astra", "provider": "OpenAI", "context_length": 400000},
    {"id": "openai/gpt-6.2-astra-pro", "name": "GPT-6.2 Astra Pro", "provider": "OpenAI", "context_length": 400000},
    {"id": "openai/gpt-6.2-astra", "name": "GPT-6.2 Astra", "provider": "OpenAI", "context_length": 400000},
    {"id": "openai/gpt-4o-mini", "name": "GPT-4o Mini", "provider": "OpenAI", "context_length": 128000},
    # Anthropic (Latest Claude)
    {"id": "anthropic/claude-sonnet-5.5", "name": "Claude Sonnet 5.5", "provider": "Anthropic", "context_length": 1000000},
    {"id": "anthropic/claude-opus-5.5", "name": "Claude Opus 5.5", "provider": "Anthropic", "context_length": 1000000},
    {"id": "anthropic/claude-haiku-5.5", "name": "Claude Haiku 5.5", "provider": "Anthropic", "context_length": 1000000},
    {"id": "anthropic/claude-sonnet-4.6", "name": "Claude Sonnet 4.6", "provider": "Anthropic", "context_length": 1000000},
]


@app.get("/api/models")
def list_models() -> dict[str, Any]:
    return {"models": CURATED_MODELS}


@app.post("/api/chat")
def chat_stream(req: ChatRequest) -> StreamingResponse:
    return StreamingResponse(
        run_agent_stream(
            messages=req.messages,
            model=req.model,
            use_tools=req.use_tools,
            thinking_level=req.thinking_level,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )


@app.post("/api/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)) -> dict[str, Any]:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only .pdf files are supported.")

    safe_name = Path(file.filename).name
    dest_path = DATA_DIR / safe_name
    content = await file.read()
    dest_path.write_bytes(content)

    try:
        summary = ingest_single_pdf(dest_path, force=True)
        vector_index.reload()
        return summary
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
