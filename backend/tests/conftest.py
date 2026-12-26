import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture(autouse=True)
def temp_storage(tmp_path, monkeypatch):
    """Keep tests away from the real index and profile."""
    import memory
    import tools

    monkeypatch.setattr(tools, "PROCESSED_DIR", tmp_path)
    monkeypatch.setattr(memory, "PROFILE_PATH", tmp_path / "user_profile.json")
    return tmp_path
