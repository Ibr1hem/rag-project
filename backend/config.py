import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
DATA_DIR = ROOT_DIR / "Data"
STORAGE_DIR = BASE_DIR / "storage"
PROCESSED_DIR = STORAGE_DIR / "processed"
VECTOR_STORE_PATH = STORAGE_DIR / "vector_store.json"

load_dotenv(BASE_DIR / ".env")

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"

CHAT_MODEL = os.getenv("CHAT_MODEL", "google/gemini-3.8-flash")
VISION_MODEL = os.getenv("VISION_MODEL", "google/gemini-3.8-flash")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "openai/text-embedding-3-small")

DATA_DIR.mkdir(parents=True, exist_ok=True)
STORAGE_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
