"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useBrainStore } from "@/store/brainStore";
import { supabase } from "@/lib/supabase";

interface Props {
  stormId?: string; // undefined = unsaved "new" brain
}

export default function BrainHUD({ stormId }: Props) {
  const router = useRouter();
  const { nodes, edges, ideaTitle, answers } = useBrainStore();
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"" | "ok" | "err">("");

  async function handleSave() {
    setSaving(true);
    setStatus("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      let id = stormId;

      if (!id) {
        // Create
        const res = await fetch("/api/brainstorms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: ideaTitle || "My Brain", answers }),
        });
        const data = await res.json();
        id = data.id;
      }

      // Save nodes & edges
      await fetch(`/api/brainstorms/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodes, edges }),
      });

      setStatus("ok");
      if (!stormId) router.replace(`/brain/${id}`);
    } catch {
      setStatus("err");
    } finally {
      setSaving(false);
      setTimeout(() => setStatus(""), 2500);
    }
  }

  async function handleShare() {
    if (!stormId) { alert("Save first to get a share link."); return; }
    await fetch(`/api/brainstorms/${stormId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_public: true }),
    });
    const url = `${window.location.origin}/share/${stormId}`;
    await navigator.clipboard.writeText(url);
    alert(`Share link copied!\n${url}`);
  }

  return (
    <div
      className="fixed top-4 right-4 z-30 flex items-center gap-2"
      style={{ filter: "drop-shadow(0 4px 20px rgba(0,0,0,0.5))" }}
    >
      <Link
        href="/library"
        className="hud-btn text-xs px-3 py-2 rounded-xl border transition-colors"
        style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
      >
        ← Library
      </Link>

      <button
        onClick={handleSave}
        disabled={saving}
        className="text-xs px-3 py-2 rounded-xl font-semibold text-white transition-all"
        style={{ background: "linear-gradient(135deg, #7c6fff, #ff6fb0)", opacity: saving ? 0.7 : 1 }}
      >
        {saving ? "⏳" : status === "ok" ? "✅ Saved" : status === "err" ? "❌" : "💾 Save"}
      </button>

      <button
        onClick={handleShare}
        className="text-xs px-3 py-2 rounded-xl border transition-colors"
        style={{ background: "rgba(10,10,24,0.8)", borderColor: "#2a2a4a", color: "#a0a0cc" }}
      >
        🔗 Share
      </button>
    </div>
  );
}
