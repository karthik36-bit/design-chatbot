"""Groq AI service for context-aware graphic design assistance and structured JSON commands."""

import json
import re
from typing import Any, Dict, List, Optional, Tuple

from groq import AsyncGroq

from config import get_settings
from schemas.ai import AIChatRequest, AIChatResponse, CanvasContext, CanvasElementSummary
from services.command_validator import NAMED_COLORS, sanitize_color, validate_actions
from utils.logger import logger

SYSTEM_PROMPT = """You are DesignAI Copilot, an expert graphic designer and layout engineer embedded inside DesignAI Studio (like GitHub Copilot inside VS Code).
You receive the user's natural-language design command along with the LIVE canvas state (dimensions, background_color, elements list with IDs, coordinates, text, colors, font sizes, and currently selected element).

You MUST respond ONLY with a valid JSON object matching this schema:
{
  "message": "Clear, helpful designer explanation of what you did or recommend.",
  "actions": [
    {
      "action": "<ONE OF: add_text | add_shape | add_image | set_background | update_text | update_color | update_position | update_size | delete_element | duplicate_element | align_elements | suggest_layout>",
      "target_id": "<exact element id from canvas_context when modifying/deleting/duplicating an existing element, or null>",
      "params": { ... },
      "description": "Short human-readable step summary",
      "requires_confirmation": false
    }
  ],
  "suggestions": ["2-3 short follow-up prompt ideas"]
}

Action parameter rules:
- set_background: {"color": "#hex"}
- add_text: {"text": "...", "left": number, "top": number, "width": number, "fontSize": number, "fontFamily": "Inter|Playfair Display|Montserrat|Poppins|Space Grotesk", "fontWeight": "normal|bold|800", "fill": "#hex", "textAlign": "left|center|right", "role": "heading|subtitle|body|cta"}
- add_shape: {"shape": "rect|circle|triangle|badge", "left": number, "top": number, "width": number, "height": number, "radius": number, "rx": number, "ry": number, "fill": "#hex", "stroke": "#hex", "strokeWidth": number, "opacity": 0.05..1.0}
- update_text: {"text": "...", "fontSize": number, "fontSizeDelta": number, "fontFamily": "...", "fontWeight": "...", "textAlign": "..."} (requires target_id)
- update_color: {"fill": "#hex", "stroke": "#hex", "opacity": 0.05..1.0} (requires target_id)
- update_position: {"align": "center|center-x|center-y|left|right|top|bottom", "left": number, "top": number, "dx": number, "dy": number} (requires target_id)
- update_size: {"scale": number, "width": number, "height": number, "fontSize": number} (requires target_id)
- delete_element: {"scope": "target|all"} (set requires_confirmation: true!)
- duplicate_element: {"offsetX": number, "offsetY": number} (requires target_id)
- align_elements: {"alignment": "left|center-x|right|top|center-y|bottom|stack-center"}
- suggest_layout: {"palette": ["#hex1", "#hex2", "#hex3", "#hex4"], "notes": "...", "apply_palette": false}

Design Principles:
- Keep high contrast between background and text.
- Respect canvas_context.width and canvas_context.height so elements fit cleanly with generous margins.
- If the user asks to explain the selected design or suggest colors without changing objects, return an insightful message and `suggest_layout` (or empty actions).
- Never return JavaScript code. Only return strict JSON."""


def _find_heading_element(ctx: CanvasContext) -> Optional[CanvasElementSummary]:
    """Locate the primary heading/title text element on the canvas."""
    if ctx.selected_element and ctx.selected_element.type in {"i-text", "textbox", "text"}:
        return ctx.selected_element
    text_elements = [el for el in ctx.elements if el.type in {"i-text", "textbox", "text"}]
    if not text_elements:
        return None
    for el in text_elements:
        if (el.role or "").lower() in {"heading", "title"} or (el.name or "").lower().startswith("heading"):
            return el
    return max(text_elements, key=lambda e: e.fontSize or 24)


def _extract_color_from_prompt(prompt_lower: str) -> Optional[str]:
    hex_match = re.search(r"#(?:[0-9a-f]{3}|[0-9a-f]{6})\b", prompt_lower)
    if hex_match:
        return hex_match.group(0)
    for name in sorted(NAMED_COLORS.keys(), key=len, reverse=True):
        if name in prompt_lower:
            return NAMED_COLORS[name]
    return None


