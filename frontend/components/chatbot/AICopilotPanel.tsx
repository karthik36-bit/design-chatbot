"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eraser,
  Layers,
  Loader2,
  MousePointerClick,
  RefreshCw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  ensureObjectId,
  executeDesignActions,
  extractCanvasContext,
  extractLayerItems,
  extractSelectedProps,
  serializeCanvasData,
} from "@/components/editor/FabricCommandExecutor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { aiApi } from "@/services/api";
import { useChatStore } from "@/stores/useChatStore";
import { useEditorStore } from "@/stores/useEditorStore";
import type { ChatMessage, DesignAction } from "@/types/ai";
import { cn } from "@/utils/cn";

const QUICK_PROMPTS = [
  "Create a modern birthday poster",
  "Create a coffee shop advertisement",
  "Add a heading called SUMMER SALE",
  "Change the background to dark blue",
  "Make the design more professional",
  "Explain the selected design",
];

export function AICopilotPanel() {
  const {
    projectId,
    canvas,
    canvasWidth,
    canvasHeight,
    backgroundColor,
    layers,
    selectedElement,
    setBackgroundColor,
    setLayers,
    setSelectedElement,
    pushHistory,
  } = useEditorStore();

  const {
    messages,
    isGenerating,
    streamingText,
    addMessage,
    setIsGenerating,
    setStreamingText,
    appendStreamingToken,
    markConfirmationHandled,
    clearMessages,
  } = useChatStore();

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, streamingText]);

  const applyActionsToCanvas = async (actions: DesignAction[]) => {
    if (!canvas || actions.length === 0) return 0;
    const count = await executeDesignActions(
      canvas,
      actions,
      canvasWidth,
      canvasHeight,
      (newBg) => setBackgroundColor(newBg)
    );
    canvas.getObjects().forEach((o) => ensureObjectId(o));
    canvas.renderAll();
    setLayers(extractLayerItems(canvas));
    setSelectedElement(extractSelectedProps(canvas.getActiveObject()));
    pushHistory(JSON.stringify(serializeCanvasData(canvas)));
    return count;
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isGenerating) return;
    if (!canvas) {
      toast.error("Canvas is still initializing.");
      return;
    }

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    addMessage(userMsg);
    setInput("");
    setIsGenerating(true);
    setStreamingText("");

    try {
      const ctx = extractCanvasContext(
        canvas,
        canvasWidth,
        canvasHeight,
        backgroundColor
      );

      const historyPayload = messages
        .filter((m) => m.id !== "welcome-msg" && !m.error)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await aiApi.streamChat(
        {
          project_id: projectId,
          prompt: trimmed,
          canvas_context: ctx,
          history: historyPayload,
          stream: true,
        },
        (token) => appendStreamingToken(token)
      );

      const safeActions = response.actions.filter((a) => !a.requires_confirmation);
      const hasDestructive = response.actions.some((a) => a.requires_confirmation);

      if (safeActions.length > 0) {
        const appliedCount = await applyActionsToCanvas(safeActions);
        if (appliedCount > 0) {
          toast.success(`Applied ${appliedCount} AI design action${appliedCount > 1 ? "s" : ""}`);
        }
      }

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: "assistant",
        content: response.message,
        actions: response.actions,
        suggestions: response.suggestions,
        provider: response.provider,
        pendingConfirmation: hasDestructive,
        applied: !hasDestructive && safeActions.length > 0,
        createdAt: new Date().toISOString(),
      };
      addMessage(aiMsg);
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : "Failed to reach AI Copilot backend.";
      addMessage({
        id: `err_${Date.now()}`,
        role: "assistant",
        content: `Error: ${errText}. Verify the FastAPI server is running on port 8000.`,
        error: true,
        createdAt: new Date().toISOString(),
      });
      toast.error("AI Copilot request failed");
    } finally {
      setIsGenerating(false);
      setStreamingText("");
    }
  };

  const handleConfirmDestructive = async (msg: ChatMessage) => {
    const destructive = (msg.actions || []).filter((a) => a.requires_confirmation);
    const count = await applyActionsToCanvas(destructive);
    markConfirmationHandled(msg.id, true);
    toast.success(`Confirmed and executed ${count} destructive action`);
  };

  const handleCancelDestructive = (msg: ChatMessage) => {
    markConfirmationHandled(msg.id, false);
    toast.info("Cancelled destructive action");
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser) {
      void sendPrompt(lastUser.content);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0b1120]">
      {/* Copilot Header + Context Indicators */}
      <div className="space-y-2 border-b border-slate-800/90 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/40">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-semibold text-white">
              DesignAI Copilot
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRegenerate}
              disabled={isGenerating || !messages.some((m) => m.role === "user")}
              title="Regenerate last response"
              className="h-7 w-7"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={clearMessages}
              disabled={isGenerating}
              title="Clear conversation"
              className="h-7 w-7"
            >
              <Eraser className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Live Context Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="gap-1 border-slate-700/80 text-[10px] text-slate-300">
            <Layers className="h-3 w-3 text-indigo-400" />
            {canvasWidth}×{canvasHeight} • {layers.length} layers
          </Badge>
          {selectedElement ? (
            <Badge variant="accent" className="gap-1 text-[10px]">
              <MousePointerClick className="h-3 w-3" />
              Selected: {selectedElement.text?.slice(0, 14) || selectedElement.name}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] text-slate-500">
              No selection (canvas-wide)
            </Badge>
          )}
        </div>
      </div>

      {/* Chat History */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex gap-2.5",
              msg.role === "user" ? "flex-row-reverse" : "flex-row"
            )}
          >
            <div
              className={cn(
                "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border",
                msg.role === "user"
                  ? "border-indigo-500/40 bg-indigo-600/20 text-indigo-300"
                  : msg.error
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                  : "border-violet-500/40 bg-violet-600/20 text-violet-300"
              )}
            >
              {msg.role === "user" ? (
                <User className="h-3.5 w-3.5" />
              ) : (
                <Bot className="h-3.5 w-3.5" />
              )}
            </div>

            <div
              className={cn(
                "max-w-[85%] space-y-2 rounded-xl border px-3 py-2 text-xs leading-relaxed",
                msg.role === "user"
                  ? "border-indigo-500/30 bg-indigo-600/15 text-slate-100"
                  : msg.error
                  ? "border-rose-500/40 bg-rose-950/30 text-rose-200"
                  : "border-slate-800 bg-slate-900/90 text-slate-200"
              )}
            >
              <div className="whitespace-pre-wrap">{msg.content}</div>

              {/* Executed Actions Summary */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="space-y-1 border-t border-slate-800 pt-1.5">
                  {msg.actions.map((act, idx) => (
                    <div
                      key={`${msg.id}_act_${idx}`}
                      className="flex items-center gap-1.5 text-[11px] text-slate-300"
                    >
                      {act.requires_confirmation && msg.pendingConfirmation ? (
                        <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                      )}
                      <span className="truncate">
                        {act.description || act.action}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Confirmation Bar for Destructive Operations */}
              {msg.pendingConfirmation && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7 text-[11px]"
                    onClick={() => handleConfirmDestructive(msg)}
                  >
                    Confirm Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-[11px]"
                    onClick={() => handleCancelDestructive(msg)}
                  >
                    Cancel
                  </Button>
                </div>
              )}

              {/* Follow-up Suggestion Chips */}
              {msg.suggestions && msg.suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {msg.suggestions.map((sug) => (
                    <button
                      key={sug}
                      onClick={() => sendPrompt(sug)}
                      disabled={isGenerating}
                      className="rounded-md border border-slate-700/80 bg-slate-800/80 px-2 py-0.5 text-[10px] text-indigo-300 transition hover:border-indigo-500/60 hover:bg-indigo-500/15 cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Live Streaming Bubble */}
        {isGenerating && (
          <div className="flex gap-2.5">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-violet-500/40 bg-violet-600/20 text-violet-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </div>
            <div className="max-w-[85%] rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-slate-300">
              {streamingText ? (
                <span className="whitespace-pre-wrap">{streamingText}</span>
              ) : (
                <span className="text-slate-400">Analyzing canvas & planning layout...</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Suggested Prompts Bar */}
      <div className="border-t border-slate-800/80 px-3 pt-2">
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              onClick={() => sendPrompt(qp)}
              disabled={isGenerating}
              className="shrink-0 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-[10px] text-slate-300 transition hover:border-indigo-500/60 hover:text-white cursor-pointer"
            >
              {qp}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="border-t border-slate-800/90 p-3"
      >
        <div className="flex items-end gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 p-2 focus-within:border-indigo-500">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder="Ask DesignAI to edit, style, or build..."
            className="flex-1 resize-none bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isGenerating}
            className="h-8 w-8 shrink-0"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
