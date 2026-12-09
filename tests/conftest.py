import pytest

from app import create_app


@pytest.fixture
def app(tmp_path, monkeypatch):
    # Tests never call the real AI API: an empty key selects the rule-based engine.
    monkeypatch.setenv("GEMINI_API_KEY", "")
    return create_app({
        "TESTING": True,
        "DATABASE": str(tmp_path / "test.db"),
        "GEMINI_API_KEY": "",
    })


@pytest.fixture
def client(app):
    return app.test_client()
