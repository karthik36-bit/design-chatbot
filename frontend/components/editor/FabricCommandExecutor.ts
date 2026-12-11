"use client";

import {
  Canvas,
  Circle,
  FabricImage,
  FabricObject,
  Line,
  Rect,
  Textbox,
  Triangle,
} from "fabric";
import type { DesignAction } from "@/types/ai";
import type {
  CanvasContextPayload,
  CanvasElementSummary,
  LayerItem,
  SelectedElementProps,
} from "@/types/design";

export const CUSTOM_SERIALIZE_PROPS = [
  "id",
  "name",
  "role",
  "selectable",
  "evented",
  "lockMovementX",
  "lockMovementY",
];

type FabricMetaObject = FabricObject & {
  id?: string;
  name?: string;
  role?: string;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  textAlign?: string;
};

export function ensureObjectId(obj: FabricObject): string {
  const meta = obj as FabricMetaObject;
  if (!meta.id) {
    meta.id = `el_${Math.random().toString(36).slice(2, 10)}`;
  }
  if (!meta.name) {
    const rawType = (obj.type || "object").toString();
    meta.name = rawType.charAt(0).toUpperCase() + rawType.slice(1);
  }
  return meta.id;
}

export function setCanvasBackgroundColor(canvas: Canvas, color: string) {
  canvas.set("backgroundColor", color);
}

export function serializeCanvasData(canvas: Canvas): Record<string, unknown> {
  const obj = canvas.toObject(CUSTOM_SERIALIZE_PROPS) as Record<string, unknown>;
  obj.background =
    typeof canvas.backgroundColor === "string" ? canvas.backgroundColor : "#0f172a";
  return obj;
}

export function extractElementSummary(obj: FabricObject): CanvasElementSummary {
  const meta = obj as FabricMetaObject;
  const id = ensureObjectId(obj);
  const bound = obj.getBoundingRect();
  return {
    id,
    type: String(obj.type || "object").toLowerCase(),
    name: meta.name || String(obj.type || "Element"),
    text: typeof meta.text === "string" ? meta.text : undefined,
    left: Math.round(obj.left ?? 0),
    top: Math.round(obj.top ?? 0),
    width: Math.round(bound.width || obj.getScaledWidth() || 0),
    height: Math.round(bound.height || obj.getScaledHeight() || 0),
    fill: typeof obj.fill === "string" ? obj.fill : undefined,
    stroke: typeof obj.stroke === "string" ? obj.stroke : undefined,
    fontSize: typeof meta.fontSize === "number" ? meta.fontSize : undefined,
    fontFamily: typeof meta.fontFamily === "string" ? meta.fontFamily : undefined,
    fontWeight: meta.fontWeight !== undefined ? String(meta.fontWeight) : undefined,
    opacity: typeof obj.opacity === "number" ? Number(obj.opacity.toFixed(2)) : 1,
    angle: typeof obj.angle === "number" ? Math.round(obj.angle) : 0,
    role: meta.role,
  };
}

export function extractCanvasContext(
  canvas: Canvas,
  logicalWidth: number,
  logicalHeight: number,
  backgroundColor: string
): CanvasContextPayload {
  const objects = canvas.getObjects();
  const elements = objects.map(extractElementSummary);
  const active = canvas.getActiveObjects();
  const selectedIds = active.map((o) => ensureObjectId(o));
  const primary = canvas.getActiveObject();

  return {
    width: logicalWidth,
    height: logicalHeight,
    background_color:
      typeof canvas.backgroundColor === "string"
        ? canvas.backgroundColor
        : backgroundColor,
    object_count: elements.length,
    elements,
    selected_element_ids: selectedIds,
    selected_element: primary ? extractElementSummary(primary) : null,
  };
}

