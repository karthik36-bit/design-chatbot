"use client";

import React, { useEffect, useState } from "react";
import { Circle, Line, Rect, Textbox, Triangle } from "fabric";
import {
  ArrowDown,
  ArrowUp,
  Circle as CircleIcon,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Lock,
  Minus,
  PaintBucket,
  Shapes,
  Sparkles,
  Square,
  Trash2,
  Triangle as TriangleIcon,
  Type,
  Unlock,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  addImageToCanvas,
  ensureObjectId,
  extractLayerItems,
  extractSelectedProps,
  findObjectById,
  serializeCanvasData,
  setCanvasBackgroundColor,
} from "@/components/editor/FabricCommandExecutor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { uploadsApi } from "@/services/api";
import { useEditorStore } from "@/stores/useEditorStore";
import type { DesignTemplate } from "@/types/design";
import type { AssetItem } from "@/types/project";
import { BACKGROUND_SWATCHES, DESIGN_TEMPLATES } from "@/utils/canvasPresets";
import { cn } from "@/utils/cn";

export function LeftSidebar() {
  const {
    projectId,
    canvas,
    canvasWidth,
    canvasHeight,
    backgroundColor,
    layers,
    selectedElement,
    leftTab,
    setLeftTab,
    setRightTab,
    setCanvasSize,
    setBackgroundColor,
    setLayers,
    setSelectedElement,
    pushHistory,
    setIsRestoringHistory,
  } = useEditorStore();

  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (leftTab === "uploads") {
      uploadsApi
        .list()
        .then(setAssets)
        .catch(() => undefined);
    }
  }, [leftTab]);

  const syncAfterChange = () => {
    if (!canvas) return;
    canvas.getObjects().forEach((o) => ensureObjectId(o));
    canvas.renderAll();
    setLayers(extractLayerItems(canvas));
    setSelectedElement(extractSelectedProps(canvas.getActiveObject()));
    pushHistory(JSON.stringify(serializeCanvasData(canvas)));
  };

  const handleApplyTemplate = async (tpl: DesignTemplate) => {
    if (!canvas) return;
    setIsRestoringHistory(true);
    try {
      setCanvasSize(tpl.width, tpl.height);
      await canvas.loadFromJSON(tpl.canvasData);
      canvas.getObjects().forEach((o) => ensureObjectId(o));
      const bg =
        typeof tpl.canvasData.background === "string"
          ? tpl.canvasData.background
          : "#0f172a";
      canvas.backgroundColor = bg;
      setBackgroundColor(bg);
      canvas.renderAll();
      setLayers(extractLayerItems(canvas));
      setSelectedElement(null);
      pushHistory(JSON.stringify(serializeCanvasData(canvas)));
      toast.success(`Applied "${tpl.title}" template`);
    } finally {
      setIsRestoringHistory(false);
    }
  };

  const handleAddText = (preset: "heading" | "subtitle" | "body" | "cta") => {
    if (!canvas) return;
    const config = {
      heading: {
        text: "Bold Headline",
        fontSize: 72,
        fontFamily: "Montserrat",
        fontWeight: "bold",
        fill: "#ffffff",
        top: Math.round(canvasHeight * 0.22),
      },
      subtitle: {
        text: "Add a crisp supporting subheadline",
        fontSize: 34,
        fontFamily: "Inter",
        fontWeight: "normal",
        fill: "#cbd5e1",
        top: Math.round(canvasHeight * 0.36),
      },
      body: {
        text: "Craft clean layouts faster with DesignAI Studio.",
        fontSize: 24,
        fontFamily: "Inter",
        fontWeight: "normal",
        fill: "#94a3b8",
        top: Math.round(canvasHeight * 0.48),
      },
      cta: {
        text: "GET STARTED",
        fontSize: 28,
        fontFamily: "Montserrat",
        fontWeight: "bold",
        fill: "#a5b4fc",
        top: Math.round(canvasHeight * 0.62),
      },
    }[preset];

    const tb = new Textbox(config.text, {
      left: Math.round(canvasWidth * 0.15),
      top: config.top,
      width: Math.round(canvasWidth * 0.7),
      fontSize: config.fontSize,
      fontFamily: config.fontFamily,
      fontWeight: config.fontWeight,
      fill: config.fill,
      textAlign: "center",
    });
    const meta = tb as unknown as { id?: string; name?: string; role?: string };
    meta.id = `txt_${Math.random().toString(36).slice(2, 10)}`;
    meta.name = preset.charAt(0).toUpperCase() + preset.slice(1);
    meta.role = preset;
    canvas.add(tb);
    canvas.setActiveObject(tb);
    syncAfterChange();
  };

  const handleAddShape = (kind: "rect" | "card" | "circle" | "triangle" | "line") => {
    if (!canvas) return;
    const cx = Math.round(canvasWidth * 0.35);
    const cy = Math.round(canvasHeight * 0.35);
    let obj;
    if (kind === "circle") {
      obj = new Circle({ left: cx, top: cy, radius: 100, fill: "#7c3aed" });
    } else if (kind === "triangle") {
      obj = new Triangle({ left: cx, top: cy, width: 220, height: 190, fill: "#38bdf8" });
    } else if (kind === "line") {
      obj = new Line([0, 0, 360, 0], {
        left: cx,
        top: cy,
        stroke: "#a5b4fc",
        strokeWidth: 5,
      });
    } else if (kind === "card") {
      obj = new Rect({
        left: cx - 60,
        top: cy - 30,
        width: 380,
        height: 240,
        rx: 24,
        ry: 24,
        fill: "#1e293b",
        stroke: "#6366f1",
        strokeWidth: 2,
      });
    } else {
      obj = new Rect({
        left: cx,
        top: cy,
        width: 260,
        height: 160,
        rx: 12,
        ry: 12,
        fill: "#6366f1",
      });
    }

    const meta = obj as unknown as { id?: string; name?: string };
    meta.id = `shp_${Math.random().toString(36).slice(2, 10)}`;
    meta.name = kind.charAt(0).toUpperCase() + kind.slice(1);
    canvas.add(obj);
    canvas.setActiveObject(obj);
    syncAfterChange();
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File exceeds 10 MB limit.");
      return;
    }
    setUploading(true);
    try {
      const asset = await uploadsApi.upload(file, projectId || undefined);
      setAssets((prev) => [asset, ...prev]);
      if (canvas) {
        await addImageToCanvas(canvas, asset.asset_url, {
          name: asset.filename || file.name,
          width: Math.min(480, Math.round(canvasWidth * 0.5)),
        });
        syncAfterChange();
      }
      toast.success("Uploaded and added image to canvas");
    } catch (err) {
      toast.error(`Upload failed: ${err instanceof Error ? err.message : "Invalid file"}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSetBackground = (color: string) => {
    if (!canvas) return;
    setCanvasBackgroundColor(canvas, color);
    setBackgroundColor(color);
    syncAfterChange();
  };

  const handleSelectLayer = (id: string) => {
    if (!canvas) return;
    const obj = findObjectById(canvas, id);
    if (obj) {
      canvas.setActiveObject(obj);
      canvas.renderAll();
      setSelectedElement(extractSelectedProps(obj));
    }
  };

  const handleToggleVisible = (id: string) => {
    if (!canvas) return;
    const obj = findObjectById(canvas, id);
    if (!obj) return;
    obj.visible = obj.visible === false;
    syncAfterChange();
  };

  const handleToggleLock = (id: string) => {
    if (!canvas) return;
    const obj = findObjectById(canvas, id);
    if (!obj) return;
    const nextLocked = !(obj.lockMovementX && obj.lockMovementY);
    obj.set({
      lockMovementX: nextLocked,
      lockMovementY: nextLocked,
      lockScalingX: nextLocked,
      lockScalingY: nextLocked,
      lockRotation: nextLocked,
    });
    syncAfterChange();
  };

  const handleMoveLayer = (id: string, dir: "up" | "down") => {
    if (!canvas) return;
    const obj = findObjectById(canvas, id);
    if (!obj) return;
    if (dir === "up") canvas.bringObjectForward(obj);
    else canvas.sendObjectBackwards(obj);
    syncAfterChange();
  };

  const handleDeleteLayer = (id: string) => {
    if (!canvas) return;
    const obj = findObjectById(canvas, id);
    if (!obj) return;
    canvas.remove(obj);
    canvas.discardActiveObject();
    syncAfterChange();
  };

  const navItems: Array<{
    id: typeof leftTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "templates", label: "Templates", icon: LayoutTemplate },
    { id: "elements", label: "Elements", icon: Shapes },
    { id: "text", label: "Text", icon: Type },
    { id: "uploads", label: "Uploads", icon: Upload },
    { id: "backgrounds", label: "Backdrop", icon: PaintBucket },
    { id: "layers", label: "Layers", icon: Layers },
  ];

  return (
    <aside className="flex h-full bg-[#0b1120]">
      {/* Narrow Icon Rail */}
      <div className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-slate-800/90 bg-[#080d19] py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = leftTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setLeftTab(item.id)}
              className={cn(
                "flex w-13 flex-col items-center gap-1 rounded-lg py-2 text-[10px] font-medium transition cursor-pointer",
                active
                  ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/40"
                  : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Drawer Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {leftTab === "templates" && (
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Templates
              </h3>
              <p className="text-[11px] text-slate-500">
                Click a layout to load it onto the canvas.
              </p>
            </div>
            <div className="grid gap-2.5">
              {DESIGN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => handleApplyTemplate(tpl)}
                  className="group rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left transition hover:border-indigo-500/60 hover:bg-slate-900 cursor-pointer"
                >
                  <div
                    className="mb-2 flex h-20 items-center justify-center rounded-lg border border-slate-700/60 p-2"
                    style={{
                      backgroundColor:
                        typeof tpl.canvasData.background === "string"
                          ? tpl.canvasData.background
                          : "#0f172a",
                    }}
                  >
                    <span className="text-xs font-bold tracking-wide text-white/90 group-hover:scale-105 transition">
                      {tpl.title}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-200">
                      {tpl.title}
                    </span>
                    <Badge variant="accent">{tpl.category}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {tpl.width}×{tpl.height} • {tpl.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {leftTab === "elements" && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Shapes & Elements
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                className="h-20 flex-col gap-1.5"
                onClick={() => handleAddShape("rect")}
              >
                <Square className="h-6 w-6 text-indigo-400" />
                <span className="text-xs">Rectangle</span>
              </Button>
              <Button
                variant="secondary"
                className="h-20 flex-col gap-1.5"
                onClick={() => handleAddShape("circle")}
              >
                <CircleIcon className="h-6 w-6 text-violet-400" />
                <span className="text-xs">Circle</span>
              </Button>
              <Button
                variant="secondary"
                className="h-20 flex-col gap-1.5"
                onClick={() => handleAddShape("triangle")}
              >
                <TriangleIcon className="h-6 w-6 text-sky-400" />
                <span className="text-xs">Triangle</span>
              </Button>
              <Button
                variant="secondary"
                className="h-20 flex-col gap-1.5"
                onClick={() => handleAddShape("line")}
              >
                <Minus className="h-6 w-6 text-slate-300" />
                <span className="text-xs">Divider Line</span>
              </Button>
              <Button
                variant="secondary"
                className="col-span-2 h-14 justify-start px-4"
                onClick={() => handleAddShape("card")}
              >
                <Square className="h-5 w-5 text-indigo-400" />
                <span className="text-xs">Rounded Glass Card</span>
              </Button>
            </div>
          </div>
        )}

        {leftTab === "text" && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Typography Presets
            </h3>
            <button
              onClick={() => handleAddText("heading")}
              className="w-full rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left hover:border-indigo-500/60 cursor-pointer"
            >
              <div className="text-lg font-extrabold text-white">Add a Heading</div>
              <div className="text-[11px] text-slate-500">Montserrat Bold • 72px</div>
            </button>
            <button
              onClick={() => handleAddText("subtitle")}
              className="w-full rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left hover:border-indigo-500/60 cursor-pointer"
            >
              <div className="text-sm font-semibold text-slate-200">
                Add a Subheading
              </div>
              <div className="text-[11px] text-slate-500">Inter • 34px</div>
            </button>
            <button
              onClick={() => handleAddText("body")}
              className="w-full rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left hover:border-indigo-500/60 cursor-pointer"
            >
              <div className="text-xs text-slate-300">Add Body Copy</div>
              <div className="text-[11px] text-slate-500">Inter Regular • 24px</div>
            </button>
            <button
              onClick={() => handleAddText("cta")}
              className="w-full rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-left hover:border-indigo-400 cursor-pointer"
            >
              <div className="text-xs font-bold tracking-wider text-indigo-300">
                CALL TO ACTION
              </div>
              <div className="text-[11px] text-slate-400">Button / Badge Label</div>
            </button>
          </div>
        )}

        {leftTab === "uploads" && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Upload Media
            </h3>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/60 p-5 text-center transition hover:border-indigo-500">
              <ImagePlus className="h-6 w-6 text-indigo-400" />
              <div className="text-xs font-medium text-slate-200">
                {uploading ? "Uploading..." : "Click to upload image"}
              </div>
              <div className="text-[10px] text-slate-500">
                PNG, JPG, WEBP, SVG (max 10MB)
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                disabled={uploading}
                onChange={(e) => handleFileUpload(e.target.files)}
              />
            </label>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-400">
                Your Uploaded Assets ({assets.length})
              </div>
              <div className="grid grid-cols-2 gap-2">
                {assets.map((asset) => (
                  <button
                    key={asset.id}
                    onClick={async () => {
                      if (!canvas) return;
                      await addImageToCanvas(canvas, asset.asset_url, {
                        name: asset.filename || "Asset",
                      });
                      syncAfterChange();
                    }}
                    className="group overflow-hidden rounded-lg border border-slate-800 bg-slate-900 p-1 hover:border-indigo-500 cursor-pointer"
                    title="Click to insert onto canvas"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.asset_url}
                      alt={asset.filename || "Uploaded asset"}
                      className="h-20 w-full rounded object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {leftTab === "backgrounds" && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Canvas Background
              </h3>
              <p className="text-[11px] text-slate-500">
                Pick a solid color or generate a custom backdrop.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2">
              <input
                type="color"
                value={backgroundColor}
                onChange={(e) => handleSetBackground(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
              />
              <span className="font-mono text-xs text-slate-300">
                {backgroundColor}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {BACKGROUND_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  onClick={() => handleSetBackground(swatch)}
                  className={cn(
                    "h-10 rounded-lg border transition cursor-pointer",
                    backgroundColor.toLowerCase() === swatch.toLowerCase()
                      ? "border-indigo-400 ring-2 ring-indigo-500/40"
                      : "border-slate-700 hover:scale-105"
                  )}
                  style={{ backgroundColor: swatch }}
                  title={swatch}
                />
              ))}
            </div>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setRightTab("images")}
            >
              <Sparkles className="h-4 w-4 text-violet-400" />
              <span>Generate AI Background</span>
            </Button>
          </div>
        )}

        {leftTab === "layers" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Layers ({layers.length})
              </h3>
            </div>
            {layers.length === 0 ? (
              <p className="rounded-lg border border-slate-800/80 bg-slate-900/50 p-3 text-xs text-slate-500">
                No layers yet. Add text, shapes, or ask DesignAI Copilot to build a layout.
              </p>
            ) : (
              <div className="space-y-1.5">
                {layers.map((layer) => {
                  const isSel = selectedElement?.id === layer.id;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => handleSelectLayer(layer.id)}
                      className={cn(
                        "flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition cursor-pointer",
                        isSel
                          ? "border-indigo-500/70 bg-indigo-500/15 text-white"
                          : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">
                          {layer.textPreview || layer.name}
                        </div>
                        <div className="text-[10px] text-slate-500">{layer.type}</div>
                      </div>
                      <div
                        className="flex items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleMoveLayer(layer.id, "up")}
                          className="rounded p-1 hover:bg-slate-800"
                          title="Bring Forward"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleMoveLayer(layer.id, "down")}
                          className="rounded p-1 hover:bg-slate-800"
                          title="Send Backward"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleToggleVisible(layer.id)}
                          className="rounded p-1 hover:bg-slate-800"
                          title="Toggle Visibility"
                        >
                          {layer.visible ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3 text-slate-500" />
                          )}
                        </button>
                        <button
                          onClick={() => handleToggleLock(layer.id)}
                          className="rounded p-1 hover:bg-slate-800"
                          title="Lock / Unlock"
                        >
                          {layer.locked ? (
                            <Lock className="h-3 w-3 text-amber-400" />
                          ) : (
                            <Unlock className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteLayer(layer.id)}
                          className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                          title="Delete Layer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
