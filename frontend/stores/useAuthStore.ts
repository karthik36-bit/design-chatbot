"use client";

import { create } from "zustand";
import { authApi } from "@/services/api";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/services/supabase";
import type { UserSession } from "@/types/project";

interface AuthState {
  user: UserSession | null;
  loading: boolean;
  hydrate: () => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  loginDemo: () => void;
  logout: () => Promise<void>;
}

const DEFAULT_DEMO_USER: UserSession = {
  userId: "00000000-0000-4000-8000-000000000001",
  email: "designer@designai.studio",
  accessToken: "demo-token:00000000-0000-4000-8000-000000000001:designer@designai.studio",
  mode: "demo",
};

export const useAuthStore = create<AuthState>((set) => ({
  user: DEFAULT_DEMO_USER,
  loading: false,

  hydrate: () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("designai_session");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as UserSession;
        if (parsed.email && parsed.accessToken) {
          set({ user: parsed });
          return;
        }
      } catch {
        // fallback to default demo user
      }
    }
    localStorage.setItem("designai_session", JSON.stringify(DEFAULT_DEMO_USER));
    set({ user: DEFAULT_DEMO_USER });
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const supabase = getSupabaseBrowserClient();
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        if (data.session && data.user) {
          const session: UserSession = {
            userId: data.user.id,
            email: data.user.email || email,
            accessToken: data.session.access_token,
            mode: "supabase",
          };
          localStorage.setItem("designai_session", JSON.stringify(session));
          set({ user: session });
          return;
        }
      }

      const res = await authApi.login(email, password);
      const session: UserSession = {
        userId: res.user_id,
        email: res.email,
        accessToken: res.access_token,
        mode: res.mode,
      };
      localStorage.setItem("designai_session", JSON.stringify(session));
      set({ user: session });
    } finally {
      set({ loading: false });
    }
  },

  signup: async (email, password) => {
    set({ loading: true });
    try {
      const res = await authApi.signup(email, password);
      const session: UserSession = {
        userId: res.user_id,
        email: res.email,
        accessToken: res.access_token,
        mode: res.mode,
      };
      localStorage.setItem("designai_session", JSON.stringify(session));
      set({ user: session });
    } finally {
      set({ loading: false });
    }
  },

  loginDemo: () => {
    localStorage.setItem("designai_session", JSON.stringify(DEFAULT_DEMO_USER));
    set({ user: DEFAULT_DEMO_USER });
  },

  logout: async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    localStorage.removeItem("designai_session");
    set({ user: DEFAULT_DEMO_USER });
  },
}));