export function extractLayerItems(canvas: Canvas): LayerItem[] {
  return [...canvas.getObjects()]
    .reverse()
    .map((obj) => {
      const meta = obj as FabricMetaObject;
      const id = ensureObjectId(obj);
      return {
        id,
        name: meta.name || String(obj.type || "Layer"),
        type: String(obj.type || "object").toLowerCase(),
        visible: obj.visible !== false,
        locked: Boolean(obj.lockMovementX && obj.lockMovementY),
        textPreview: typeof meta.text === "string" ? meta.text.slice(0, 28) : undefined,
        fill: typeof obj.fill === "string" ? obj.fill : undefined,
      };
    });
}

export function extractSelectedProps(obj: FabricObject | null | undefined): SelectedElementProps | null {
  if (!obj) return null;
  const meta = obj as FabricMetaObject;
  const id = ensureObjectId(obj);
  return {
    id,
    type: String(obj.type || "object").toLowerCase(),
    name: meta.name || String(obj.type || "Element"),
    left: Math.round(obj.left ?? 0),
    top: Math.round(obj.top ?? 0),
    width: Math.round(obj.getScaledWidth()),
    height: Math.round(obj.getScaledHeight()),
    angle: Math.round(obj.angle ?? 0),
    opacity: typeof obj.opacity === "number" ? Number(obj.opacity.toFixed(2)) : 1,
    fill: typeof obj.fill === "string" ? obj.fill : "#ffffff",
    stroke: typeof obj.stroke === "string" ? obj.stroke : "#000000",
    strokeWidth: typeof obj.strokeWidth === "number" ? obj.strokeWidth : 0,
    text: typeof meta.text === "string" ? meta.text : undefined,
    fontFamily: typeof meta.fontFamily === "string" ? meta.fontFamily : undefined,
    fontSize: typeof meta.fontSize === "number" ? Math.round(meta.fontSize) : undefined,
    fontWeight: meta.fontWeight !== undefined ? String(meta.fontWeight) : undefined,
    textAlign: typeof meta.textAlign === "string" ? meta.textAlign : undefined,
  };
}

export function findObjectById(canvas: Canvas, id?: string | null): FabricObject | undefined {
  if (!id) return undefined;
  return canvas.getObjects().find((obj) => (obj as FabricMetaObject).id === id);
}

export function alignObjectOnCanvas(
  obj: FabricObject,
  alignment: string,
  canvasWidth: number,
  canvasHeight: number
) {
  const scaledW = obj.getScaledWidth();
  const scaledH = obj.getScaledHeight();

  switch (alignment) {
    case "left":
      obj.set("left", 48);
      break;
    case "center-x":
      obj.set("left", Math.max(0, (canvasWidth - scaledW) / 2));
      break;
    case "right":
      obj.set("left", Math.max(0, canvasWidth - scaledW - 48));
      break;
    case "top":
      obj.set("top", 48);
      break;
    case "center-y":
      obj.set("top", Math.max(0, (canvasHeight - scaledH) / 2));
      break;
    case "bottom":
      obj.set("top", Math.max(0, canvasHeight - scaledH - 48));
      break;
    case "center":
      obj.set({
        left: Math.max(0, (canvasWidth - scaledW) / 2),
        top: Math.max(0, (canvasHeight - scaledH) / 2),
      });
      break;
  }
  obj.setCoords();
}

export async function addImageToCanvas(
  canvas: Canvas,
  url: string,
  options?: { id?: string; name?: string; left?: number; top?: number; width?: number; opacity?: number }
): Promise<FabricImage> {
  const isDataUrl = url.startsWith("data:");
  const img = await FabricImage.fromURL(
    url,
    isDataUrl ? {} : { crossOrigin: "anonymous" }
  );
  const targetWidth = options?.width || 420;
  const scale = img.width ? targetWidth / img.width : 1;
  img.set({
    left: options?.left ?? 140,
    top: options?.top ?? 140,
    scaleX: scale,
    scaleY: scale,
    opacity: options?.opacity ?? 1,
  });
  const meta = img as FabricMetaObject;
  meta.id = options?.id || `img_${Math.random().toString(36).slice(2, 10)}`;
  meta.name = options?.name || "Image Asset";
  canvas.add(img);
  canvas.setActiveObject(img);
  canvas.renderAll();
  return img;
}

