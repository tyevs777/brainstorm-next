"use client";
import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { useBrainStore } from "@/store/brainStore";
import type { BrainNode } from "@/types";

interface Props {
  node: BrainNode;
  onClose: () => void;
}

export default function StrandPanel({ node, onClose }: Props) {
  const updateNode = useBrainStore((state) => state.updateNode);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [node.comments.length]);

  function addComment() {
    const text = input.trim();
    if (!text) return;
    updateNode(node.id, { comments: [...node.comments, text] });
    setInput("");
  }

  return (
    <motion.div
      initial={{ x: 320 }}
      animate={{ x: 0 }}
      exit={{ x: 320 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="slide-panel open"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#1e1e3f]">
        <div>
          <p className="text-xs text-[#555577] uppercase tracking-wider">Notes for</p>
          <p className="text-sm font-semibold text-white truncate max-w-[200px]">{node.label}</p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close notes"
          className="min-h-11 min-w-11 text-[#555577] hover:text-white text-xl transition-colors"
        >
          ×
        </button>
      </div>

      {/* Comment list */}
      <div ref={listRef} className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-3">
        {node.comments.length === 0 ? (
          <p className="text-xs text-[#555577] text-center mt-10">No notes yet. Add one below.</p>
        ) : (
          node.comments.map((c, i) => (
            <div
              key={i}
              className="text-sm text-[#ccccee] px-3 py-2.5 rounded-xl"
              style={{ background: "#11112a", border: "1px solid #1e1e3f" }}
            >
              {c}
            </div>
          ))
        )}
      </div>

      {/* Input */}
      <div className="px-5 py-4 border-t border-[#1e1e3f] flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addComment()}
          placeholder="Add a note…"
          className="min-h-11 flex-1 px-3 py-2 rounded-xl text-sm outline-none"
          style={{ background: "#11112a", border: "1px solid #2a2a4a", color: "#e8e8ff" }}
        />
        <button
          onClick={addComment}
          aria-label="Add note"
          className="min-h-11 min-w-11 px-3 py-2 rounded-xl text-sm font-semibold text-white transition-all"
          style={{ background: "linear-gradient(135deg, #7c6fff, #ff6fb0)" }}
        >
          ↑
        </button>
      </div>
    </motion.div>
  );
}
