"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { toast } from "sonner";
import { DesignCanvas } from "@/components/editor/DesignCanvas";
import { serializeCanvasData } from "@/components/editor/FabricCommandExecutor";
import { LeftSidebar } from "@/components/editor/LeftSidebar";
import { RightSidebar } from "@/components/editor/RightSidebar";
import { TopToolbar } from "@/components/editor/TopToolbar";
import { aiApi, projectsApi } from "@/services/api";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useEditorStore } from "@/stores/useEditorStore";

interface EditorWorkspaceProps {
  initialProjectId?: string;
}

export function EditorWorkspace({ initialProjectId }: EditorWorkspaceProps) {
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const {
    projectId,
    projectName,
    canvas,
    canvasWidth,
    canvasHeight,
    setProjectMeta,
    setIsSaving,
    setLastSavedAt,
    setZoom,
  } = useEditorStore();
  const setMessages = useChatStore((s) => s.setMessages);

  const [loading, setLoading] = useState(true);
  const [initialCanvasData, setInitialCanvasData] = useState<
    Record<string, unknown> | undefined
  >(undefined);

  useEffect(() => {
    hydrateAuth();
  }, [hydrateAuth]);

  // Load existing project or create a fresh blank project on mount
  useEffect(() => {
    let active = true;

    const init = async () => {
      setLoading(true);
      try {
        if (initialProjectId) {
          const proj = await projectsApi.get(initialProjectId);
          if (!active) return;
          const bg =
            typeof proj.canvas_data?.background === "string"
              ? proj.canvas_data.background
              : "#0f172a";
          setProjectMeta({
            projectId: proj.id,
            projectName: proj.project_name,
            canvasWidth: proj.width || 1080,
            canvasHeight: proj.height || 1080,
            backgroundColor: bg,
          });
          const fit = Math.min(
            0.65,
            Math.max(0.28, 560 / Math.max(proj.width || 1080, proj.height || 1080))
          );
          setZoom(Number(fit.toFixed(2)));
          setInitialCanvasData(proj.canvas_data || { background: bg, objects: [] });

          const historyEntries = await aiApi.history(proj.id).catch(() => []);
          if (active && historyEntries.length > 0) {
            setMessages(
              historyEntries.map((h) => ({
                id: h.id,
                role: h.role,
                content: h.message,
                createdAt: h.created_at,
              }))
            );
          }
        } else {
          const created = await projectsApi.create({
            project_name: "Untitled Design",
            width: 1080,
            height: 1080,
            category: "Social Media",
            canvas_data: { background: "#0f172a", objects: [] },
          });
          if (!active) return;
          setProjectMeta({
            projectId: created.id,
            projectName: created.project_name,
            canvasWidth: created.width,
            canvasHeight: created.height,
            backgroundColor: "#0f172a",
          });
          setZoom(0.52);
          setInitialCanvasData(created.canvas_data);
        }
      } catch (err) {
        toast.error(
          `Could not load project from API (${err instanceof Error ? err.message : "offline"}). Working in local canvas mode.`
        );
        setInitialCanvasData({ background: "#0f172a", objects: [] });
      } finally {
        if (active) setLoading(false);
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [initialProjectId, setMessages, setProjectMeta, setZoom]);

  const handleSave = useCallback(async () => {
    if (!canvas) return;
    setIsSaving(true);
    try {
      const json = serializeCanvasData(canvas);
      const thumbnail = canvas.toDataURL({
        format: "png",
        multiplier: 0.25,
      });

      if (projectId) {
        await projectsApi.update(projectId, {
          project_name: projectName,
          canvas_data: json,
          width: canvasWidth,
          height: canvasHeight,
          thumbnail_url: thumbnail,
        });
      } else {
        const created = await projectsApi.create({
          project_name: projectName,
          canvas_data: json,
          width: canvasWidth,
          height: canvasHeight,
          thumbnail_url: thumbnail,
        });
        setProjectMeta({
          projectId: created.id,
          projectName: created.project_name,
          canvasWidth: created.width,
          canvasHeight: created.height,
        });
      }
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      toast.success("Project saved");
    } catch (err) {
      toast.error(`Save failed: ${err instanceof Error ? err.message : "Network error"}`);
    } finally {
      setIsSaving(false);
    }
  }, [
    canvas,
    canvasHeight,
    canvasWidth,
    projectId,
    projectName,
    setIsSaving,
    setLastSavedAt,
    setProjectMeta,
  ]);

  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-[#070b14] text-slate-200">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
        <p className="text-sm text-slate-400">Loading DesignAI Studio editor...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#070b14] text-slate-100">
      <TopToolbar onSave={handleSave} />
      <div className="min-h-0 flex-1">
        <Group orientation="horizontal" className="h-full w-full">
          <Panel defaultSize="22%" minSize="16%" maxSize="34%">
            <LeftSidebar />
          </Panel>
          <Separator className="w-1 bg-slate-800/80 transition hover:bg-indigo-500/70" />
          <Panel defaultSize="52%" minSize="35%">
            <DesignCanvas
              initialCanvasData={initialCanvasData}
              onSaveShortcut={handleSave}
            />
          </Panel>
          <Separator className="w-1 bg-slate-800/80 transition hover:bg-indigo-500/70" />
          <Panel defaultSize="26%" minSize="20%" maxSize="38%">
            <RightSidebar />
          </Panel>
        </Group>
      </div>
    </div>
  );
}