export async function executeDesignActions(
  canvas: Canvas,
  actions: DesignAction[],
  logicalWidth: number,
  logicalHeight: number,
  onBackgroundChange: (color: string) => void
): Promise<number> {
  let executedCount = 0;

  for (const act of actions) {
    const p = act.params || {};

    switch (act.action) {
      case "set_background": {
        const color = String(p.color || "#0f172a");
        canvas.backgroundColor = color;
        onBackgroundChange(color);
        executedCount++;
        break;
      }

      case "add_text": {
        const textbox = new Textbox(String(p.text || "New Heading"), {
          left: Number(p.left ?? 120),
          top: Number(p.top ?? 160),
          width: Number(p.width ?? Math.round(logicalWidth * 0.7)),
          fontSize: Number(p.fontSize ?? 52),
          fontFamily: String(p.fontFamily || "Inter"),
          fontWeight: String(p.fontWeight || "bold"),
          fill: String(p.fill || "#ffffff"),
          textAlign: (String(p.textAlign || "left") as "left" | "center" | "right"),
          opacity: Number(p.opacity ?? 1),
        });
        const meta = textbox as FabricMetaObject;
        meta.id = String(p.id || `txt_${Math.random().toString(36).slice(2, 10)}`);
        meta.role = String(p.role || "text");
        meta.name =
          meta.role === "heading"
            ? "Heading"
            : meta.role === "subtitle"
            ? "Subtitle"
            : "Text";
        canvas.add(textbox);
        canvas.setActiveObject(textbox);
        executedCount++;
        break;
      }

      case "add_shape": {
        const shapeKind = String(p.shape || "rect").toLowerCase();
        const common = {
          left: Number(p.left ?? 200),
          top: Number(p.top ?? 200),
          fill: String(p.fill || "#6366f1"),
          stroke: p.stroke ? String(p.stroke) : undefined,
          strokeWidth: Number(p.strokeWidth ?? 0),
          opacity: Number(p.opacity ?? 1),
        };
        let shapeObj: FabricObject;
        if (shapeKind === "circle") {
          shapeObj = new Circle({
            ...common,
            radius: Number(p.radius ?? 90),
          });
        } else if (shapeKind === "triangle") {
          shapeObj = new Triangle({
            ...common,
            width: Number(p.width ?? 200),
            height: Number(p.height ?? 180),
          });
        } else if (shapeKind === "line") {
          shapeObj = new Line([0, 0, Number(p.width ?? 320), 0], {
            left: common.left,
            top: common.top,
            stroke: common.fill,
            strokeWidth: Math.max(3, common.strokeWidth || 4),
            opacity: common.opacity,
          });
        } else {
          shapeObj = new Rect({
            ...common,
            width: Number(p.width ?? 260),
            height: Number(p.height ?? 140),
            rx: Number(p.rx ?? 16),
            ry: Number(p.ry ?? 16),
          });
        }
        const meta = shapeObj as FabricMetaObject;
        meta.id = String(p.id || `shp_${Math.random().toString(36).slice(2, 10)}`);
        meta.name = shapeKind.charAt(0).toUpperCase() + shapeKind.slice(1);
        canvas.add(shapeObj);
        executedCount++;
        break;
      }

      case "add_image": {
        if (typeof p.url === "string" && p.url) {
          await addImageToCanvas(canvas, p.url, {
            id: typeof p.id === "string" ? p.id : undefined,
            left: typeof p.left === "number" ? p.left : 140,
            top: typeof p.top === "number" ? p.top : 140,
            width: typeof p.width === "number" ? p.width : 420,
            opacity: typeof p.opacity === "number" ? p.opacity : 1,
          });
          executedCount++;
        }
        break;
      }

      case "update_text": {
        const target = findObjectById(canvas, act.target_id) || canvas.getActiveObject();
        if (target) {
          const meta = target as FabricMetaObject;
          if (typeof p.text === "string") target.set("text" as keyof FabricObject, p.text as never);
          if (typeof p.fontSize === "number") target.set("fontSize" as keyof FabricObject, p.fontSize as never);
          if (typeof p.fontSizeDelta === "number") {
            const cur = meta.fontSize || 48;
            target.set("fontSize" as keyof FabricObject, Math.max(10, cur + p.fontSizeDelta) as never);
          }
          if (typeof p.fontFamily === "string") target.set("fontFamily" as keyof FabricObject, p.fontFamily as never);
          if (typeof p.fontWeight === "string") target.set("fontWeight" as keyof FabricObject, p.fontWeight as never);
          if (typeof p.textAlign === "string") target.set("textAlign" as keyof FabricObject, p.textAlign as never);
          target.setCoords();
          executedCount++;
        }
        break;
      }

      case "update_color": {
        const target = findObjectById(canvas, act.target_id) || canvas.getActiveObject();
        if (target) {
          if (typeof p.fill === "string") target.set("fill", p.fill);
          if (typeof p.stroke === "string") target.set("stroke", p.stroke);
          if (typeof p.opacity === "number") target.set("opacity", p.opacity);
          executedCount++;
        }
        break;
      }

      case "update_position": {
        const target = findObjectById(canvas, act.target_id) || canvas.getActiveObject();
        if (target) {
          if (typeof p.align === "string") {
            alignObjectOnCanvas(target, p.align, logicalWidth, logicalHeight);
          } else {
            if (typeof p.left === "number") target.set("left", p.left);
            if (typeof p.top === "number") target.set("top", p.top);
            if (typeof p.dx === "number") target.set("left", (target.left ?? 0) + p.dx);
            if (typeof p.dy === "number") target.set("top", (target.top ?? 0) + p.dy);
            target.setCoords();
          }
          executedCount++;
        }
        break;
      }

      case "update_size": {
        const target = findObjectById(canvas, act.target_id) || canvas.getActiveObject();
        if (target) {
          if (typeof p.scale === "number") {
            target.scale((target.scaleX ?? 1) * p.scale);
          }
          if (typeof p.width === "number" && target.width) {
            target.set("scaleX", p.width / target.width);
          }
          if (typeof p.height === "number" && target.height) {
            target.set("scaleY", p.height / target.height);
          }
          if (typeof p.fontSize === "number") {
            target.set("fontSize" as keyof FabricObject, p.fontSize as never);
          }
          target.setCoords();
          executedCount++;
        }
        break;
      }

      case "delete_element": {
        if (p.scope === "all") {
          canvas.getObjects().forEach((o) => canvas.remove(o));
          canvas.discardActiveObject();
          executedCount++;
        } else {
          const target = findObjectById(canvas, act.target_id) || canvas.getActiveObject();
          if (target) {
            canvas.remove(target);
            canvas.discardActiveObject();
            executedCount++;
          }
        }
        break;
      }

      case "duplicate_element": {
        const target = findObjectById(canvas, act.target_id) || canvas.getActiveObject();
        if (target) {
          const cloned = await target.clone(CUSTOM_SERIALIZE_PROPS);
          const meta = cloned as FabricMetaObject;
          meta.id = `dup_${Math.random().toString(36).slice(2, 10)}`;
          meta.name = `${meta.name || "Layer"} Copy`;
          cloned.set({
            left: (target.left ?? 0) + Number(p.offsetX ?? 24),
            top: (target.top ?? 0) + Number(p.offsetY ?? 24),
          });
          canvas.add(cloned);
          canvas.setActiveObject(cloned);
          executedCount++;
        }
        break;
      }

      case "align_elements": {
        const alignment = String(p.alignment || "center-x");
        const objects = canvas.getObjects();
        for (const obj of objects) {
          alignObjectOnCanvas(obj, alignment, logicalWidth, logicalHeight);
        }
        executedCount++;
        break;
      }

      case "suggest_layout": {
        // Advisory recommendation or palette preview (handled in chat bubble UI)
        executedCount++;
        break;
      }
    }
  }

  canvas.renderAll();
  return executedCount;
}
