"""Supabase PostgreSQL & local JSON store service for projects, chat history, and assets."""

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

from supabase import Client, create_client

from config import BASE_DIR, get_settings
from utils.logger import logger
from utils.security import DEMO_USER_EMAIL, DEMO_USER_ID

LOCAL_DB_PATH = BASE_DIR / ".local_store" / "db.json"

_supabase_client: Optional[Client] = None


def get_supabase_client() -> Optional[Client]:
    """Return a cached Supabase client when credentials are configured."""
    global _supabase_client
    settings = get_settings()
    if not settings.has_supabase:
        return None
    if _supabase_client is None:
        key = settings.supabase_service_role_key or settings.supabase_anon_key
        _supabase_client = create_client(settings.supabase_url, key)
    return _supabase_client


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _seed_projects() -> List[Dict[str, Any]]:
    now = _now_iso()
    return [
        {
            "id": "proj-summer-launch",
            "user_id": DEMO_USER_ID,
            "project_name": "Summer Product Launch",
            "category": "Instagram Post",
            "width": 1080,
            "height": 1080,
            "thumbnail_url": None,
            "created_at": now,
            "updated_at": now,
            "canvas_data": {
                "version": "6.0.0",
                "background": "#0b1120",
                "objects": [
                    {
                        "type": "Rect",
                        "left": 86,
                        "top": 86,
                        "width": 908,
                        "height": 908,
                        "rx": 32,
                        "ry": 32,
                        "fill": "#111c36",
                        "stroke": "#6366f1",
                        "strokeWidth": 3,
                        "id": "seed_card_1",
                        "name": "Frame Card",
                    },
                    {
                        "type": "Textbox",
                        "left": 140,
                        "top": 300,
                        "width": 800,
                        "text": "SUMMER\nCOLLECTION",
                        "fontSize": 92,
                        "fontFamily": "Montserrat",
                        "fontWeight": "bold",
                        "fill": "#ffffff",
                        "textAlign": "center",
                        "id": "seed_heading_1",
                        "name": "Main Heading",
                        "role": "heading",
                    },
                    {
                        "type": "Textbox",
                        "left": 180,
                        "top": 560,
                        "width": 720,
                        "text": "Minimal silhouettes crafted for bright days",
                        "fontSize": 34,
                        "fontFamily": "Inter",
                        "fill": "#a5b4fc",
                        "textAlign": "center",
                        "id": "seed_sub_1",
                        "name": "Subtitle",
                        "role": "subtitle",
                    },
                ],
            },
        },
        {
            "id": "proj-ai-youtube",
            "user_id": DEMO_USER_ID,
            "project_name": "AI Engineering YouTube Thumbnail",
            "category": "YouTube Thumbnail",
            "width": 1280,
            "height": 720,
            "thumbnail_url": None,
            "created_at": now,
            "updated_at": now,
            "canvas_data": {
                "version": "6.0.0",
                "background": "#090d1f",
                "objects": [
                    {
                        "type": "Rect",
                        "left": 70,
                        "top": 95,
                        "width": 250,
                        "height": 58,
                        "rx": 14,
                        "ry": 14,
                        "fill": "#7c3aed",
                        "id": "seed_badge_2",
                        "name": "Badge",
                    },
                    {
                        "type": "Textbox",
                        "left": 85,
                        "top": 108,
                        "width": 220,
                        "text": "LIVE BUILD",
                        "fontSize": 28,
                        "fontFamily": "Montserrat",
                        "fontWeight": "bold",
                        "fill": "#ffffff",
                        "textAlign": "center",
                        "id": "seed_badge_txt_2",
                        "name": "Badge Label",
                    },
                    {
                        "type": "Textbox",
                        "left": 70,
                        "top": 200,
                        "width": 620,
                        "text": "SHIPPING AI\nDESIGN APPS",
                        "fontSize": 96,
                        "fontFamily": "Montserrat",
                        "fontWeight": "bold",
                        "fill": "#f8fafc",
                        "textAlign": "left",
                        "id": "seed_heading_2",
                        "name": "Hero Title",
                        "role": "heading",
                    },
                ],
            },
        },
    ]


def _load_local_db() -> Dict[str, Any]:
    LOCAL_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if not LOCAL_DB_PATH.exists():
        initial = {
            "users": [
                {
                    "id": DEMO_USER_ID,
                    "email": DEMO_USER_EMAIL,
                    "created_at": _now_iso(),
                }
            ],
            "projects": _seed_projects(),
            "chat_history": [],
            "assets": [],
        }
        LOCAL_DB_PATH.write_text(json.dumps(initial, indent=2), encoding="utf-8")
        return initial
    return json.loads(LOCAL_DB_PATH.read_text(encoding="utf-8"))


def _save_local_db(data: Dict[str, Any]) -> None:
    LOCAL_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    LOCAL_DB_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


async def list_projects(user_id: str, search: Optional[str] = None) -> List[Dict[str, Any]]:
    client = get_supabase_client()
    if client is not None:
        try:
            query = client.table("projects").select("*").eq("user_id", user_id).order("updated_at", desc=True)
            res = query.execute()
            items = res.data or []
            if search:
                s = search.lower()
                items = [p for p in items if s in (p.get("project_name") or "").lower()]
            return items
        except Exception as exc:
            logger.warning("Supabase list_projects failed (%s); using local store.", exc)

    db = _load_local_db()
    items = [p for p in db["projects"] if p["user_id"] == user_id]
    if search:
        s = search.lower()
        items = [p for p in items if s in p["project_name"].lower() or s in p.get("category", "").lower()]
    items.sort(key=lambda p: p["updated_at"], reverse=True)
    return items


