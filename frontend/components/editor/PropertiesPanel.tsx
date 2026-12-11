"use client";

import React from "react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Copy,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  CUSTOM_SERIALIZE_PROPS,
  alignObjectOnCanvas,
  extractLayerItems,
  extractSelectedProps,
  serializeCanvasData,
  setCanvasBackgroundColor,
} from "@/components/editor/FabricCommandExecutor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEditorStore } from "@/stores/useEditorStore";
import { CANVAS_PRESETS, COLOR_SWATCHES, FONT_FAMILIES } from "@/utils/canvasPresets";

export function PropertiesPanel() {
  const {
    canvas,
    canvasWidth,
    canvasHeight,
    backgroundColor,
    selectedElement,
    setCanvasSize,
    setBackgroundColor,
    setLayers,
    setSelectedElement,
    pushHistory,
  } = useEditorStore();

  const commitCanvasChange = () => {
    if (!canvas) return;
    canvas.renderAll();
    setLayers(extractLayerItems(canvas));
    setSelectedElement(extractSelectedProps(canvas.getActiveObject()));
    pushHistory(JSON.stringify(serializeCanvasData(canvas)));
  };

  const updateActiveProp = (key: string, value: unknown) => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    active.set(key as never, value as never);
    active.setCoords();
    commitCanvasChange();
  };

  const handleAlign = (alignment: string) => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    alignObjectOnCanvas(active, alignment, canvasWidth, canvasHeight);
    commitCanvasChange();
  };

  const handleDuplicate = async () => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    const cloned = await active.clone(CUSTOM_SERIALIZE_PROPS);
    const meta = cloned as unknown as { id?: string; name?: string };
    meta.id = `dup_${Math.random().toString(36).slice(2, 10)}`;
    meta.name = `${meta.name || "Layer"} Copy`;
    cloned.set({
      left: (active.left ?? 0) + 24,
      top: (active.top ?? 0) + 24,
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    commitCanvasChange();
    toast.success("Element duplicated");
  };

  const handleDelete = () => {
    if (!canvas) return;
    const active = canvas.getActiveObjects();
    if (active.length === 0) return;
    active.forEach((o) => canvas.remove(o));
    canvas.discardActiveObject();
    commitCanvasChange();
  };

  if (!selectedElement) {
    return (
      <div className="space-y-4 p-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Canvas Settings
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Select an object on the canvas to inspect its properties.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-[11px] font-medium text-slate-400">
            Canvas Size Preset
          </label>
          <div className="grid gap-1.5">
            {CANVAS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setCanvasSize(preset.width, preset.height)}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-left text-xs text-slate-200 hover:border-indigo-500/60 cursor-pointer"
              >
                <span>{preset.label}</span>
                <span className="font-mono text-[11px] text-slate-400">
                  {preset.width}×{preset.height}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Width (px)</label>
            <Input
              type="number"
              min={100}
              max={4096}
              value={canvasWidth}
              onChange={(e) =>
                setCanvasSize(Math.max(100, Number(e.target.value) || 1080), canvasHeight)
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Height (px)</label>
            <Input
              type="number"
              min={100}
              max={4096}
              value={canvasHeight}
              onChange={(e) =>
                setCanvasSize(canvasWidth, Math.max(100, Number(e.target.value) || 1080))
              }
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">
            Background Color
          </label>
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2">
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => {
                if (!canvas) return;
                setCanvasBackgroundColor(canvas, e.target.value);
                setBackgroundColor(e.target.value);
                commitCanvasChange();
              }}
              className="h-7 w-9 cursor-pointer rounded bg-transparent"
            />
            <span className="font-mono text-xs text-slate-300">
              {backgroundColor}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const isText =
    selectedElement.type === "textbox" ||
    selectedElement.type === "i-text" ||
    selectedElement.type === "text";

  return (
    <div className="space-y-4 overflow-y-auto p-3">
      {/* Header & Quick Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            {selectedElement.name}
          </h3>
          <span className="font-mono text-[10px] text-slate-500">
            {selectedElement.id}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDuplicate}
            title="Duplicate (Ctrl+D)"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            className="text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
            title="Delete (Del)"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Alignment */}
      <div>
        <label className="mb-1.5 block text-[11px] font-medium text-slate-400">
          Align to Canvas
        </label>
        <div className="grid grid-cols-6 gap-1">
          <Button variant="secondary" size="icon" onClick={() => handleAlign("left")} title="Align Left">
            <AlignStartVertical className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => handleAlign("center-x")} title="Center Horizontal">
            <AlignCenterVertical className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => handleAlign("right")} title="Align Right">
            <AlignEndVertical className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => handleAlign("top")} title="Align Top">
            <AlignStartHorizontal className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => handleAlign("center-y")} title="Center Vertical">
            <AlignCenterHorizontal className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="icon" onClick={() => handleAlign("bottom")} title="Align Bottom">
            <AlignEndHorizontal className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Position & Rotation */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="mb-1 block text-[10px] text-slate-400">X</label>
          <Input
            type="number"
            value={selectedElement.left}
            onChange={(e) => updateActiveProp("left", Number(e.target.value) || 0)}
            className="h-8 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] text-slate-400">Y</label>
          <Input
            type="number"
            value={selectedElement.top}
            onChange={(e) => updateActiveProp("top", Number(e.target.value) || 0)}
            className="h-8 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] text-slate-400">Angle°</label>
          <Input
            type="number"
            value={selectedElement.angle}
            onChange={(e) => updateActiveProp("angle", Number(e.target.value) || 0)}
            className="h-8 text-xs"
          />
        </div>
      </div>

      {/* Opacity */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Opacity</span>
          <span className="font-mono text-slate-300">
            {Math.round(selectedElement.opacity * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={5}
          max={100}
          value={Math.round(selectedElement.opacity * 100)}
          onChange={(e) => updateActiveProp("opacity", Number(e.target.value) / 100)}
          className="w-full accent-indigo-500"
        />
      </div>

      {/* Color & Swatches */}
      <div className="space-y-2">
        <label className="block text-[11px] font-medium text-slate-400">
          Fill Color
        </label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={selectedElement.fill || "#ffffff"}
            onChange={(e) => updateActiveProp("fill", e.target.value)}
            className="h-8 w-10 cursor-pointer rounded bg-transparent"
          />
          <Input
            value={selectedElement.fill || "#ffffff"}
            onChange={(e) => updateActiveProp("fill", e.target.value)}
            className="h-8 font-mono text-xs"
          />
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {COLOR_SWATCHES.map((col) => (
            <button
              key={col}
              onClick={() => updateActiveProp("fill", col)}
              className="h-6 rounded border border-slate-700 hover:scale-110 transition cursor-pointer"
              style={{ backgroundColor: col }}
              title={col}
            />
          ))}
        </div>
      </div>

      {/* Typography Settings */}
      {isText && (
        <div className="space-y-3 border-t border-slate-800 pt-3">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Typography
          </h4>
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Text Content</label>
            <textarea
              rows={2}
              value={selectedElement.text || ""}
              onChange={(e) => updateActiveProp("text", e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Font Family</label>
              <select
                value={selectedElement.fontFamily || "Inter"}
                onChange={(e) => updateActiveProp("fontFamily", e.target.value)}
                className="h-8 w-full rounded-lg border border-slate-700/80 bg-slate-900 px-2 text-xs text-slate-100"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Font Size</label>
              <Input
                type="number"
                min={10}
                max={260}
                value={selectedElement.fontSize || 48}
                onChange={(e) =>
                  updateActiveProp("fontSize", Math.max(10, Number(e.target.value) || 24))
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={selectedElement.fontWeight === "bold" ? "default" : "secondary"}
              size="sm"
              onClick={() =>
                updateActiveProp(
                  "fontWeight",
                  selectedElement.fontWeight === "bold" ? "normal" : "bold"
                )
              }
            >
              Bold
            </Button>
            <select
              value={selectedElement.textAlign || "left"}
              onChange={(e) => updateActiveProp("textAlign", e.target.value)}
              className="h-8 rounded-lg border border-slate-700/80 bg-slate-900 px-2 text-xs text-slate-100"
            >
              <option value="left">Align Left</option>
              <option value="center">Align Center</option>
              <option value="right">Align Right</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