def _build_template_actions(kind: str, w: int, h: int) -> Tuple[str, List[Dict[str, Any]], List[str]]:
    """Generate polished multi-element layout compositions for common design templates."""
    if kind == "birthday":
        actions = [
            {"action": "set_background", "params": {"color": "#0b1120"}, "description": "Set deep navy backdrop"},
            {"action": "add_shape", "params": {"shape": "circle", "left": w * 0.68, "top": h * 0.08, "radius": w * 0.22, "fill": "#7c3aed", "opacity": 0.25}, "description": "Add ambient purple glow"},
            {"action": "add_shape", "params": {"shape": "circle", "left": w * 0.05, "top": h * 0.65, "radius": w * 0.18, "fill": "#2563eb", "opacity": 0.22}, "description": "Add ambient blue glow"},
            {"action": "add_shape", "params": {"shape": "rect", "left": w * 0.08, "top": h * 0.08, "width": w * 0.84, "height": h * 0.84, "rx": 28, "ry": 28, "fill": "#111c36", "stroke": "#8b5cf6", "strokeWidth": 2, "opacity": 0.85}, "description": "Add framed poster card"},
            {"action": "add_text", "params": {"text": "YOU'RE INVITED", "left": w * 0.15, "top": h * 0.18, "width": w * 0.7, "fontSize": round(w * 0.032), "fontFamily": "Montserrat", "fontWeight": "bold", "fill": "#a78bfa", "textAlign": "center", "role": "kicker"}, "description": "Add invitation kicker"},
            {"action": "add_text", "params": {"text": "HAPPY\nBIRTHDAY", "left": w * 0.12, "top": h * 0.27, "width": w * 0.76, "fontSize": round(w * 0.105), "fontFamily": "Montserrat", "fontWeight": "800", "fill": "#ffffff", "textAlign": "center", "role": "heading"}, "description": "Add birthday hero title"},
            {"action": "add_text", "params": {"text": "Join us for music, rooftop drinks & celebration", "left": w * 0.16, "top": h * 0.56, "width": w * 0.68, "fontSize": round(w * 0.036), "fontFamily": "Inter", "fontWeight": "normal", "fill": "#cbd5e1", "textAlign": "center", "role": "subtitle"}, "description": "Add event subtitle"},
            {"action": "add_shape", "params": {"shape": "rect", "left": w * 0.26, "top": h * 0.70, "width": w * 0.48, "height": round(h * 0.085), "rx": 24, "ry": 24, "fill": "#7c3aed"}, "description": "Add CTA pill"},
            {"action": "add_text", "params": {"text": "SATURDAY • 8:00 PM • SKYLOFT", "left": w * 0.27, "top": h * 0.725, "width": w * 0.46, "fontSize": round(w * 0.028), "fontFamily": "Inter", "fontWeight": "bold", "fill": "#ffffff", "textAlign": "center", "role": "cta"}, "description": "Add event date & venue"},
        ]
        return (
            "Created a modern dark-navy & violet Birthday Poster with balanced typography, glowing accents, and event details.",
            actions,
            ["Change the accent color to gold", "Add a guest name like ALEX", "Make the title larger"],
        )

    if kind == "coffee":
        actions = [
            {"action": "set_background", "params": {"color": "#1c120d"}, "description": "Set warm espresso background"},
            {"action": "add_shape", "params": {"shape": "circle", "left": w * 0.58, "top": h * 0.14, "radius": w * 0.26, "fill": "#d97706", "opacity": 0.2}, "description": "Add warm amber highlight"},
            {"action": "add_shape", "params": {"shape": "rect", "left": w * 0.08, "top": h * 0.12, "width": w * 0.84, "height": h * 0.76, "rx": 24, "ry": 24, "fill": "#291a13", "stroke": "#f59e0b", "strokeWidth": 2, "opacity": 0.92}, "description": "Add artisan coffee card"},
            {"action": "add_text", "params": {"text": "ARTISAN ROASTERY", "left": w * 0.14, "top": h * 0.19, "width": w * 0.72, "fontSize": round(w * 0.028), "fontFamily": "Montserrat", "fontWeight": "bold", "fill": "#fbbf24", "textAlign": "left", "role": "kicker"}, "description": "Add brand label"},
            {"action": "add_text", "params": {"text": "MORNING\nESPRESSO\nCRAFT", "left": w * 0.14, "top": h * 0.26, "width": w * 0.72, "fontSize": round(w * 0.092), "fontFamily": "Playfair Display", "fontWeight": "bold", "fill": "#fef3c7", "textAlign": "left", "role": "heading"}, "description": "Add coffee shop headline"},
            {"action": "add_text", "params": {"text": "Single-origin beans roasted fresh every morning. Buy 1 get 1 before 10 AM.", "left": w * 0.14, "top": h * 0.59, "width": w * 0.7, "fontSize": round(w * 0.032), "fontFamily": "Inter", "fontWeight": "normal", "fill": "#e7d3be", "textAlign": "left", "role": "subtitle"}, "description": "Add coffee promo copy"},
            {"action": "add_shape", "params": {"shape": "rect", "left": w * 0.14, "top": h * 0.73, "width": w * 0.38, "height": round(h * 0.075), "rx": 18, "ry": 18, "fill": "#f59e0b"}, "description": "Add order button"},
            {"action": "add_text", "params": {"text": "VISIT US TODAY", "left": w * 0.15, "top": h * 0.75, "width": w * 0.36, "fontSize": round(w * 0.028), "fontFamily": "Montserrat", "fontWeight": "bold", "fill": "#1c120d", "textAlign": "center", "role": "cta"}, "description": "Add CTA label"},
        ]
        return (
            "Designed a warm artisan Coffee Shop Advertisement using espresso tones, cream serif typography, and amber CTAs.",
            actions,
            ["Center align all elements", "Add a 20% OFF badge", "Generate a coffee cup background image"],
        )

    # YouTube thumbnail (16:9 friendly)
    actions = [
        {"action": "set_background", "params": {"color": "#090f24"}, "description": "Set high-contrast dark background"},
        {"action": "add_shape", "params": {"shape": "rect", "left": w * 0.52, "top": h * 0.08, "width": w * 0.43, "height": h * 0.84, "rx": 24, "ry": 24, "fill": "#4f46e5", "opacity": 0.32, "stroke": "#818cf8", "strokeWidth": 3}, "description": "Add focal subject frame"},
        {"action": "add_shape", "params": {"shape": "rect", "left": w * 0.06, "top": h * 0.14, "width": w * 0.22, "height": round(h * 0.08), "rx": 12, "ry": 12, "fill": "#ef4444"}, "description": "Add red attention badge"},
        {"action": "add_text", "params": {"text": "NEW 2026", "left": w * 0.065, "top": h * 0.155, "width": w * 0.21, "fontSize": round(h * 0.042), "fontFamily": "Montserrat", "fontWeight": "800", "fill": "#ffffff", "textAlign": "center", "role": "kicker"}, "description": "Add badge text"},
        {"action": "add_text", "params": {"text": "BUILD AI\nAPPS FAST", "left": w * 0.06, "top": h * 0.28, "width": w * 0.44, "fontSize": round(h * 0.14), "fontFamily": "Montserrat", "fontWeight": "800", "fill": "#ffffff", "textAlign": "left", "role": "heading"}, "description": "Add high-impact thumbnail title"},
        {"action": "add_text", "params": {"text": "FULL TUTORIAL + SOURCE CODE", "left": w * 0.06, "top": h * 0.72, "width": w * 0.44, "fontSize": round(h * 0.052), "fontFamily": "Inter", "fontWeight": "bold", "fill": "#fbbf24", "textAlign": "left", "role": "subtitle"}, "description": "Add bold subtitle"},
    ]
    return (
        "Built a high-CTR YouTube Thumbnail layout with bold left-aligned typography, high-contrast badge, and focal subject frame.",
        actions,
        ["Change the title text", "Set background to purple", "Generate an illustration inside the frame"],
    )


