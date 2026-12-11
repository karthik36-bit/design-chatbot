"""Separate Image Generation service (isolated from Groq text chat)."""

import base64
import hashlib
import io
from typing import Tuple

import httpx
from PIL import Image, ImageDraw

from config import get_settings
from schemas.image import ImageGenerationRequest, ImageGenerationResponse
from utils.logger import logger

ASPECT_DIMENSIONS: dict[str, Tuple[int, int]] = {
    "1:1": (768, 768),
    "16:9": (960, 540),
    "9:16": (540, 960),
    "4:5": (720, 900),
}


def _generate_procedural_artwork(prompt: str, style: str, width: int, height: int) -> str:
    """Create a rich, high-res procedural gradient & geometric PNG data URI when no external API key is configured."""
    digest = hashlib.sha256(f"{prompt}:{style}".encode("utf-8")).digest()
    c1 = (15 + digest[0] % 40, 20 + digest[1] % 45, 55 + digest[2] % 70)
    c2 = (75 + digest[3] % 90, 40 + digest[4] % 75, 140 + digest[5] % 100)
    accent = (120 + digest[6] % 120, 90 + digest[7] % 130, 210 + digest[8] % 45)

    img = Image.new("RGB", (width, height), c1)
    draw = ImageDraw.Draw(img, "RGBA")

    # Smooth vertical/diagonal gradient bands
    for y in range(height):
        t = y / max(1, height - 1)
        r = int(c1[0] * (1 - t) + c2[0] * t)
        g = int(c1[1] * (1 - t) + c2[1] * t)
        b = int(c1[2] * (1 - t) + c2[2] * t)
        draw.line([(0, y), (width, y)], fill=(r, g, b))

    # Layered translucent geometric composition
    for idx in range(5):
        cx = int(((digest[(idx * 3) % len(digest)]) / 255.0) * width)
        cy = int(((digest[(idx * 3 + 1) % len(digest)]) / 255.0) * height)
        rad = int(min(width, height) * (0.15 + (digest[(idx * 3 + 2) % len(digest)] / 255.0) * 0.28))
        alpha = 45 + (idx * 12)
        fill_col = (
            min(255, accent[0] + idx * 10),
            min(255, accent[1] + idx * 8),
            min(255, accent[2]),
            alpha,
        )
        draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=fill_col)

    # Subtle grid lines for modern graphic texture
    step = max(48, width // 12)
    for x in range(0, width, step):
        draw.line([(x, 0), (x, height)], fill=(255, 255, 255, 16), width=1)
    for y in range(0, height, step):
        draw.line([(0, y), (width, y)], fill=(255, 255, 255, 16), width=1)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


async def generate_design_image(req: ImageGenerationRequest) -> ImageGenerationResponse:
    """Generate an image via Hugging Face Inference API or local procedural studio generator."""
    settings = get_settings()
    width, height = ASPECT_DIMENSIONS.get(req.aspect_ratio, (768, 768))
    styled_prompt = f"{req.prompt}, {req.style} style, clean graphic design asset, high resolution"

    if settings.has_image_gen_key:
        try:
            url = f"https://api-inference.huggingface.co/models/{settings.image_gen_model}"
            headers = {"Authorization": f"Bearer {settings.image_gen_api_key}"}
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    url,
                    headers=headers,
                    json={"inputs": styled_prompt},
                )
                if resp.status_code == 200 and resp.headers.get("content-type", "").startswith("image/"):
                    mime = resp.headers.get("content-type", "image/png").split(";")[0]
                    b64 = base64.b64encode(resp.content).decode("ascii")
                    return ImageGenerationResponse(
                        image_url=f"data:{mime};base64,{b64}",
                        prompt=req.prompt,
                        provider=f"huggingface:{settings.image_gen_model}",
                        width=width,
                        height=height,
                        kind=req.kind,
                    )
                logger.warning("Image API returned %s: %s", resp.status_code, resp.text[:200])
        except Exception as exc:
            logger.warning("External image generation failed (%s); falling back to procedural studio.", exc)

    data_url = _generate_procedural_artwork(req.prompt, req.style, width, height)
    return ImageGenerationResponse(
        image_url=data_url,
        prompt=req.prompt,
        provider="studio-procedural-fallback",
        width=width,
        height=height,
        kind=req.kind,
    )
