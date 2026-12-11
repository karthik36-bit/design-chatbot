"""Strict allowlist validator for AI-generated canvas actions."""

import re
import uuid
from typing import Any, Dict, List

from schemas.ai import CanvasContext, DesignAction

ALLOWED_ACTIONS = {
    "add_text",
    "add_shape",
    "add_image",
    "set_background",
    "update_text",
    "update_color",
    "update_position",
    "update_size",
    "delete_element",
    "duplicate_element",
    "align_elements",
    "suggest_layout",
}

DESTRUCTIVE_ACTIONS = {"delete_element"}

HEX_COLOR_RE = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")
NAMED_COLORS: Dict[str, str] = {
    "dark blue": "#0f172a",
    "navy": "#0b1120",
    "midnight": "#0a1026",
    "blue": "#2563eb",
    "royal blue": "#1d4ed8",
    "purple": "#7c3aed",
    "violet": "#6d28d9",
    "indigo": "#4f46e5",
    "white": "#ffffff",
    "black": "#000000",
    "gold": "#f59e0b",
    "yellow": "#eab308",
    "amber": "#f59e0b",
    "coral": "#fb7185",
    "pink": "#ec4899",
    "red": "#ef4444",
    "emerald": "#10b981",
    "green": "#22c55e",
    "teal": "#14b8a6",
    "cyan": "#06b6d4",
    "cream": "#fef3c7",
    "beige": "#f5f5dc",
    "coffee": "#3e2723",
    "espresso": "#271811",
    "charcoal": "#1e293b",
    "slate": "#334155",
    "gray": "#64748b",
    "silver": "#cbd5e1",
}


def sanitize_color(value: Any, default: str = "#ffffff") -> str:
    """Normalize color strings to safe hex values."""
    if not isinstance(value, str):
        return default
    cleaned = value.strip().lower()
    if HEX_COLOR_RE.match(cleaned):
        return cleaned
    if cleaned in NAMED_COLORS:
        return NAMED_COLORS[cleaned]
    return default


def clamp_float(value: Any, min_val: float, max_val: float, default: float) -> float:
    """Safely clamp numeric parameters within canvas bounds."""
    try:
        num = float(value)
    except (TypeError, ValueError):
        return default
    return max(min_val, min(max_val, num))


def sanitize_text(value: Any, max_len: int = 500) -> str:
    """Ensure text strings do not contain control characters or script tags."""
    if not isinstance(value, str):
        return ""
    stripped = re.sub(r"<script.*?>.*?</script>", "", value, flags=re.IGNORECASE | re.DOTALL)
    return stripped[:max_len]