def _deterministic_fallback(req: AIChatRequest) -> AIChatResponse:
    """Rule-based design interpreter when GROQ_API_KEY is absent or Groq fails."""
    ctx = req.canvas_context
    prompt = req.prompt.strip()
    lower = prompt.lower()
    w, h = ctx.width, ctx.height
    actions: List[Dict[str, Any]] = []
    message = ""
    suggestions = [
        "Change the background to dark blue",
        "Add a subtitle below the heading",
        "Align all objects properly",
    ]

    if "birthday" in lower:
        message, actions, suggestions = _build_template_actions("birthday", w, h)
    elif "coffee" in lower or "cafe" in lower or "espresso" in lower:
        message, actions, suggestions = _build_template_actions("coffee", w, h)
    elif "youtube" in lower or "thumbnail" in lower:
        message, actions, suggestions = _build_template_actions("thumbnail", w, h)
    elif "background" in lower and any(k in lower for k in ["change", "set", "make", "color"]):
        color = _extract_color_from_prompt(lower) or "#0f172a"
        actions.append(
            {
                "action": "set_background",
                "params": {"color": color},
                "description": f"Set canvas background to {color}",
            }
        )
        message = f"Updated the canvas background color to `{color}`."
    elif "summer sale" in lower or ("add" in lower and ("heading" in lower or "title" in lower or "text" in lower)):
        quoted = re.search(r"['\"]([^'\"]+)['\"]", prompt)
        if quoted:
            text_val = quoted.group(1)
        elif "called " in lower:
            text_val = prompt.split("called ", 1)[1].strip().rstrip(".")
        elif "summer sale" in lower:
            text_val = "SUMMER SALE"
        else:
            text_val = "DESIGN STUDIO"
        actions.append(
            {
                "action": "add_text",
                "params": {
                    "text": text_val,
                    "left": w * 0.14,
                    "top": h * 0.22,
                    "width": w * 0.72,
                    "fontSize": round(w * 0.085),
                    "fontFamily": "Montserrat",
                    "fontWeight": "800",
                    "fill": "#ffffff",
                    "textAlign": "center",
                    "role": "heading",
                },
                "description": f"Add heading '{text_val}'",
            }
        )
        message = f"Added a bold heading `{text_val}` to the canvas."
        suggestions = ["Increase the title font size", "Move the heading to the center", "Add a subtitle below the heading"]
    elif "subtitle" in lower:
        heading = _find_heading_element(ctx)
        top_pos = (heading.top + heading.height + 24) if heading else h * 0.48
        left_pos = heading.left if heading else w * 0.15
        width_val = heading.width if (heading and heading.width > 80) else w * 0.7
        actions.append(
            {
                "action": "add_text",
                "params": {
                    "text": "Crafted with precision • Limited time only",
                    "left": left_pos,
                    "top": min(top_pos, h * 0.85),
                    "width": width_val,
                    "fontSize": round(w * 0.036),
                    "fontFamily": "Inter",
                    "fontWeight": "normal",
                    "fill": "#cbd5e1",
                    "textAlign": "center",
                    "role": "subtitle",
                },
                "description": "Add subtitle below the heading",
            }
        )
        message = "Added a balanced subtitle positioned cleanly below your heading."
    elif ("increase" in lower or "bigger" in lower or "larger" in lower) and ("font" in lower or "size" in lower or "title" in lower or "heading" in lower):
        target = _find_heading_element(ctx)
        if target:
            new_size = min(220, round((target.fontSize or 48) * 1.25))
            actions.append(
                {
                    "action": "update_text",
                    "target_id": target.id,
                    "params": {"fontSize": new_size},
                    "description": f"Increase font size to {new_size}px",
                }
            )
            message = f"Increased the title font size from {round(target.fontSize or 48)}px to {new_size}px."
        else:
            message = "There is no text element on the canvas yet. Add a heading first and I can scale it up!"
    elif ("move" in lower or "center" in lower) and ("heading" in lower or "title" in lower or "selected" in lower or ctx.selected_element):
        target = ctx.selected_element or _find_heading_element(ctx)
        if target:
            actions.append(
                {
                    "action": "update_position",
                    "target_id": target.id,
                    "params": {"align": "center"},
                    "description": "Center element horizontally & vertically",
                }
            )
            message = f"Centered `{target.text or target.name or target.type}` on the canvas."
        else:
            message = "No element found to move. Select or add an element first."
    elif "align" in lower:
        actions.append(
            {
                "action": "align_elements",
                "params": {"alignment": "center-x"},
                "description": "Center-align all objects horizontally",
            }
        )
        message = "Aligned all canvas elements cleanly along the horizontal center axis."
    elif "delete" in lower or "remove" in lower:
        target = ctx.selected_element or (ctx.elements[-1] if ctx.elements else None)
        if target:
            actions.append(
                {
                    "action": "delete_element",
                    "target_id": target.id,
                    "params": {"scope": "target"},
                    "description": f"Delete {target.text or target.name or target.type}",
                    "requires_confirmation": True,
                }
            )
            message = f"Ready to delete `{target.text or target.name or target.type}`. Please confirm this destructive action below."
        else:
            message = "There are no elements on the canvas to delete."
    elif "duplicate" in lower or "copy" in lower:
        target = ctx.selected_element or (ctx.elements[-1] if ctx.elements else None)
        if target:
            actions.append(
                {
                    "action": "duplicate_element",
                    "target_id": target.id,
                    "params": {"offsetX": 30, "offsetY": 30},
                    "description": f"Duplicate {target.text or target.name or target.type}",
                }
            )
            message = f"Duplicated `{target.text or target.name or target.type}` with a 30px offset."
        else:
            message = "Select an element on the canvas first to duplicate it."
    elif "professional" in lower or "polish" in lower or "improve" in lower:
        actions.append(
            {
                "action": "set_background",
                "params": {"color": "#0b1120"},
                "description": "Apply executive dark navy background",
            }
        )
        actions.append(
            {
                "action": "align_elements",
                "params": {"alignment": "center-x"},
                "description": "Center-align design hierarchy",
            }
        )
        heading = _find_heading_element(ctx)
        if heading:
            actions.append(
                {
                    "action": "update_color",
                    "target_id": heading.id,
                    "params": {"fill": "#f8fafc"},
                    "description": "Boost heading contrast",
                }
            )
        actions.append(
            {
                "action": "suggest_layout",
                "params": {
                    "palette": ["#0b1120", "#6366f1", "#38bdf8", "#f8fafc"],
                    "notes": "Unified dark-navy visual hierarchy with centered alignment and crisp contrast.",
                },
                "description": "Apply professional palette & hierarchy",
            }
        )
        message = "Polished your design: applied a sleek `#0b1120` dark-navy backdrop, centered the layout, and boosted heading contrast."
    elif "color" in lower or "palette" in lower or "suggest" in lower:
        if ctx.selected_element and _extract_color_from_prompt(lower):
            color = _extract_color_from_prompt(lower) or "#6366f1"
            actions.append(
                {
                    "action": "update_color",
                    "target_id": ctx.selected_element.id,
                    "params": {"fill": color},
                    "description": f"Update selected element color to {color}",
                }
            )
            message = f"Updated the selected element's fill color to `{color}`."
        else:
            actions.append(
                {
                    "action": "suggest_layout",
                    "params": {
                        "palette": ["#0f172a", "#7c3aed", "#38bdf8", "#f8fafc"],
                        "notes": "Midnight Navy + Electric Violet + Sky Blue + Crisp White gives high readability for modern SaaS and social graphics.",
                    },
                    "description": "Recommend curated 4-color palette",
                }
            )
            message = (
                "Here is a high-contrast modern palette tailored to your canvas:\n"
                "- **Background**: `#0f172a` (Midnight Navy)\n"
                "- **Primary Accent**: `#7c3aed` (Electric Violet)\n"
                "- **Highlight**: `#38bdf8` (Sky Cyan)\n"
                "- **Typography**: `#f8fafc` (Crisp White)"
            )
    elif "explain" in lower or "describe" in lower or "analyze" in lower or "review" in lower:
        sel = ctx.selected_element
        if sel:
            message = (
                f"**Selected Element Analysis (`{sel.name or sel.type}`)**\n"
                f"- **Type**: `{sel.type}` | **ID**: `{sel.id}`\n"
                f"- **Position & Size**: `({round(sel.left)}, {round(sel.top)})` • `{round(sel.width)}×{round(sel.height)}px`\n"
                f"- **Style**: Fill `{sel.fill or 'none'}`, Opacity `{round((sel.opacity or 1) * 100)}%`"
                + (f", Font `{sel.fontFamily or 'Inter'}` at `{round(sel.fontSize or 24)}px`" if sel.text else "")
                + "\n- **Recommendation**: Ensure at least 4.5:1 contrast against the `"
                + ctx.background_color
                + "` background and keep 8% outer margin."
            )
        else:
            message = (
                f"**Canvas Summary ({ctx.width}×{ctx.height}px)**\n"
                f"- Background: `{ctx.background_color}`\n"
                f"- Total Objects: `{ctx.object_count}`\n"
                f"- Tip: Click any object on the canvas to inspect its specific properties, or ask me to align elements or add typography."
            )
    else:
        # Generic helpful fallback: add a styled text or shape if requested, otherwise advise
        if "circle" in lower or "rectangle" in lower or "box" in lower or "shape" in lower:
            shape = "circle" if "circle" in lower else "rect"
            color = _extract_color_from_prompt(lower) or "#6366f1"
            actions.append(
                {
                    "action": "add_shape",
                    "params": {
                        "shape": shape,
                        "left": w * 0.35,
                        "top": h * 0.35,
                        "width": 260,
                        "height": 160,
                        "radius": 110,
                        "rx": 20,
                        "ry": 20,
                        "fill": color,
                    },
                    "description": f"Add {shape} in {color}",
                }
            )
            message = f"Added a `{shape}` shape (`{color}`) to your canvas."
        else:
            message = (
                f"I analyzed your `{ctx.width}×{ctx.height}` canvas (`{ctx.object_count}` elements). "
                "Try commands like:\n"
                "- *Create a modern birthday poster*\n"
                "- *Add a heading called SUMMER SALE*\n"
                "- *Change the background to dark blue*\n"
                "- *Align all objects properly*"
            )

    validated = validate_actions(actions, ctx)
    return AIChatResponse(
        message=message,
        actions=validated,
        suggestions=suggestions,
        provider="designai-local-planner",
        requires_confirmation=any(a.requires_confirmation for a in validated),
    )


