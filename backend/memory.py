import json
from typing import Any
from config import STORAGE_DIR

PROFILE_PATH = STORAGE_DIR / "user_profile.json"

DEFAULT_PROFILE: dict[str, Any] = {
    "name": "",
    "role": "Electrical Engineering Student",
    "style": "step-by-step",  # concise | step-by-step | exam-prep
    "custom_instructions": "",
    "memories": [],
}


def load_profile() -> dict[str, Any]:
    if not PROFILE_PATH.exists():
        return {**DEFAULT_PROFILE, "memories": []}
    try:
        data = json.loads(PROFILE_PATH.read_text(encoding="utf-8"))
        return {**DEFAULT_PROFILE, **data, "memories": list(data.get("memories", []))}
    except Exception:
        return {**DEFAULT_PROFILE, "memories": []}


def save_profile(profile: dict[str, Any]) -> dict[str, Any]:
    merged = {**DEFAULT_PROFILE, **profile, "memories": list(profile.get("memories", []))}
    PROFILE_PATH.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")
    return merged


def add_memory(fact: str) -> dict[str, Any]:
    fact = fact.strip()
    if not fact:
        return {"error": "Memory fact cannot be empty."}
    profile = load_profile()
    if fact not in profile["memories"]:
        profile["memories"].append(fact)
        save_profile(profile)
    return {"saved": True, "fact": fact, "total_memories": len(profile["memories"])}


def format_profile_for_prompt() -> str:
    p = load_profile()
    lines: list[str] = []
    if p.get("name"):
        lines.append(f"- User Name: {p['name']}")
    if p.get("role"):
        lines.append(f"- Role/Background: {p['role']}")
    style_map = {
        "concise": "Be concise and direct; show key equations and final values without extra filler.",
        "step-by-step": "Explain concepts clearly step-by-step with intermediate math derivations.",
        "exam-prep": "Focus on exam-ready clarity, common pitfalls, formulas to memorize, and verification.",
    }
    if p.get("style") in style_map:
        lines.append(f"- Preferred Style: {style_map[p['style']]}")
    if p.get("custom_instructions"):
        lines.append(f"- Custom Instructions: {p['custom_instructions']}")
    if p.get("memories"):
        lines.append("- Remembered Facts Across Conversations:")
        for mem in p["memories"]:
            lines.append(f"  * {mem}")

    if not lines:
        return ""
    return "\n\nUser Personalization & Memory:\n" + "\n".join(lines)
