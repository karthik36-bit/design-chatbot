"use client";

import React from "react";
import { Image as ImageIcon, Sliders, Sparkles } from "lucide-react";
import { AICopilotPanel } from "@/components/chatbot/AICopilotPanel";
import { ImageGeneratorPanel } from "@/components/chatbot/ImageGeneratorPanel";
import { PropertiesPanel } from "@/components/editor/PropertiesPanel";
import { useEditorStore } from "@/stores/useEditorStore";
import { cn } from "@/utils/cn";

export function RightSidebar() {
  const { rightTab, setRightTab, selectedElement } = useEditorStore();

  const tabs: Array<{
    id: typeof rightTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "ai", label: "AI Copilot", icon: Sparkles },
    { id: "properties", label: "Properties", icon: Sliders },
    { id: "images", label: "AI Images", icon: ImageIcon },
  ];

  return (
    <aside className="flex h-full flex-col bg-[#0b1120]">
      <div className="grid grid-cols-3 border-b border-slate-800/90 bg-[#080d19] p-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = rightTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setRightTab(tab.id)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium transition cursor-pointer",
                active
                  ? "bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/40"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.id === "properties" && selectedElement && (
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              )}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1">
        {rightTab === "ai" && <AICopilotPanel />}
        {rightTab === "properties" && <PropertiesPanel />}
        {rightTab === "images" && <ImageGeneratorPanel />}
      </div>
    </aside>
  );
}
