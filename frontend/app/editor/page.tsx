"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { EditorWorkspace } from "@/components/editor/EditorWorkspace";

function EditorWithParams() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId") || undefined;
  return <EditorWorkspace initialProjectId={projectId} />;
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#070b14] text-sm text-slate-400">
          Loading editor...
        </div>
      }
    >
      <EditorWithParams />
    </Suspense>
  );
}
