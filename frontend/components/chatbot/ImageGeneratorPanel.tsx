"use client";

import React, { useState } from "react";
import { Image as ImageIcon, Loader2, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  addImageToCanvas,
  ensureObjectId,
  extractLayerItems,
  extractSelectedProps,
  serializeCanvasData,
} from "@/components/editor/FabricCommandExecutor";
import { Button } from "@/components/ui/button";
import { imagesApi } from "@/services/api";
import { useEditorStore } from "@/stores/useEditorStore";
import type { ImageGenerationRequest } from "@/types/ai";

export function ImageGeneratorPanel() {
  const {
    projectId,
    canvas,
    canvasWidth,
    canvasHeight,
    setLayers,
    setSelectedElement,
    pushHistory,
  } = useEditorStore();

  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<ImageGenerationRequest["style"]>("abstract");
  const [aspectRatio, setAspectRatio] =
    useState<ImageGenerationRequest["aspect_ratio"]>("1:1");
  const [kind, setKind] = useState<ImageGenerationRequest["kind"]>("asset");
  const [loading, setLoading] = useState(false);
  const [generatedUrls, setGeneratedUrls] = useState<
    Array<{ url: string; prompt: string; kind: string; provider: string }>
  >([]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    try {
      const res = await imagesApi.generate({
        prompt: prompt.trim(),
        style,
        aspect_ratio: aspectRatio,
        kind,
        project_id: projectId,
      });
      setGeneratedUrls((prev) => [
        {
          url: res.image_url,
          prompt: res.prompt,
          kind: res.kind,
          provider: res.provider,
        },
        ...prev,
      ]);
      toast.success("Generated AI graphic asset");
    } catch (err) {
      toast.error(
        `Image generation failed: ${err instanceof Error ? err.message : "Error"}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInsert = async (url: string, itemKind: string, label: string) => {
    if (!canvas) return;
    const isBg = itemKind === "background";
    const img = await addImageToCanvas(canvas, url, {
      name: isBg ? "AI Background" : `AI: ${label.slice(0, 20)}`,
      left: isBg ? 0 : Math.round(canvasWidth * 0.2),
      top: isBg ? 0 : Math.round(canvasHeight * 0.2),
      width: isBg ? canvasWidth : Math.round(canvasWidth * 0.5),
    });
    if (isBg) {
      canvas.sendObjectToBack(img);
    }
    canvas.getObjects().forEach((o) => ensureObjectId(o));
    canvas.renderAll();
    setLayers(extractLayerItems(canvas));
    setSelectedElement(extractSelectedProps(canvas.getActiveObject()));
    pushHistory(JSON.stringify(serializeCanvasData(canvas)));
    toast.success(isBg ? "Inserted as background layer" : "Inserted asset onto canvas");
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#0b1120] p-3">
      <div className="mb-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-sky-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            AI Image Studio
          </h3>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Dedicated visual generation pipeline separate from Groq chat.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="space-y-3">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">
            Visual Prompt
          </label>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Futuristic dark indigo abstract wave backdrop with subtle neon glow..."
            className="w-full rounded-lg border border-slate-700/80 bg-slate-900/90 p-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Style</label>
            <select
              value={style}
              onChange={(e) =>
                setStyle(e.target.value as ImageGenerationRequest["style"])
              }
              className="h-8 w-full rounded-lg border border-slate-700/80 bg-slate-900 px-2 text-xs text-slate-100"
            >
              <option value="abstract">Abstract</option>
              <option value="minimal">Minimal</option>
              <option value="photorealistic">Photorealistic</option>
              <option value="illustration">Illustration</option>
              <option value="3d-render">3D Render</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Ratio</label>
            <select
              value={aspectRatio}
              onChange={(e) =>
                setAspectRatio(
                  e.target.value as ImageGenerationRequest["aspect_ratio"]
                )
              }
              className="h-8 w-full rounded-lg border border-slate-700/80 bg-slate-900 px-2 text-xs text-slate-100"
            >
              <option value="1:1">1:1 Square</option>
              <option value="16:9">16:9 Landscape</option>
              <option value="4:5">4:5 Portrait</option>
              <option value="9:16">9:16 Story</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={kind === "asset" ? "default" : "secondary"}
            size="sm"
            onClick={() => setKind("asset")}
          >
            Design Asset
          </Button>
          <Button
            type="button"
            variant={kind === "background" ? "default" : "secondary"}
            size="sm"
            onClick={() => setKind("background")}
          >
            Background
          </Button>
        </div>

        <Button type="submit" disabled={!prompt.trim() || loading} className="w-full">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          <span>{loading ? "Generating..." : "Generate Image"}</span>
        </Button>
      </form>

      {/* Generated Gallery */}
      <div className="mt-4 space-y-2.5">
        {generatedUrls.map((item, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.url}
              alt={item.prompt}
              className="h-36 w-full object-cover"
            />
            <div className="flex items-center justify-between gap-2 p-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-slate-200">
                  {item.prompt}
                </p>
                <p className="text-[10px] text-slate-500">{item.provider}</p>
              </div>
              <Button
                size="sm"
                onClick={() => handleInsert(item.url, item.kind, item.prompt)}
              >
                <Plus className="h-3.5 w-3.5" />
                Insert
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
