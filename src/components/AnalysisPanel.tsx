"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { useBrainStore } from "@/store/brainStore";
import { analyzeBrain } from "@/lib/analysis";

interface Props {
  onClose: () => void;
}

export default function AnalysisPanel({ onClose }: Props) {
  const answers = useBrainStore((state) => state.answers);
  const analysis = useMemo(() => analyzeBrain(answers), [answers]);

  return (
    <motion.aside
      initial={{ x: 420 }}
      animate={{ x: 0 }}
      exit={{ x: 420 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="fixed right-0 top-0 z-40 flex h-full w-full max-w-[420px] flex-col border-l border-[#1e1e3f] bg-[#0a0a18]/95 backdrop-blur-xl"
      aria-label="Strategic analysis"
    >
      <header className="flex min-h-16 items-center justify-between border-b border-[#1e1e3f] px-5">
        <div>
          <p className="text-xs text-[#8888aa]">Decision support</p>
          <h2 className="text-lg font-semibold text-white">Brain analysis</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close analysis"
          className="min-h-11 min-w-11 rounded-xl text-xl text-[#8888aa] hover:bg-white/5 hover:text-white"
        >
          ×
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        <section className="mb-6">
          <h3 className="mb-3 text-sm font-semibold text-white">Feature priorities</h3>
          {analysis.priorities.length > 0 ? (
            <div className="space-y-3">
              {analysis.priorities.slice(0, 6).map((item) => (
                <div key={item.name}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-[#ccccee]">{item.name}</span>
                    <span className="text-[#8888aa]">{item.score}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#1a1a2e]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.score}%`, background: "linear-gradient(90deg, #7c6fff, #ff6fb0)" }}
                    />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#8888aa]">{item.reason}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#8888aa]">Choose core features to generate priorities.</p>
          )}
        </section>

        {[
          ["Assumptions", analysis.assumptions, "text-[#6fbaff]"],
          ["Risks", analysis.risks, "text-[#ff9eb8]"],
          ["Opportunities", analysis.opportunities, "text-[#6fffd4]"],
          ["Next steps", analysis.nextSteps, "text-[#ffd46f]"],
        ].map(([title, items, color]) => (
          <section key={title as string} className="mb-6">
            <h3 className="mb-2 text-sm font-semibold text-white">{title as string}</h3>
            <ul className="space-y-2">
              {(items as string[]).map((item) => (
                <li key={item} className="flex gap-2 text-sm leading-relaxed text-[#ccccee]">
                  <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${color as string}`} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </motion.aside>
  );
}