async def get_project(user_id: str, project_id: str) -> Optional[Dict[str, Any]]:
    client = get_supabase_client()
    if client is not None:
        try:
            res = client.table("projects").select("*").eq("id", project_id).eq("user_id", user_id).limit(1).execute()
            if res.data:
                return res.data[0]
        except Exception as exc:
            logger.warning("Supabase get_project failed (%s); checking local store.", exc)

    db = _load_local_db()
    for p in db["projects"]:
        if p["id"] == project_id and p["user_id"] == user_id:
            return p
    return None


async def create_project(user_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    now = _now_iso()
    record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "project_name": payload["project_name"],
        "canvas_data": payload.get("canvas_data") or {"background": "#0f172a", "objects": []},
        "thumbnail_url": payload.get("thumbnail_url"),
        "width": payload.get("width", 1080),
        "height": payload.get("height", 1080),
        "category": payload.get("category", "Social Media"),
        "created_at": now,
        "updated_at": now,
    }
    client = get_supabase_client()
    if client is not None:
        try:
            res = client.table("projects").insert(record).execute()
            if res.data:
                return res.data[0]
        except Exception as exc:
            logger.warning("Supabase create_project failed (%s); saving locally.", exc)

    db = _load_local_db()
    db["projects"].append(record)
    _save_local_db(db)
    return record


async def update_project(user_id: str, project_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    updates_clean = {k: v for k, v in updates.items() if v is not None}
    updates_clean["updated_at"] = _now_iso()

    client = get_supabase_client()
    if client is not None:
        try:
            res = (
                client.table("projects")
                .update(updates_clean)
                .eq("id", project_id)
                .eq("user_id", user_id)
                .execute()
            )
            if res.data:
                return res.data[0]
        except Exception as exc:
            logger.warning("Supabase update_project failed (%s); updating locally.", exc)

    db = _load_local_db()
    for idx, p in enumerate(db["projects"]):
        if p["id"] == project_id and p["user_id"] == user_id:
            db["projects"][idx] = {**p, **updates_clean}
            _save_local_db(db)
            return db["projects"][idx]
    return None


async def delete_project(user_id: str, project_id: str) -> bool:
    client = get_supabase_client()
    if client is not None:
        try:
            res = client.table("projects").delete().eq("id", project_id).eq("user_id", user_id).execute()
            if res.data:
                return True
        except Exception as exc:
            logger.warning("Supabase delete_project failed (%s); deleting locally.", exc)

    db = _load_local_db()
    before = len(db["projects"])
    db["projects"] = [p for p in db["projects"] if not (p["id"] == project_id and p["user_id"] == user_id)]
    if len(db["projects"]) < before:
        _save_local_db(db)
        return True
    return False


async def save_chat_entry(user_id: str, project_id: str, role: str, message: str) -> None:
    entry = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "project_id": project_id,
        "role": role,
        "message": message,
        "created_at": _now_iso(),
    }
    client = get_supabase_client()
    if client is not None:
        try:
            client.table("chat_history").insert(entry).execute()
            return
        except Exception as exc:
            logger.warning("Supabase save_chat_entry failed (%s); saving locally.", exc)

    db = _load_local_db()
    db["chat_history"].append(entry)
    _save_local_db(db)


async def list_chat_history(user_id: str, project_id: str) -> List[Dict[str, Any]]:
    client = get_supabase_client()
    if client is not None:
        try:
            res = (
                client.table("chat_history")
                .select("*")
                .eq("user_id", user_id)
                .eq("project_id", project_id)
                .order("created_at")
                .execute()
            )
            return res.data or []
        except Exception as exc:
            logger.warning("Supabase list_chat_history failed (%s); reading locally.", exc)

    db = _load_local_db()
    return [
        c
        for c in db["chat_history"]
        if c["user_id"] == user_id and c["project_id"] == project_id
    ]


async def save_asset_record(
    user_id: str,
    project_id: Optional[str],
    asset_url: str,
    asset_type: str,
    filename: str,
) -> Dict[str, Any]:
    record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "project_id": project_id,
        "asset_url": asset_url,
        "asset_type": asset_type,
        "filename": filename,
        "created_at": _now_iso(),
    }
    client = get_supabase_client()
    if client is not None:
        try:
            res = client.table("assets").insert({
                "id": record["id"],
                "user_id": user_id,
                "project_id": project_id,
                "asset_url": asset_url,
                "asset_type": asset_type,
                "created_at": record["created_at"],
            }).execute()
            if res.data:
                return res.data[0]
        except Exception as exc:
            logger.warning("Supabase save_asset_record failed (%s); saving locally.", exc)

    db = _load_local_db()
    db["assets"].append(record)
    _save_local_db(db)
    return record


async def list_assets(user_id: str) -> List[Dict[str, Any]]:
    client = get_supabase_client()
    if client is not None:
        try:
            res = client.table("assets").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
            return res.data or []
        except Exception as exc:
            logger.warning("Supabase list_assets failed (%s); reading locally.", exc)

    db = _load_local_db()
    return [a for a in reversed(db["assets"]) if a["user_id"] == user_id]
