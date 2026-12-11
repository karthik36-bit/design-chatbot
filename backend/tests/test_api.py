"""Backend integration tests for DesignAI Studio API."""

import io
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"


def test_projects_crud_lifecycle() -> None:
    # Create project
    create_resp = client.post(
        "/api/v1/projects",
        json={
            "project_name": "Pytest Poster",
            "width": 1080,
            "height": 1350,
            "category": "Poster",
            "canvas_data": {"background": "#0f172a", "objects": []},
        },
    )
    assert create_resp.status_code == 201
    proj = create_resp.json()
    pid = proj["id"]
    assert proj["project_name"] == "Pytest Poster"

    # Fetch project
    get_resp = client.get(f"/api/v1/projects/{pid}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == pid

    # Update project
    put_resp = client.put(
        f"/api/v1/projects/{pid}",
        json={"project_name": "Pytest Poster Updated"},
    )
    assert put_resp.status_code == 200
    assert put_resp.json()["project_name"] == "Pytest Poster Updated"

    # Delete project
    del_resp = client.delete(f"/api/v1/projects/{pid}")
    assert del_resp.status_code == 204


def test_ai_chat_structured_commands() -> None:
    resp = client.post(
        "/api/v1/ai/chat",
        json={
            "prompt": "Create a modern birthday poster",
            "canvas_context": {
                "width": 1080,
                "height": 1080,
                "background_color": "#0f172a",
                "object_count": 0,
                "elements": [],
                "selected_element_ids": [],
            },
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["actions"]) >= 2
    action_types = {a["action"] for a in data["actions"]}
    assert "add_text" in action_types


def test_ai_destructive_action_requires_confirmation() -> None:
    resp = client.post(
        "/api/v1/ai/chat",
        json={
            "prompt": "Delete the selected element",
            "canvas_context": {
                "width": 1080,
                "height": 1080,
                "background_color": "#0f172a",
                "object_count": 1,
                "elements": [
                    {"id": "txt_1", "type": "textbox", "text": "Hello", "left": 100, "top": 100}
                ],
                "selected_element_ids": ["txt_1"],
                "selected_element": {
                    "id": "txt_1",
                    "type": "textbox",
                    "text": "Hello",
                    "left": 100,
                    "top": 100,
                },
            },
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["requires_confirmation"] is True
    assert data["actions"][0]["action"] == "delete_element"


def test_image_generation_endpoint() -> None:
    resp = client.post(
        "/api/v1/images/generate",
        json={
            "prompt": "Minimalist purple geometric abstract backdrop",
            "style": "abstract",
            "aspect_ratio": "1:1",
            "kind": "background",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["image_url"].startswith("data:image/png;base64,")


def test_upload_validation_rejects_bad_mime() -> None:
    bad_file = io.BytesIO(b"not an image")
    resp = client.post(
        "/api/v1/uploads",
        files={"file": ("evil.exe", bad_file, "application/x-msdownload")},
    )
    assert resp.status_code == 400
