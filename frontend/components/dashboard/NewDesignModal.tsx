"use client";

import React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CANVAS_PRESETS } from "@/utils/canvasPresets";

const createDesignSchema = z.object({
  project_name: z.string().min(1, "Project name is required").max(120),
  width: z.coerce.number().int().min(100).max(4096),
  height: z.coerce.number().int().min(100).max(4096),
  category: z.string().min(1),
});

type CreateDesignForm = z.infer<typeof createDesignSchema>;

interface NewDesignModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (values: CreateDesignForm) => Promise<void>;
}

export function NewDesignModal({
  open,
  onClose,
  onCreate,
}: NewDesignModalProps) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createDesignSchema),
    defaultValues: {
      project_name: "New Marketing Graphic",
      width: 1080,
      height: 1080,
      category: "Social Media",
    },
  });

  const selectedWidth = useWatch({ control, name: "width" });
  const selectedHeight = useWatch({ control, name: "height" });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0d1424] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Create New Design
            </h2>
            <p className="text-xs text-slate-400">
              Choose a social preset or set custom canvas dimensions.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Presets */}
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CANVAS_PRESETS.map((preset) => {
            const active =
              Number(selectedWidth) === preset.width &&
              Number(selectedHeight) === preset.height;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setValue("width", preset.width);
                  setValue("height", preset.height);
                  setValue("category", preset.category);
                  setValue("project_name", `${preset.label} Design`);
                }}
                className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                  active
                    ? "border-indigo-500 bg-indigo-500/15 text-white"
                    : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-medium">{preset.label}</div>
                <div className="font-mono text-[10px] text-slate-400">
                  {preset.width} × {preset.height}
                </div>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleSubmit((vals) => onCreate(vals as CreateDesignForm))}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Project Name
            </label>
            <Input {...register("project_name")} />
            {errors.project_name && (
              <p className="mt-1 text-[11px] text-rose-400">
                {errors.project_name.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Width (px)
              </label>
              <Input type="number" {...register("width")} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Height (px)
              </label>
              <Input type="number" {...register("height")} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Plus className="h-4 w-4" />
              {isSubmitting ? "Creating..." : "Open in Studio"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
