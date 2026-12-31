"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useBrainStore } from "@/store/brainStore";
import { supabase } from "@/lib/supabase";
import AnalysisPanel from "./AnalysisPanel";
import CollaborationPanel from "./CollaborationPanel";

interface Props {
  stormId?: string; // undefined = unsaved "new" brain
}

export default function BrainHUD({ stormId }: Props) {
  const router = useRouter();
  const canUndo = useBrainStore((state) => state.historyPast.length > 0);
  const canRedo = useBrainStore((state) => state.historyFuture.length > 0);
  const undo = useBrainStore((state) => state.undo);
  const redo = useBrainStore((state) => state.redo);
  const [savedId, setSavedId] = useState<string | undefined>(stormId);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"" | "ok" | "err">("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportStatus, setExportStatus] = useState<"" | "ok" | "err">("");
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [collaborationOpen, setCollaborationOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setExportOpen(false);
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [redo, undo]);

  async function readError(res: Response) {
    try {
      const body = await res.json();
      return body.error || `Request failed (${res.status})`;
    } catch {
      return `Request failed (${res.status})`;
    }
  }

  async function handleSave() {
    const draft = useBrainStore.getState();
    setSaving(true);
    setStatus("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      let id = savedId;

      if (!id) {
        // Create
        const res = await fetch("/api/brainstorms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: draft.ideaTitle || "My Brain", answers: draft.answers }),
        });
        if (!res.ok) throw new Error(await readError(res));
        const data = await res.json();
        id = data.id;
        if (!id) throw new Error("The server did not return a brainstorm ID.");
        setSavedId(id);
        if (typeof data.version === "number") useBrainStore.getState().setVersion(data.version);
      }

      // Save nodes & edges
      const res = await fetch(`/api/brainstorms/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodes: draft.nodes,
          edges: draft.edges,
          expected_version: draft.version,
        }),
      });
      if (!res.ok) throw new Error(await readError(res));
      const saved = await res.json();
      if (typeof saved.version === "number") useBrainStore.getState().setVersion(saved.version);

      setStatus("ok");
      if (!stormId) router.replace(`/brain/${id}`);
    } catch (error) {
      console.error(error);
      setStatus("err");
    } finally {
      setSaving(false);
      setTimeout(() => setStatus(""), 2500);
    }
  }

  async function handleShare() {
    if (!savedId) { alert("Save first to get a share link."); return; }
    const res = await fetch(`/api/brainstorms/${savedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_public: true }),
    });
    if (!res.ok) {
      alert(await readError(res));
      return;
    }
    const url = `${window.location.origin}/share/${savedId}`;
    await navigator.clipboard.writeText(url);
    alert(`Share link copied!\n${url}`);
  }

  function getExportName() {
    const title = useBrainStore.getState().ideaTitle || "brainstorm";
    const slug = title
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .toLowerCase()
      .slice(0, 80);
    return slug || "brainstorm";
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleExportJson() {
    try {
      const state = useBrainStore.getState();
      const payload = {
        schema: "brainstorm-next/graph/v1",
        exportedAt: new Date().toISOString(),
        title: state.ideaTitle,
        answers: state.answers,
        nodes: state.nodes,
        edges: state.edges,
      };
      downloadBlob(
        new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }),
        `${getExportName()}.json`
      );
      setExportStatus("ok");
    } catch (error) {
      console.error(error);
      setExportStatus("err");
    } finally {
      setExportOpen(false);
      setTimeout(() => setExportStatus(""), 2500);
    }
  }

  async function handleExportPng() {
    try {
      const canvas = document.querySelector("canvas");
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Canvas is not available.");
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("PNG export failed."));
        }, "image/png");
      });
      downloadBlob(blob, `${getExportName()}.png`);
      setExportStatus("ok");
    } catch (error) {
      console.error(error);
      setExportStatus("err");
    } finally {
      setExportOpen(false);
      setTimeout(() => setExportStatus(""), 2500);
    }
  }

  return (
    <>
    <div
      className="fixed top-4 right-4 z-30 flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-end gap-1.5 sm:gap-2"
      style={{ filter: "drop-shadow(0 4px 20px rgba(0,0,0,0.5))" }}
    >
      <Link
        href="/library"
        className="hud-btn min-h-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors"
        style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
      >
        ← Library
      </Link>

      <button
        type="button"
        onClick={undo}
        disabled={!canUndo}
        aria-label="Undo last canvas change"
        aria-keyshortcuts="Control+Z Meta+Z"
        title="Undo (Ctrl+Z / ⌘Z)"
        className="hud-btn min-h-11 min-w-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c6fff] disabled:cursor-not-allowed disabled:opacity-40"
        style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
      >
        <span aria-hidden="true">↶</span><span className="hidden sm:inline">Undo</span>
      </button>
      <button
        type="button"
        onClick={redo}
        disabled={!canRedo}
        aria-label="Redo last canvas change"
        aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
        title="Redo (Ctrl+Shift+Z / ⌘⇧Z)"
        className="hud-btn min-h-11 min-w-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c6fff] disabled:cursor-not-allowed disabled:opacity-40"
        style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
      >
        <span aria-hidden="true">↷</span><span className="hidden sm:inline">Redo</span>
      </button>

      <button
        onClick={handleSave}
        disabled={saving}
        className="min-h-11 text-xs px-2 sm:px-3 py-2 rounded-xl font-semibold text-white transition-all"
        style={{ background: "linear-gradient(135deg, #7c6fff, #ff6fb0)", opacity: saving ? 0.7 : 1 }}
      >
        {saving ? "⏳" : status === "ok" ? "✅ Saved" : status === "err" ? "❌" : "💾 Save"}
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setExportOpen((open) => !open)}
          aria-expanded={exportOpen}
          aria-haspopup="menu"
          className="min-h-11 min-w-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors"
          style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
        >
          {exportStatus === "ok" ? "✅" : exportStatus === "err" ? "❌" : "⇩"}<span className="hidden sm:inline"> Export</span>
        </button>
        {exportOpen && (
          <div
            role="menu"
            aria-label="Export options"
            className="absolute right-0 top-[calc(100%+8px)] w-44 overflow-hidden rounded-xl p-1.5 shadow-2xl"
            style={{ background: "rgba(17,17,42,0.98)", border: "1px solid #2a2a4a" }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleExportPng}
              className="min-h-11 w-full rounded-lg px-3 text-left text-xs text-[#ccccee] hover:bg-white/10"
            >
              PNG image
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleExportJson}
              className="min-h-11 w-full rounded-lg px-3 text-left text-xs text-[#ccccee] hover:bg-white/10"
            >
              JSON graph
            </button>
          </div>
        )}
      </div>

      <button
        onClick={handleShare}
        className="min-h-11 min-w-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors"
        style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
      >
        🔗<span className="hidden sm:inline"> Share</span>
      </button>

      <button
        type="button"
        onClick={() => setAnalysisOpen(true)}
        className="min-h-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors"
        style={{ background: "rgba(17,17,42,0.9)", borderColor: "#2a2a4a", color: "#ccccee" }}
      >
        <span aria-hidden="true">✦</span><span className="hidden sm:inline"> Analysis</span>
      </button>

      <button
        type="button"
        onClick={() => setCollaborationOpen(true)}
        disabled={!savedId}
        className="min-h-11 text-xs px-2 sm:px-3 py-2 rounded-xl border transition-colors disabled:cursor-not-allowed disabled:opacity-40"
        style={{ background: "rgba(17,17,42,0.9)", borderColor: "#2a2a4a", color: "#ccccee" }}
      >
        <span aria-hidden="true">◎</span><span className="hidden sm:inline"> Collaborate</span>
      </button>
    </div>
    {analysisOpen && <AnalysisPanel onClose={() => setAnalysisOpen(false)} />}
    {collaborationOpen && savedId && (
      <CollaborationPanel
        stormId={savedId}
        onClose={() => setCollaborationOpen(false)}
      />
    )}
    </>
  );
}
