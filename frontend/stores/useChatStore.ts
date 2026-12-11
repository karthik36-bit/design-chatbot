"use client";

import { create } from "zustand";
import type { ChatMessage, DesignAction } from "@/types/ai";

interface ChatState {
  messages: ChatMessage[];
  isGenerating: boolean;
  streamingText: string;
  addMessage: (msg: ChatMessage) => void;
  setMessages: (msgs: ChatMessage[]) => void;
  setIsGenerating: (val: boolean) => void;
  setStreamingText: (val: string) => void;
  appendStreamingToken: (token: string) => void;
  markConfirmationHandled: (messageId: string, applied: boolean) => void;
  clearMessages: () => void;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome-msg",
  role: "assistant",
  content:
    "Hi! I'm **DesignAI Copilot**. I can see your live canvas, layers, and selected element. Ask me to build a poster, adjust typography, change colors, or align objects.",
  suggestions: [
    "Create a modern birthday poster",
    "Create a coffee shop advertisement",
    "Add a heading called SUMMER SALE",
    "Align all objects properly",
  ],
  createdAt: new Date().toISOString(),
};

export const useChatStore = create<ChatState>((set) => ({
  messages: [WELCOME_MESSAGE],
  isGenerating: false,
  streamingText: "",

  addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),

  setMessages: (msgs) =>
    set({ messages: msgs.length > 0 ? msgs : [WELCOME_MESSAGE] }),

  setIsGenerating: (isGenerating) => set({ isGenerating }),

  setStreamingText: (streamingText) => set({ streamingText }),

  appendStreamingToken: (token) =>
    set((state) => ({ streamingText: state.streamingText + token })),

  markConfirmationHandled: (messageId, applied) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              pendingConfirmation: false,
              applied,
              actions: m.actions?.map((a: DesignAction) => ({
                ...a,
                requires_confirmation: false,
              })),
            }
          : m
      ),
    })),

  clearMessages: () => set({ messages: [WELCOME_MESSAGE], streamingText: "" }),
}));
