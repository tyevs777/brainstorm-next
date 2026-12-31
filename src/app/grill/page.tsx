"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { GRILL_QUESTIONS } from "@/lib/questions";
import { useBrainStore } from "@/store/brainStore";
import { buildGraphFromAnswers } from "@/lib/graphLayout";
import type { GrillAnswers } from "@/types";

export default function GrillPage() {
  const router = useRouter();
  const {
    answers,
    setAnswer,
    setIdeaTitle,
    ideaTitle,
    setNodes,
    setEdges,
    grillStep,
    setGrillStep,
  } = useBrainStore();
  const [step, setStep] = useState(grillStep); // 0 = title input, 1-6 = questions
  const [direction, setDirection] = useState(1);

  const q = GRILL_QUESTIONS[step - 1];
  const totalSteps = GRILL_QUESTIONS.length + 1; // includes title step

  function next() {
    if (step < totalSteps - 1) {
      setDirection(1);
      const nextStep = step + 1;
      setStep(nextStep);
      setGrillStep(nextStep);
    } else {
      finish();
    }
  }

  function back() {
    if (step > 0) {
      setDirection(-1);
      const nextStep = step - 1;
      setStep(nextStep);
      setGrillStep(nextStep);
    } else {
      router.push("/");
    }
  }

  function finish() {
    const { nodes, edges } = buildGraphFromAnswers(answers, ideaTitle);
    setNodes(nodes);
    setEdges(edges);
    router.push("/brain/new");
  }

  function toggleChip(key: keyof GrillAnswers, val: string) {
    const cur = (answers[key] as string[] | undefined) ?? [];
    const next = cur.includes(val) ? cur.filter((v) => v !== val) : [...cur, val];
    setAnswer(key, next);
  }

  function canContinue() {
    if (step === 0) return ideaTitle.trim().length > 0;
    const q = GRILL_QUESTIONS[step - 1];
    const val = answers[q.key];
    if (!val) return false;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  }

  const progress = (step / (totalSteps - 1)) * 100;
  const templates = [
    {
      label: "SaaS",
      emoji: "⚙️",
      title: "New SaaS product",
      answers: {
        ideaType: "saas",
        audience: ["smb", "teams"],
        techLevel: "fullstack",
        features: ["auth", "analytics", "payments"],
        northStar: "revenue",
      } as Partial<GrillAnswers>,
    },
    {
      label: "Community",
      emoji: "👥",
      title: "New community",
      answers: {
        ideaType: "community",
        audience: ["creators", "teams"],
        techLevel: "fullstack",
        features: ["auth", "chat", "notifications"],
        northStar: "community",
      } as Partial<GrillAnswers>,
    },
    {
      label: "Commerce",
      emoji: "🛒",
      title: "New ecommerce idea",
      answers: {
        ideaType: "ecommerce",
        audience: ["consumers"],
        techLevel: "fullstack",
        features: ["payments", "search", "analytics"],
        northStar: "revenue",
      } as Partial<GrillAnswers>,
    },
  ];

  function startTemplate(template: (typeof templates)[number]) {
    setIdeaTitle(template.title);
    Object.entries(template.answers).forEach(([key, value]) =>
      setAnswer(key as keyof GrillAnswers, value as string | string[])
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      {/* Progress bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-[#1a1a2e] z-10">
        <motion.div
          className="h-full"
          style={{ background: "linear-gradient(90deg, #7c6fff, #ff6fb0)" }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      <div className="w-full max-w-xl">
        {/* Step counter */}
        <div className="flex items-center justify-between mb-8">
          <button onClick={back} className="text-[#555577] hover:text-[#8888aa] text-sm transition-colors">
            ← Back
          </button>
          <span className="text-xs text-[#555577]">
            {step} of {totalSteps - 1}
          </span>
        </div>

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            initial={{ opacity: 0, x: direction * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -40 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col gap-6"
          >
            {step === 0 ? (
              /* Title input step */
              <div className="flex flex-col gap-4">
                <div className="text-3xl">💡</div>
                <h2 className="text-2xl font-bold text-white">What are you thinking about?</h2>
                <p className="text-[#8888aa] text-sm">Give your brainstorm a name — it can be rough</p>
                <input
                  type="text"
                  placeholder="e.g. Building a new ecommerce site"
                  value={ideaTitle}
                  onChange={(e) => setIdeaTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && canContinue() && next()}
                  autoFocus
                  className="w-full px-4 py-4 rounded-xl text-lg outline-none transition-all"
                  style={{
                    background: "#11112a",
                    border: "1px solid #2a2a4a",
                    color: "#e8e8ff",
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  {templates.map((template) => (
                    <button
                      type="button"
                      key={template.label}
                      onClick={() => startTemplate(template)}
                      className="chip text-xs"
                    >
                      <span>{template.emoji}</span>
                      {template.label} template
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex flex-col gap-2">
                  <span className="text-sm font-medium text-white">Constraints or must-avoid areas <span className="text-[#555577]">(optional)</span></span>
                  <textarea
                    value={answers.constraints ?? ""}
                    onChange={(event) => setAnswer("constraints", event.target.value)}
                    placeholder="e.g. No subscriptions, must work offline, avoid collecting personal data"
                    rows={3}
                    className="w-full resize-none px-4 py-3 rounded-xl text-sm outline-none"
                    style={{
                      background: "#11112a",
                      border: "1px solid #2a2a4a",
                      color: "#e8e8ff",
                    }}
                  />
                </label>
                <label className="mt-2 flex flex-col gap-2">
                  <span className="text-sm font-medium text-white">Tags <span className="text-[#555577]">(optional)</span></span>
                  <input
                    value={(answers.tags ?? []).join(", ")}
                    onChange={(event) =>
                      setAnswer(
                        "tags",
                        event.target.value
                          .split(",")
                          .map((tag) => tag.trim())
                          .filter(Boolean)
                      )
                    }
                    placeholder="growth, mobile, b2b"
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                    style={{
                      background: "#11112a",
                      border: "1px solid #2a2a4a",
                      color: "#e8e8ff",
                    }}
                  />
                </label>
              </div>
            ) : (
              /* Grill question steps */
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="text-2xl font-bold text-white">{q.question}</h2>
                  {q.subtext && <p className="text-[#8888aa] text-sm mt-1">{q.subtext}</p>}
                </div>

                {/* Chip single */}
                {q.inputType === "chip-single" && (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setAnswer(q.key, opt.value)}
                        className={`chip ${answers[q.key] === opt.value ? "selected" : ""}`}
                      >
                        {opt.emoji && <span>{opt.emoji}</span>}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Chip multi */}
                {q.inputType === "chip-multi" && (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const sel = ((answers[q.key] as string[] | undefined) ?? []).includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          onClick={() => toggleChip(q.key, opt.value)}
                          className={`chip ${sel ? "selected" : ""}`}
                        >
                          {opt.emoji && <span>{opt.emoji}</span>}
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Radio cards */}
                {q.inputType === "radio-card" && (
                  <div className="grid grid-cols-2 gap-3">
                    {q.options.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setAnswer(q.key, opt.value)}
                        className={`radio-card ${answers[q.key] === opt.value ? "selected" : ""}`}
                      >
                        {opt.emoji && <span className="text-2xl">{opt.emoji}</span>}
                        <span className="text-sm font-medium text-white">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Dropdown */}
                {q.inputType === "dropdown" && (
                  <select
                    value={(answers[q.key] as string | undefined) ?? ""}
                    onChange={(e) => setAnswer(q.key, e.target.value)}
                    className="w-full px-4 py-3 rounded-xl text-sm outline-none appearance-none"
                    style={{
                      background: "#11112a",
                      border: "1px solid #2a2a4a",
                      color: "#e8e8ff",
                    }}
                  >
                    <option value="" disabled>Choose one…</option>
                    {q.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Continue button */}
            <motion.button
              onClick={next}
              disabled={!canContinue()}
              whileTap={{ scale: 0.97 }}
              className="w-full py-3.5 rounded-xl font-semibold text-white mt-2 transition-all"
              style={{
                background: canContinue()
                  ? "linear-gradient(135deg, #7c6fff, #ff6fb0)"
                  : "#1a1a2e",
                color: canContinue() ? "#fff" : "#555577",
                boxShadow: canContinue() ? "0 0 20px rgba(124,111,255,0.3)" : "none",
              }}
            >
              {step === totalSteps - 1 ? "Build My Brain 🧠" : "Continue →"}
            </motion.button>
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
