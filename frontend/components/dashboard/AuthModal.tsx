"use client";

import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail, Sparkles, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/stores/useAuthStore";

const authSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type AuthValues = z.infer<typeof authSchema>;

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { login, signup, loginDemo, loading } = useAuthStore();
  const [mode, setMode] = useState<"login" | "signup">("login");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AuthValues>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      email: "designer@designai.studio",
      password: "password123",
    },
  });

  if (!open) return null;

  const onSubmit = async (values: AuthValues) => {
    try {
      if (mode === "login") {
        await login(values.email, values.password);
        toast.success(`Signed in as ${values.email}`);
      } else {
        await signup(values.email, values.password);
        toast.success(`Account created for ${values.email}`);
      }
      onClose();
    } catch (err) {
      toast.error(
        `Authentication failed: ${err instanceof Error ? err.message : "Error"}`
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0d1424] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {mode === "login" ? "Sign in to DesignAI" : "Create Studio Account"}
              </h2>
              <p className="text-xs text-slate-400">
                Sync private projects & assets
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
              <Mail className="h-3.5 w-3.5 text-slate-400" /> Email
            </label>
            <Input {...register("email")} placeholder="you@studio.com" />
            {errors.email && (
              <p className="mt-1 text-[11px] text-rose-400">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
              <Lock className="h-3.5 w-3.5 text-slate-400" /> Password
            </label>
            <Input
              type="password"
              {...register("password")}
              placeholder="••••••"
            />
            {errors.password && (
              <p className="mt-1 text-[11px] text-rose-400">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {mode === "login" ? "Sign In" : "Create Account"}
          </Button>
        </form>

        <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
            className="text-indigo-400 hover:underline cursor-pointer"
          >
            {mode === "login"
              ? "Need an account? Sign up"
              : "Already have an account? Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              loginDemo();
              toast.success("Switched to Demo Designer workspace");
              onClose();
            }}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            Use Demo Workspace
          </button>
        </div>
      </div>
    </div>
  );
}
