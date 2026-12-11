"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  FolderKanban,
  LayoutGrid,
  Loader2,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCircle2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { AuthModal } from "@/components/dashboard/AuthModal";
import { NewDesignModal } from "@/components/dashboard/NewDesignModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { projectsApi } from "@/services/api";
import { useAuthStore } from "@/stores/useAuthStore";
import type { DesignTemplate } from "@/types/design";
import type { Project } from "@/types/project";
import { DESIGN_TEMPLATES } from "@/utils/canvasPresets";

export function DashboardClient() {
  const router = useRouter();
  const { user, hydrate, logout } = useAuthStore();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadProjects = useCallback(async (query?: string) => {
    setLoading(true);
    try {
      const items = await projectsApi.list(query);
      setProjects(items);
    } catch {
      toast.error("Could not reach FastAPI backend at localhost:8000");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
    let active = true;
    projectsApi
      .list()
      .then((items) => {
        if (active) setProjects(items);
      })
      .catch(() => {
        toast.error("Could not reach FastAPI backend at localhost:8000");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadProjects(search.trim() || undefined);
  };

  const handleCreateCustom = async (values: {
    project_name: string;
    width: number;
    height: number;
    category: string;
  }) => {
    try {
      const created = await projectsApi.create({
        project_name: values.project_name,
        width: values.width,
        height: values.height,
        category: values.category,
        canvas_data: { background: "#0f172a", objects: [] },
      });
      setNewModalOpen(false);
      router.push(`/editor?projectId=${created.id}`);
    } catch (err) {
      toast.error(
        `Failed to create project: ${err instanceof Error ? err.message : "Error"}`
      );
    }
  };

  const handleUseTemplate = async (tpl: DesignTemplate) => {
    try {
      const created = await projectsApi.create({
        project_name: tpl.title,
        width: tpl.width,
        height: tpl.height,
        category: tpl.category,
        canvas_data: tpl.canvasData,
      });
      toast.success(`Opening "${tpl.title}" in editor`);
      router.push(`/editor?projectId=${created.id}`);
    } catch (err) {
      toast.error(
        `Could not open template: ${err instanceof Error ? err.message : "Error"}`
      );
    }
  };

  const handleDeleteProject = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" permanently?`)) return;
    try {
      await projectsApi.remove(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success(`Deleted "${name}"`);
    } catch {
      toast.error("Failed to delete project");
    }
  };

  const categories = ["All", "Poster", "Instagram Post", "YouTube Thumbnail", "Banner"];
  const filteredProjects = projects.filter((p) =>
    activeCategory === "All" ? true : p.category === activeCategory
  );

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b1120]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  DesignAI Studio
                </span>
                <Badge variant="accent">Pro AI</Badge>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Fabric.js Canvas + Groq AI Copilot
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden max-w-md flex-1 md:block"
          >
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (e.target.value === "") void loadProjects();
              }}
              placeholder="Search recent designs and templates..."
              className="pl-9"
            />
          </form>

          <div className="flex items-center gap-2.5">
            <Button onClick={() => setNewModalOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create New Design</span>
            </Button>

            <button
              onClick={() => setAuthModalOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-indigo-500/50 cursor-pointer"
            >
              <UserCircle2 className="h-4 w-4 text-indigo-400" />
              <span className="hidden max-w-32 truncate sm:inline">
                {user?.email || "Sign In"}
              </span>
            </button>

            {user && (
              <Button
                variant="ghost"
                size="icon"
                title="Reset / Sign out"
                onClick={() => {
                  void logout();
                  toast.info("Session reset to demo designer");
                }}
              >
                <LogOut className="h-4 w-4 text-slate-400" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
        {/* Hero Workspace Banner */}
        <section className="flex flex-col justify-between gap-6 rounded-2xl border border-indigo-500/20 bg-[#0d1424] p-6 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <Wand2 className="h-3.5 w-3.5" />
              Integrated Copilot Inside Every Canvas
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Design posters, thumbnails & brand assets with AI
            </h1>
            <p className="max-w-2xl text-sm text-slate-400">
              Launch a template or blank canvas, edit vector layers and typography directly,
              or command DesignAI Copilot in natural language.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button size="lg" onClick={() => setNewModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Blank Canvas
            </Button>
            <Button
              size="lg"
              variant="secondary"
              onClick={() => handleUseTemplate(DESIGN_TEMPLATES[0])}
            >
              <Sparkles className="h-4 w-4 text-violet-400" />
              Try Birthday Poster
            </Button>
          </div>
        </section>

        {/* Design Templates */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-indigo-400" />
              <h2 className="text-base font-semibold text-white">
                Starter Templates
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Click any template to start editing immediately
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DESIGN_TEMPLATES.map((tpl) => (
              <Card
                key={tpl.id}
                onClick={() => handleUseTemplate(tpl)}
                className="group cursor-pointer overflow-hidden border-slate-800/90 transition hover:border-indigo-500/60 hover:bg-[#11192e]"
              >
                <div
                  className="flex h-36 flex-col items-center justify-center border-b border-slate-800/80 p-4 text-center"
                  style={{
                    backgroundColor:
                      typeof tpl.canvasData.background === "string"
                        ? tpl.canvasData.background
                        : "#0f172a",
                  }}
                >
                  <span
                    className="mb-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: tpl.accent }}
                  >
                    {tpl.category}
                  </span>
                  <span className="text-sm font-bold text-white group-hover:scale-105 transition">
                    {tpl.title}
                  </span>
                </div>
                <div className="p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-100">
                      {tpl.title}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {tpl.width}×{tpl.height}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{tpl.description}</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Recent Projects */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-violet-400" />
              <h2 className="text-base font-semibold text-white">
                Recent Projects ({filteredProjects.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    activeCategory === cat
                      ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/40"
                      : "bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex h-40 items-center justify-center rounded-xl border border-slate-800 bg-[#0d1424]">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            </div>
          ) : filteredProjects.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <p className="text-sm text-slate-400">
                No projects found matching your filter.
              </p>
              <Button onClick={() => setNewModalOpen(true)}>
                <Plus className="h-4 w-4" /> Create Your First Design
              </Button>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProjects.map((proj) => (
                <Card
                  key={proj.id}
                  className="group overflow-hidden border-slate-800/90 transition hover:border-indigo-500/60"
                >
                  <div
                    onClick={() => router.push(`/editor?projectId=${proj.id}`)}
                    className="relative flex h-40 cursor-pointer items-center justify-center overflow-hidden border-b border-slate-800/80 bg-[#090f1d]"
                  >
                    {proj.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={proj.thumbnail_url}
                        alt={proj.project_name}
                        className="h-full w-full object-contain transition group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-400">
                        <Sparkles className="h-6 w-6 text-indigo-400/70" />
                        <span className="font-mono text-xs">
                          {proj.width} × {proj.height}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-2 p-3.5">
                    <div
                      onClick={() => router.push(`/editor?projectId=${proj.id}`)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <h3 className="truncate text-sm font-semibold text-white group-hover:text-indigo-300">
                        {proj.project_name}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                        <Badge variant="outline">{proj.category}</Badge>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(proj.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        handleDeleteProject(proj.id, proj.project_name)
                      }
                      className="h-7 w-7 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                      title="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>

      <NewDesignModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateCustom}
      />
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
