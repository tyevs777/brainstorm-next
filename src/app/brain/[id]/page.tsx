"use client";
import dynamic from "next/dynamic";
import { useEffect, use } from "react";
import { useBrainStore } from "@/store/brainStore";
import BrainHUD from "@/components/BrainHUD";

// Canvas uses browser APIs — no SSR
const BrainCanvas = dynamic(() => import("@/components/BrainCanvas"), { ssr: false });

interface Props {
  params: Promise<{ id: string }>;
}

export default function BrainPage({ params }: Props) {
  const { id } = use(params);
  const { nodes, setNodes, setEdges, setIdeaTitle, setAnswer } = useBrainStore();

  const isNew = id === "new";

  useEffect(() => {
    if (isNew) return; // nodes already in store from grill
    async function load() {
      const res = await fetch(`/api/brainstorms/${id}`);
      if (!res.ok) return;
      const data = await res.json();
      setIdeaTitle(data.title ?? "");
      if (data.answers) {
        Object.entries(data.answers).forEach(([k, v]) =>
          setAnswer(k as never, v as never)
        );
      }
      if (data.nodes) setNodes(data.nodes.map((n: Record<string, unknown>) => ({
        ...n,
        vx: 0, vy: 0,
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
  }, [id, isNew, setNodes, setEdges, setIdeaTitle, setAnswer]);

  if (!isNew && nodes.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#555577] text-sm">Loading brain…</p>
      </div>
    );
  }

  return (
    <>
      <BrainCanvas />
      <BrainHUD stormId={isNew ? undefined : id} />
    </>
  );
}
