"use client";
import dynamic from "next/dynamic";
import { useEffect, use, useState } from "react";
import { useRouter } from "next/navigation";
import { useBrainStore } from "@/store/brainStore";
import BrainHUD from "@/components/BrainHUD";

// Canvas uses browser APIs — no SSR
const BrainCanvas = dynamic(() => import("@/components/BrainCanvas"), { ssr: false });

interface Props {
  params: Promise<{ id: string }>;
}

export default function BrainPage({ params }: Props) {
  const { id } = use(params);
  const router = useRouter();
  const hasNodes = useBrainStore((state) => state.nodes.length > 0);
  const setNodes = useBrainStore((state) => state.setNodes);
  const setEdges = useBrainStore((state) => state.setEdges);
  const setIdeaTitle = useBrainStore((state) => state.setIdeaTitle);
  const setAnswer = useBrainStore((state) => state.setAnswer);
  const setVersion = useBrainStore((state) => state.setVersion);
  const [loadError, setLoadError] = useState("");

  const isNew = id === "new";

  useEffect(() => {
    if (isNew) return; // nodes already in store from grill
    async function load() {
      setNodes([]);
      setEdges([]);
      setLoadError("");
      const res = await fetch(`/api/brainstorms/${id}`);
      if (!res.ok) {
        let message = "Unable to load this brainstorm.";
        try {
          const body = await res.json();
          message = body.error || message;
        } catch {}
        setLoadError(message);
        return;
      }
      const data = await res.json();
      setIdeaTitle(data.title ?? "");
      setVersion(typeof data.version === "number" ? data.version : 1);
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
  }, [id, isNew, setNodes, setEdges, setIdeaTitle, setAnswer, setVersion]);

  if (!isNew && !hasNodes) {
    if (loadError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-red-400 text-sm">{loadError}</p>
          <button onClick={() => router.push("/library")} className="text-[#7c6fff] text-sm hover:underline">
            Return to library
          </button>
        </div>
      );
    }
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