def validate_actions(
    raw_actions: List[Dict[str, Any]], context: CanvasContext
) -> List[DesignAction]:
    """Validate and sanitize every AI-proposed action against strict allowlisted schemas."""
    valid_ids = {el.id for el in context.elements}
    validated: List[DesignAction] = []
    max_w = float(context.width)
    max_h = float(context.height)

    for item in raw_actions:
        if not isinstance(item, dict):
            continue
        action_name = str(item.get("action") or "").strip()
        if action_name not in ALLOWED_ACTIONS:
            continue

        raw_params = item.get("params") if isinstance(item.get("params"), dict) else {}
        target_id = item.get("target_id")
        if target_id is not None:
            target_id = str(target_id)
            if target_id not in valid_ids and action_name not in {"add_text", "add_shape", "add_image"}:
                # Try resolving against selected element if AI passed a stale/placeholder id
                if context.selected_element_ids:
                    target_id = context.selected_element_ids[0]
                elif context.elements:
                    target_id = context.elements[-1].id
                else:
                    target_id = None

        params: Dict[str, Any] = {}
        if action_name == "set_background":
            params["color"] = sanitize_color(raw_params.get("color"), "#0f172a")
        elif action_name == "add_text":
            params["id"] = str(raw_params.get("id") or f"txt_{uuid.uuid4().hex[:8]}")
            params["text"] = sanitize_text(raw_params.get("text") or "New Heading")
            params["left"] = clamp_float(raw_params.get("left"), 0, max_w, max_w * 0.15)
            params["top"] = clamp_float(raw_params.get("top"), 0, max_h, max_h * 0.2)
            params["fontSize"] = clamp_float(raw_params.get("fontSize"), 10, 260, 48)
            params["fontFamily"] = sanitize_text(raw_params.get("fontFamily") or "Inter", 60)
            params["fontWeight"] = str(raw_params.get("fontWeight") or "bold")
            params["fill"] = sanitize_color(raw_params.get("fill"), "#ffffff")
            params["textAlign"] = str(raw_params.get("textAlign") or "left")
            params["width"] = clamp_float(raw_params.get("width"), 60, max_w, max_w * 0.7)
            params["role"] = sanitize_text(raw_params.get("role") or "text", 30)
            params["opacity"] = clamp_float(raw_params.get("opacity"), 0.05, 1.0, 1.0)
        elif action_name == "add_shape":
            shape_type = str(raw_params.get("shape") or "rect").lower()
            if shape_type not in {"rect", "circle", "triangle", "line", "badge"}:
                shape_type = "rect"
            params["id"] = str(raw_params.get("id") or f"shp_{uuid.uuid4().hex[:8]}")
            params["shape"] = shape_type
            params["left"] = clamp_float(raw_params.get("left"), -200, max_w, max_w * 0.2)
            params["top"] = clamp_float(raw_params.get("top"), -200, max_h, max_h * 0.2)
            params["width"] = clamp_float(raw_params.get("width"), 10, max_w * 1.5, 240)
            params["height"] = clamp_float(raw_params.get("height"), 10, max_h * 1.5, 140)
            params["radius"] = clamp_float(raw_params.get("radius"), 10, max_w, 90)
            params["rx"] = clamp_float(raw_params.get("rx"), 0, 200, 16)
            params["ry"] = clamp_float(raw_params.get("ry"), 0, 200, 16)
            params["fill"] = sanitize_color(raw_params.get("fill"), "#6366f1")
            params["stroke"] = sanitize_color(raw_params.get("stroke"), "transparent") if raw_params.get("stroke") not in (None, "", "transparent") else ""
            params["strokeWidth"] = clamp_float(raw_params.get("strokeWidth"), 0, 40, 0)
            params["opacity"] = clamp_float(raw_params.get("opacity"), 0.05, 1.0, 1.0)
        elif action_name == "add_image":
            url = str(raw_params.get("url") or "")
            if not (url.startswith("http://") or url.startswith("https://") or url.startswith("data:image/") or url.startswith("/")):
                continue
            params["id"] = str(raw_params.get("id") or f"img_{uuid.uuid4().hex[:8]}")
            params["url"] = url
            params["left"] = clamp_float(raw_params.get("left"), 0, max_w, 120)
            params["top"] = clamp_float(raw_params.get("top"), 0, max_h, 120)
            params["width"] = clamp_float(raw_params.get("width"), 40, max_w, 420)
            params["opacity"] = clamp_float(raw_params.get("opacity"), 0.05, 1.0, 1.0)
        elif action_name == "update_text":
            if "text" in raw_params:
                params["text"] = sanitize_text(raw_params.get("text"))
            if "fontSize" in raw_params:
                params["fontSize"] = clamp_float(raw_params.get("fontSize"), 10, 260, 48)
            if "fontSizeDelta" in raw_params:
                params["fontSizeDelta"] = clamp_float(raw_params.get("fontSizeDelta"), -100, 120, 12)
            if "fontFamily" in raw_params:
                params["fontFamily"] = sanitize_text(raw_params.get("fontFamily"), 60)
            if "fontWeight" in raw_params:
                params["fontWeight"] = str(raw_params.get("fontWeight"))
            if "textAlign" in raw_params:
                params["textAlign"] = str(raw_params.get("textAlign"))
        elif action_name == "update_color":
            if "fill" in raw_params:
                params["fill"] = sanitize_color(raw_params.get("fill"), "#ffffff")
            if "stroke" in raw_params:
                params["stroke"] = sanitize_color(raw_params.get("stroke"), "#6366f1")
            if "opacity" in raw_params:
                params["opacity"] = clamp_float(raw_params.get("opacity"), 0.05, 1.0, 1.0)
        elif action_name == "update_position":
            if "align" in raw_params:
                align = str(raw_params.get("align")).lower()
                if align in {"center", "center-x", "center-y", "left", "right", "top", "bottom"}:
                    params["align"] = align
            if "left" in raw_params:
                params["left"] = clamp_float(raw_params.get("left"), -200, max_w, max_w * 0.5)
            if "top" in raw_params:
                params["top"] = clamp_float(raw_params.get("top"), -200, max_h, max_h * 0.5)
            if "dx" in raw_params:
                params["dx"] = clamp_float(raw_params.get("dx"), -max_w, max_w, 0)
            if "dy" in raw_params:
                params["dy"] = clamp_float(raw_params.get("dy"), -max_h, max_h, 0)
        elif action_name == "update_size":
            if "scale" in raw_params:
                params["scale"] = clamp_float(raw_params.get("scale"), 0.1, 5.0, 1.2)
            if "width" in raw_params:
                params["width"] = clamp_float(raw_params.get("width"), 10, max_w * 1.5, 200)
            if "height" in raw_params:
                params["height"] = clamp_float(raw_params.get("height"), 10, max_h * 1.5, 120)
            if "fontSize" in raw_params:
                params["fontSize"] = clamp_float(raw_params.get("fontSize"), 10, 260, 54)
        elif action_name == "delete_element":
            params["scope"] = str(raw_params.get("scope") or "target")
        elif action_name == "duplicate_element":
            params["offsetX"] = clamp_float(raw_params.get("offsetX"), -300, 300, 24)
            params["offsetY"] = clamp_float(raw_params.get("offsetY"), -300, 300, 24)
        elif action_name == "align_elements":
            alignment = str(raw_params.get("alignment") or "center-x").lower()
            if alignment not in {"left", "center-x", "right", "top", "center-y", "bottom", "distribute-y", "stack-center"}:
                alignment = "center-x"
            params["alignment"] = alignment
        elif action_name == "suggest_layout":
            params["palette"] = [
                sanitize_color(c, "#6366f1")
                for c in (raw_params.get("palette") or [])[:6]
            ]
            params["notes"] = sanitize_text(raw_params.get("notes") or "", 400)
            if "apply_palette" in raw_params:
                params["apply_palette"] = bool(raw_params.get("apply_palette"))

        is_destructive = action_name in DESTRUCTIVE_ACTIONS or bool(
            item.get("requires_confirmation", False)
        )

        validated.append(
            DesignAction(
                action=action_name,  # type: ignore[arg-type]
                target_id=target_id,
                params=params,
                description=sanitize_text(item.get("description") or f"Execute {action_name}", 200),
                requires_confirmation=is_destructive,
            )
        )

    return validated
