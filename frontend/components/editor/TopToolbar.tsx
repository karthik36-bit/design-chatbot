"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Download,
  FileImage,
  FileText,
  Loader2,
  Redo2,
  Save,
  Share2,
  Sparkles,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import {
  extractLayerItems,
  extractSelectedProps,
  serializeCanvasData,
} from "@/components/editor/FabricCommandExecutor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEditorStore } from "@/stores/useEditorStore";
import { exportFabricCanvas, type ExportFormat } from "@/utils/exportDesign";

interface TopToolbarProps {
  onSave: () => Promise<void>;
}

export function TopToolbar({ onSave }: TopToolbarProps) {
  const {
    projectId,
    projectName,
    setProjectName,
    canvas,
    canvasWidth,
    canvasHeight,
    zoom,
    setZoom,
    history,
    historyIndex,
    stepUndo,
    stepRedo,
    setIsRestoringHistory,
    setLayers,
    setSelectedElement,
    setBackgroundColor,
    isSaving,
    lastSavedAt,
  } = useEditorStore();

  const [exportOpen, setExportOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex >= 0 && historyIndex < history.length - 1;

  const handleUndo = async () => {
    if (!canvas) return;
    const prevJson = stepUndo();
    if (!prevJson) return;
    setIsRestoringHistory(true);
    try {
      const parsed = JSON.parse(prevJson) as Record<string, unknown>;
      await canvas.loadFromJSON(parsed);
      if (typeof parsed.background === "string") {
        canvas.backgroundColor = parsed.background;
        setBackgroundColor(parsed.background);
      }
      canvas.renderAll();
      setLayers(extractLayerItems(canvas));
      setSelectedElement(extractSelectedProps(canvas.getActiveObject()));
    } finally {
      setIsRestoringHistory(false);
    }
  };

  const handleRedo = async () => {
    if (!canvas) return;
    const nextJson = stepRedo();
    if (!nextJson) return;
    setIsRestoringHistory(true);
    try {
      const parsed = JSON.parse(nextJson) as Record<string, unknown>;
      await canvas.loadFromJSON(parsed);
      if (typeof parsed.background === "string") {
        canvas.backgroundColor = parsed.background;
        setBackgroundColor(parsed.background);
      }
      canvas.renderAll();
      setLayers(extractLayerItems(canvas));
      setSelectedElement(extractSelectedProps(canvas.getActiveObject()));
    } finally {
      setIsRestoringHistory(false);
    }
  };

  const handleExport = (format: ExportFormat) => {
    if (!canvas) {
      toast.error("Canvas not initialized yet.");
      return;
    }
    try {
      exportFabricCanvas(canvas, projectName, format, canvasWidth, canvasHeight);
      toast.success(`Exported ${projectName}.${format}`);
      setExportOpen(false);
    } catch (err) {
      toast.error(`Export failed: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  };

  const handleShare = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/editor?projectId=${projectId || ""}`
        : "";
    if (shareUrl && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => undefined);
      setCopied(true);
      toast.success("Project share link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFitZoom = () => {
    const target = Math.min(0.75, Math.max(0.25, 620 / Math.max(canvasWidth, canvasHeight)));
    setZoom(Number(target.toFixed(2)));
  };

  // Expose quick JSON debug snapshot via save
  const handleManualSave = async () => {
    if (canvas) {
      serializeCanvasData(canvas);
    }
    await onSave();
  };

  return (
    <header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-800/90 bg-[#0b1120] px-3">
      {/* Left: Brand & Project Name */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/"
          className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Projects</span>
        </Link>

        <div className="flex items-center gap-2 pl-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
            <Sparkles className="h-4 w-4" />
          </div>
          <Input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project Name"
            className="h-8 w-44 border-transparent bg-transparent px-2 text-sm font-semibold text-white hover:border-slate-700 focus:border-indigo-500 focus:bg-slate-900 sm:w-56"
          />
        </div>
      </div>

      {/* Center: Undo / Redo / Zoom */}
      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="h-4 w-4" />
        </Button>

        <div className="mx-1.5 h-5 w-px bg-slate-800" />

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setZoom(zoom - 0.1)}
          title="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <button
          onClick={handleFitZoom}
          className="min-w-14 rounded-md border border-slate-800 bg-slate-900/70 px-2 py-1 text-center text-xs font-medium text-slate-200 hover:border-indigo-500/40"
          title="Click to fit canvas"
        >
          {Math.round(zoom * 100)}%
        </button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setZoom(zoom + 0.1)}
          title="Zoom In"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </div>

      {/* Right: Save, Export, Share */}
      <div className="relative flex items-center gap-2">
        {lastSavedAt && (
          <span className="hidden text-[11px] text-slate-500 lg:inline">
            Saved {lastSavedAt}
          </span>
        )}

        <Button
          variant="secondary"
          size="sm"
          onClick={handleManualSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{isSaving ? "Saving..." : "Save"}</span>
        </Button>

        <Button variant="outline" size="sm" onClick={handleShare}>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Share2 className="h-3.5 w-3.5" />
          )}
          <span className="hidden md:inline">Share</span>
        </Button>

        <div className="relative">
          <Button
            size="sm"
            onClick={() => setExportOpen((prev) => !prev)}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </Button>

          {exportOpen && (
            <div className="absolute right-0 top-10 z-50 w-48 rounded-xl border border-slate-700/80 bg-[#0d1424] p-1.5 shadow-xl">
              <button
                onClick={() => handleExport("png")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-indigo-600/20 hover:text-white"
              >
                <FileImage className="h-4 w-4 text-indigo-400" />
                <div>
                  <div className="font-medium">Export PNG</div>
                  <div className="text-[10px] text-slate-400">2x crisp raster image</div>
                </div>
              </button>
              <button
                onClick={() => handleExport("jpg")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-indigo-600/20 hover:text-white"
              >
                <FileImage className="h-4 w-4 text-sky-400" />
                <div>
                  <div className="font-medium">Export JPG</div>
                  <div className="text-[10px] text-slate-400">Lightweight web photo</div>
                </div>
              </button>
              <button
                onClick={() => handleExport("pdf")}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-indigo-600/20 hover:text-white"
              >
                <FileText className="h-4 w-4 text-violet-400" />
                <div>
                  <div className="font-medium">Export PDF</div>
                  <div className="text-[10px] text-slate-400">Print-ready document</div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
