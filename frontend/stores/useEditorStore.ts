"use client";

import type { Canvas } from "fabric";
import { create } from "zustand";
import type { LayerItem, SelectedElementProps } from "@/types/design";

interface EditorState {
  projectId: string | null;
  projectName: string;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  zoom: number;
  canvas: Canvas | null;
  layers: LayerItem[];
  selectedElement: SelectedElementProps | null;
  history: string[];
  historyIndex: number;
  isRestoringHistory: boolean;
  isSaving: boolean;
  lastSavedAt: string | null;
  leftTab: "templates" | "elements" | "text" | "uploads" | "backgrounds" | "layers";
  rightTab: "ai" | "properties" | "images";

  setProjectMeta: (meta: {
    projectId: string | null;
    projectName: string;
    canvasWidth: number;
    canvasHeight: number;
    backgroundColor?: string;
  }) => void;
  setProjectName: (name: string) => void;
  setCanvasSize: (width: number, height: number) => void;
  setBackgroundColor: (color: string) => void;
  setZoom: (zoom: number) => void;
  setCanvas: (canvas: Canvas | null) => void;
  setLayers: (layers: LayerItem[]) => void;
  setSelectedElement: (el: SelectedElementProps | null) => void;
  setIsSaving: (saving: boolean) => void;
  setLastSavedAt: (ts: string | null) => void;
  setLeftTab: (tab: EditorState["leftTab"]) => void;
  setRightTab: (tab: EditorState["rightTab"]) => void;
  setIsRestoringHistory: (val: boolean) => void;
  pushHistory: (snapshotJson: string) => void;
  resetHistory: (initialJson: string) => void;
  stepUndo: () => string | null;
  stepRedo: () => string | null;
}

const MAX_HISTORY = 50;

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: null,
  projectName: "Untitled Design",
  canvasWidth: 1080,
  canvasHeight: 1080,
  backgroundColor: "#0f172a",
  zoom: 0.55,
  canvas: null,
  layers: [],
  selectedElement: null,
  history: [],
  historyIndex: -1,
  isRestoringHistory: false,
  isSaving: false,
  lastSavedAt: null,
  leftTab: "templates",
  rightTab: "ai",

  setProjectMeta: (meta) =>
    set({
      projectId: meta.projectId,
      projectName: meta.projectName,
      canvasWidth: meta.canvasWidth,
      canvasHeight: meta.canvasHeight,
      backgroundColor: meta.backgroundColor || "#0f172a",
    }),

  setProjectName: (projectName) => set({ projectName }),

  setCanvasSize: (canvasWidth, canvasHeight) => set({ canvasWidth, canvasHeight }),

  setBackgroundColor: (backgroundColor) => set({ backgroundColor }),

  setZoom: (zoom) => set({ zoom: Math.max(0.15, Math.min(2.0, zoom)) }),

  setCanvas: (canvas) => set({ canvas }),

  setLayers: (layers) => set({ layers }),

  setSelectedElement: (selectedElement) => set({ selectedElement }),

  setIsSaving: (isSaving) => set({ isSaving }),

  setLastSavedAt: (lastSavedAt) => set({ lastSavedAt }),

  setLeftTab: (leftTab) => set({ leftTab }),

  setRightTab: (rightTab) => set({ rightTab }),

  setIsRestoringHistory: (isRestoringHistory) => set({ isRestoringHistory }),

  pushHistory: (snapshotJson) => {
    const { history, historyIndex, isRestoringHistory } = get();
    if (isRestoringHistory) return;
    if (history[historyIndex] === snapshotJson) return;

    const sliced = history.slice(0, historyIndex + 1);
    const next = [...sliced, snapshotJson].slice(-MAX_HISTORY);
    set({
      history: next,
      historyIndex: next.length - 1,
    });
  },

  resetHistory: (initialJson) =>
    set({
      history: [initialJson],
      historyIndex: 0,
    }),

  stepUndo: () => {
    const { history, historyIndex } = get();
    if (historyIndex <= 0) return null;
    const nextIdx = historyIndex - 1;
    set({ historyIndex: nextIdx });
    return history[nextIdx];
  },

  stepRedo: () => {
    const { history, historyIndex } = get();
    if (historyIndex >= history.length - 1) return null;
    const nextIdx = historyIndex + 1;
    set({ historyIndex: nextIdx });
    return history[nextIdx];
  },
}));
