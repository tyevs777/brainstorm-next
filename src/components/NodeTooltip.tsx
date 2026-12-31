"use client";
import { motion } from "framer-motion";
import type { BrainNode } from "@/types";

interface Props {
  node: BrainNode;
  x: number;
  y: number;
  onEdit: (n: BrainNode) => void;
  onFork: (n: BrainNode) => void;
  onNotes: (n: BrainNode) => void;
  onClose: () => void;
}

export default function NodeTooltip({ node, x, y, onEdit, onFork, onNotes, onClose }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.15 }}
      className="node-tooltip"
      style={{ left: x, top: y, position: "fixed" }}
      onMouseLeave={onClose}
    >
      <p className="text-xs font-semibold text-white truncate max-w-[140px]">{node.label}</p>
      <div className="flex flex-col gap-1">
        <button
          onClick={() => onEdit(node)}
          className="min-h-11 text-left text-xs px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-[#a0a0cc]"
        >
          ✏️ Edit
        </button>
        <button
          onClick={() => onFork(node)}
          className="min-h-11 text-left text-xs px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-[#a0a0cc]"
        >
          🍴 Fork
        </button>
        <button
          onClick={() => onNotes(node)}
          className="min-h-11 text-left text-xs px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-[#a0a0cc]"
        >
          💬 Notes {node.comments.length > 0 && <span className="ml-1 text-pink-400">({node.comments.length})</span>}
        </button>
      </div>
    </motion.div>
  );
}
