"use client";
import dynamic from "next/dynamic";
import { useEffect, use, useState } from "react";
import { useBrainStore } from "@/store/brainStore";

const BrainCanvas = dynamic(() => import("@/components/BrainCanvas"), { ssr: false });

interface Props {
  params: Promise<{ id: string }>;
}

export default function SharePage({ params }: Props) {
  const { id } = use(params);
  const hasNodes = useBrainStore((state) => state.nodes.length > 0);
  const setNodes = useBrainStore((state) => state.setNodes);
  const setEdges = useBrainStore((state) => state.setEdges);
  const setIdeaTitle = useBrainStore((state) => state.setIdeaTitle);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    async function load() {
      setNodes([]);
      setEdges([]);
      setLoadError("");
      const res = await fetch(`/api/brainstorms/${id}`);
      if (!res.ok) {
        let message = "Unable to load this shared brainstorm.";
        try {
          const body = await res.json();
          message = body.error || message;
        } catch {}
        setLoadError(message);
        return;
      }
      const data = await res.json();
      setIdeaTitle(data.title ?? "");
      if (data.nodes) setNodes(data.nodes.map((n: Record<string, unknown>) => ({
        ...n, vx: 0, vy: 0,
        comments: (n.comments as string[] | undefined) ?? [],
      })));
      if (data.edges) setEdges(data.edges.map((e: Record<string, unknown>) => ({
        id: e.id,
        from: e.from_node ?? e.from,
        to:   e.to_node   ?? e.to,
        strength: e.strength ?? 1,
        dashed:   e.dashed   ?? false,
      })));
    }
    load();
  }, [id, setNodes, setEdges, setIdeaTitle]);

  if (!hasNodes) {
    if (loadError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6">
          <p className="text-red-400 text-sm text-center">{loadError}</p>
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#555577] text-sm">Loading shared brain…</p>
      </div>
    );
  }

  return (
    <>
      <BrainCanvas />
      {/* Read-only banner */}
      <div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full text-xs text-[#8888aa]"
        style={{ background: "rgba(10,10,24,0.85)", border: "1px solid #2a2a4a" }}
      >
        👁️ Read-only view
      </div>
    </>
  );
}