async def generate_design_response(req: AIChatRequest) -> AIChatResponse:
    """Call Groq LLM for structured canvas actions, falling back cleanly if unconfigured."""
    settings = get_settings()
    if not settings.has_groq:
        logger.info("GROQ_API_KEY not configured; using local structured design planner.")
        return _deterministic_fallback(req)

    try:
        client = AsyncGroq(api_key=settings.groq_api_key)
        messages: List[Dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]

        for msg in req.history[-8:]:
            messages.append({"role": msg.role, "content": msg.content})

        context_payload = {
            "user_instruction": req.prompt,
            "canvas_context": req.canvas_context.model_dump(),
        }
        messages.append(
            {
                "role": "user",
                "content": json.dumps(context_payload, ensure_ascii=False),
            }
        )

        completion = await client.chat.completions.create(
            model=settings.groq_model,
            messages=messages,  # type: ignore[arg-type]
            temperature=0.3,
            max_tokens=1800,
            response_format={"type": "json_object"},
        )
        raw_text = completion.choices[0].message.content or "{}"
        parsed = json.loads(raw_text)
        raw_actions = parsed.get("actions") if isinstance(parsed.get("actions"), list) else []
        validated_actions = validate_actions(raw_actions, req.canvas_context)

        return AIChatResponse(
            message=str(parsed.get("message") or "Applied design updates."),
            actions=validated_actions,
            suggestions=[str(s) for s in (parsed.get("suggestions") or [])[:3]],
            provider=f"groq:{settings.groq_model}",
            requires_confirmation=any(a.requires_confirmation for a in validated_actions),
        )
    except Exception as exc:
        logger.warning("Groq request failed (%s); falling back to local planner.", exc)
        fallback = _deterministic_fallback(req)
        fallback.message = f"{fallback.message}\n\n_(Fallback planner used: Groq API unreachable — check `GROQ_API_KEY`.)_"
        return fallback
