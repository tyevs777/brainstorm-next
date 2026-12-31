"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useBrainStore } from "@/store/brainStore";

interface StormCard {
  id: string;
  title: string;
  answers: Record<string, unknown>;
  created_at: string;
  is_public: boolean;
  nodes: [{ count: number }];
  edges: [{ count: number }];
}

const IDEA_EMOJIS: Record<string, string> = {
  ecommerce: "🛒", saas: "⚙️", mobile: "📱", ai: "🤖",
  community: "👥", content: "🎬", marketplace: "🏪", other: "✨",
};

export default function LibraryPage() {
  const router = useRouter();
  const { reset } = useBrainStore();
  const [storms, setStorms] = useState<StormCard[]>([]);
  const [filtered, setFiltered] = useState<StormCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [sort, setSort] = useState("newest");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      const res = await fetch("/api/brainstorms");
      if (!res.ok) { setError("Failed to load."); setLoading(false); return; }
      const data = await res.json();
      setStorms(data);
      setFiltered(data);
      setLoading(false);
    }
    load();
  }, [router]);

  useEffect(() => {
    let list = [...storms];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((s) =>
        s.title.toLowerCase().includes(q) ||
        JSON.stringify(s.answers).toLowerCase().includes(q)
      );
    }
    if (typeFilter.length > 0) {
      list = list.filter((s) =>
        typeFilter.some((t) => (s.answers.ideaType as string | undefined) === t)
      );
    }
    if (tagFilter.length > 0) {
      list = list.filter((s) => {
        const tags = ((s.answers as Record<string, unknown>).tags as string[] | undefined) ?? [];
        return tagFilter.every((tag) => tags.includes(tag));
      });
    }
    if (sort === "newest") list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    else if (sort === "oldest") list.sort((a, b) => a.created_at.localeCompare(b.created_at));
    else if (sort === "nodes") list.sort((a, b) => (b.nodes?.[0]?.count ?? 0) - (a.nodes?.[0]?.count ?? 0));
    else if (sort === "az") list.sort((a, b) => a.title.localeCompare(b.title));
    setFiltered(list);
  }, [storms, search, typeFilter, tagFilter, sort]);

  function toggleType(t: string) {
    setTypeFilter((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);
  }

  function toggleTag(tag: string) {
    setTagFilter((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  const availableTags = Array.from(
    new Set(
      storms.flatMap((storm) =>
        (((storm.answers as Record<string, unknown>).tags as string[] | undefined) ?? [])
      )
    )
  ).sort();

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this brainstorm?")) return;
    const res = await fetch(`/api/brainstorms/${id}`, { method: "DELETE" });
    if (!res.ok) {
      let message = "Failed to delete.";
      try {
        const body = await res.json();
        message = body.error || message;
      } catch {}
      setError(message);
      return;
    }
    setStorms((prev) => prev.filter((s) => s.id !== id));
  }

  async function handleRename(id: string) {
    if (!editTitle.trim()) { setEditingId(null); return; }
    const res = await fetch(`/api/brainstorms/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: editTitle.trim() }),
    });
    if (!res.ok) {
      let message = "Failed to rename.";
      try {
        const body = await res.json();
        message = body.error || message;
      } catch {}
      setError(message);
      setEditingId(null);
      return;
    }
    setStorms((prev) => prev.map((s) => s.id === id ? { ...s, title: editTitle.trim() } : s));
    setEditingId(null);
  }

  function handleNew() { reset(); router.push("/grill"); }

  return (
    <main className="min-h-screen px-6 py-10 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black glow-text">My Brainstorms</h1>
          <p className="text-sm text-[#555577] mt-1">
            {filtered.length !== storms.length
              ? `${filtered.length} of ${storms.length} shown`
              : `${storms.length} brainstorm${storms.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <button
          onClick={handleNew}
          className="px-4 py-2 rounded-xl font-semibold text-white text-sm"
          style={{ background: "linear-gradient(135deg, #7c6fff, #ff6fb0)" }}
        >
          + New Brain
        </button>
      </div>

      {/* Search + Sort */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="text"
          placeholder="Search…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none"
          style={{ background: "#11112a", border: "1px solid #2a2a4a", color: "#e8e8ff" }}
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-4 py-2.5 rounded-xl text-sm outline-none appearance-none"
          style={{ background: "#11112a", border: "1px solid #2a2a4a", color: "#a0a0cc" }}
        >
          <option value="newest">↓ Newest</option>
          <option value="oldest">↑ Oldest</option>
          <option value="nodes">⬡ Most nodes</option>
          <option value="az">A → Z</option>
        </select>
      </div>

      {/* Type filter chips */}
      <div className="flex flex-wrap gap-2 mb-6">
        {Object.entries(IDEA_EMOJIS).map(([type, emoji]) => (
          <button
            key={type}
            onClick={() => toggleType(type)}
            className={`chip text-xs ${typeFilter.includes(type) ? "selected" : ""}`}
          >
            {emoji} {type}
          </button>
        ))}
      </div>

      {availableTags.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2" aria-label="Tag filters">
          {availableTags.map((tag) => (
            <button
              type="button"
              key={tag}
              onClick={() => toggleTag(tag)}
              className={`chip text-xs ${tagFilter.includes(tag) ? "selected" : ""}`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {loading && <p className="text-[#555577] text-sm">Loading…</p>}
      {error && <p className="text-red-400 text-sm">{error}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence>
          {filtered.map((s) => (
            <motion.div
              key={s.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative group rounded-2xl p-4 cursor-pointer transition-all"
              style={{
                background: "#11112a",
                border: "1px solid #1e1e3f",
              }}
              onClick={() => router.push(`/brain/${s.id}`)}
              whileHover={{ borderColor: "#7c6fff", boxShadow: "0 0 20px rgba(124,111,255,0.1)" }}
            >
              {/* Emoji + title */}
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl">
                  {IDEA_EMOJIS[(s.answers.ideaType as string | undefined) ?? ""] ?? "✨"}
                </span>
                <div className="flex-1 min-w-0">
                  {editingId === s.id ? (
                    <input
                      autoFocus
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={() => handleRename(s.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(s.id);
                        if (e.key === "Escape") setEditingId(null);
                        e.stopPropagation();
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full text-sm font-semibold outline-none px-1 rounded"
                      style={{ background: "#0a0a18", color: "#fff", border: "1px solid #7c6fff" }}
                    />
                  ) : (
                    <p
                      className="text-sm font-semibold text-white truncate cursor-text hover:text-[#7c6fff] transition-colors"
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(s.id);
                        setEditTitle(s.title);
                      }}
                      title="Double-click to rename"
                    >
                      {s.title}
                    </p>
                  )}
                  <p className="text-xs text-[#555577] mt-0.5">
                    {new Date(s.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Counts */}
              <div className="flex items-center gap-3 text-xs text-[#555577] mb-3">
                <span>⬡ {s.nodes?.[0]?.count ?? 0} nodes</span>
                <span>⟷ {s.edges?.[0]?.count ?? 0} edges</span>
                {s.is_public && <span className="text-teal-500">🔗 Public</span>}
              </div>

              {/* Feature tags */}
              <div className="flex flex-wrap gap-1">
                {((s.answers.features ?? []) as string[]).slice(0, 3).map((f) => (
                  <span key={f} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(255,111,176,0.1)", color: "#ff6fb0" }}>
                    {f}
                  </span>
                ))}
                {((s.answers.audience ?? []) as string[]).slice(0, 2).map((a) => (
                  <span key={a} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(111,255,212,0.1)", color: "#6fffd4" }}>
                    {a}
                  </span>
                ))}
              </div>

              {/* Delete button */}
              <button
                onClick={(e) => handleDelete(s.id, e)}
                className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-[#555577] hover:text-red-400 transition-all text-lg"
              >
                🗑
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {!loading && filtered.length === 0 && (
        <div className="text-center py-20">
          <p className="text-4xl mb-4">🧠</p>
          <p className="text-[#555577] text-sm">
            {storms.length > 0 ? "No results match your search." : "No brainstorms yet."}
          </p>
          {storms.length === 0 && (
            <button onClick={handleNew} className="mt-4 text-[#7c6fff] hover:underline text-sm">
              Start your first one →
            </button>
          )}
        </div>
      )}

      <div className="mt-10 text-center">
        <Link href="/" className="text-xs text-[#444466] hover:text-[#8888aa]">← Home</Link>
      </div>
    </main>
  );
}
