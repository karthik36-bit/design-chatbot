import * as React from "react";
import { cn } from "@/utils/cn";

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "accent" | "outline" | "warning";
}) {
  const styles = {
    default: "bg-slate-800 text-slate-200 border-slate-700",
    accent: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    outline: "bg-transparent text-slate-300 border-slate-700",
    warning: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  }[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
        styles,
        className
      )}
      {...props}
    />
  );
}
