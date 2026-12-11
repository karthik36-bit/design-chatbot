"use client";

import React, { useEffect, useRef } from "react";
import { Canvas } from "fabric";
import { toast } from "sonner";
import {
  CUSTOM_SERIALIZE_PROPS,
  ensureObjectId,
  extractLayerItems,
  extractSelectedProps,
  serializeCanvasData,
} from "@/components/editor/FabricCommandExecutor";
import { useEditorStore } from "@/stores/useEditorStore";

interface DesignCanvasProps {
  initialCanvasData?: Record<string, unknown>;
  onSaveShortcut?: () => void;
}

export function DesignCanvas({
  initialCanvasData,
  onSaveShortcut,
}: DesignCanvasProps) {
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const loadedKeyRef = useRef<string>("");

  const {
    canvasWidth,
    canvasHeight,
    backgroundColor,
    zoom,
    setCanvas,
    setLayers,
    setSelectedElement,
    setBackgroundColor,
    pushHistory,
    resetHistory,
    setIsRestoringHistory,
    stepUndo,
    stepRedo,
  } = useEditorStore();

  const syncStateFromCanvas = React.useCallback(
    (c: Canvas, recordHistory = true) => {
      c.getObjects().forEach((o) => ensureObjectId(o));
      setLayers(extractLayerItems(c));
      setSelectedElement(extractSelectedProps(c.getActiveObject()));
      if (typeof c.backgroundColor === "string") {
        setBackgroundColor(c.backgroundColor);
      }
      if (recordHistory) {
        pushHistory(JSON.stringify(serializeCanvasData(c)));
      }
    },
    [pushHistory, setBackgroundColor, setLayers, setSelectedElement]
  );

  // Initialize Fabric Canvas once on mount
  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;

    const c = new Canvas(el, {
      width: canvasWidth * zoom,
      height: canvasHeight * zoom,
      backgroundColor,
      preserveObjectStacking: true,
      selection: true,
    });
    c.setZoom(zoom);
    fabricRef.current = c;
    setCanvas(c);

    const handleSelection = () => {
      setSelectedElement(extractSelectedProps(c.getActiveObject()));
    };

    const handleModified = () => {
      syncStateFromCanvas(c, true);
    };

    c.on("selection:created", handleSelection);
    c.on("selection:updated", handleSelection);
    c.on("selection:cleared", () => setSelectedElement(null));
    c.on("object:modified", handleModified);
    c.on("object:added", () => {
      setLayers(extractLayerItems(c));
      setSelectedElement(extractSelectedProps(c.getActiveObject()));
    });
    c.on("object:removed", () => {
      setLayers(extractLayerItems(c));
      setSelectedElement(extractSelectedProps(c.getActiveObject()));
    });
    c.on("text:changed", () => {
      setLayers(extractLayerItems(c));
      setSelectedElement(extractSelectedProps(c.getActiveObject()));
    });

    return () => {
      setCanvas(null);
      fabricRef.current = null;
      void c.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load initial project JSON into canvas
  useEffect(() => {
    const c = fabricRef.current;
    if (!c || !initialCanvasData) return;
    const key = JSON.stringify(initialCanvasData);
    if (loadedKeyRef.current === key) return;
    loadedKeyRef.current = key;

    const applyLoad = async () => {
      setIsRestoringHistory(true);
      try {
        await c.loadFromJSON(initialCanvasData);
        c.getObjects().forEach((o) => ensureObjectId(o));
        const bg =
          typeof initialCanvasData.background === "string"
            ? initialCanvasData.background
            : "#0f172a";
        c.backgroundColor = bg;
        setBackgroundColor(bg);
        c.renderAll();
        setLayers(extractLayerItems(c));
        setSelectedElement(null);
        resetHistory(JSON.stringify(serializeCanvasData(c)));
      } finally {
        setIsRestoringHistory(false);
      }
    };
    void applyLoad();
  }, [
    initialCanvasData,
    resetHistory,
    setBackgroundColor,
    setIsRestoringHistory,
    setLayers,
    setSelectedElement,
  ]);

  // Apply zoom and logical canvas dimensions smoothly
  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    c.setDimensions({
      width: Math.max(120, Math.round(canvasWidth * zoom)),
      height: Math.max(120, Math.round(canvasHeight * zoom)),
    });
    c.setZoom(zoom);
    c.renderAll();
  }, [canvasWidth, canvasHeight, zoom]);

  // Keyboard shortcuts inside editor
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      const c = fabricRef.current;
      if (!c) return;

      // Save shortcut
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        onSaveShortcut?.();
        return;
      }

      if (isInput) return;

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        const prev = stepUndo();
        if (prev) {
          setIsRestoringHistory(true);
          try {
            await c.loadFromJSON(JSON.parse(prev));
            c.renderAll();
            syncStateFromCanvas(c, false);
          } finally {
            setIsRestoringHistory(false);
          }
        }
        return;
      }

      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        const next = stepRedo();
        if (next) {
          setIsRestoringHistory(true);
          try {
            await c.loadFromJSON(JSON.parse(next));
            c.renderAll();
            syncStateFromCanvas(c, false);
          } finally {
            setIsRestoringHistory(false);
          }
        }
        return;
      }

      // Duplicate selected
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        const active = c.getActiveObject();
        if (active) {
          const cloned = await active.clone(CUSTOM_SERIALIZE_PROPS);
          const meta = cloned as unknown as { id?: string; name?: string };
          meta.id = `dup_${Math.random().toString(36).slice(2, 10)}`;
          meta.name = `${meta.name || "Layer"} Copy`;
          cloned.set({
            left: (active.left ?? 0) + 24,
            top: (active.top ?? 0) + 24,
          });
          c.add(cloned);
          c.setActiveObject(cloned);
          c.renderAll();
          syncStateFromCanvas(c, true);
          toast.success("Duplicated selected layer");
        }
        return;
      }

      // Delete selected
      if (e.key === "Delete" || e.key === "Backspace") {
        const active = c.getActiveObjects();
        const activeObj = c.getActiveObject() as unknown as { isEditing?: boolean } | null;
        if (activeObj?.isEditing) return;
        if (active.length > 0) {
          e.preventDefault();
          active.forEach((obj) => c.remove(obj));
          c.discardActiveObject();
          c.renderAll();
          syncStateFromCanvas(c, true);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSaveShortcut, setIsRestoringHistory, stepRedo, stepUndo, syncStateFromCanvas]);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-auto bg-[#070b14] p-8">
      {/* Subtle blueprint dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(148,163,184,0.35) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-3">
        <div className="flex items-center gap-3 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-[11px] text-slate-400">
          <span>
            {canvasWidth} × {canvasHeight} px
          </span>
          <span className="text-slate-600">•</span>
          <span>{Math.round(zoom * 100)}% zoom</span>
          <span className="text-slate-600">•</span>
          <span>Del: remove • Ctrl+Z: undo • Ctrl+D: duplicate</span>
        </div>

        <div className="rounded-lg border border-slate-700/70 shadow-2xl shadow-black/70 ring-1 ring-indigo-500/15">
          <canvas ref={canvasElRef} />
        </div>
      </div>
    </div>
  );
}
