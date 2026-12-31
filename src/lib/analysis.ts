import type { GrillAnswers } from "@/types";

export interface FeaturePriority {
  name: string;
  score: number;
  reason: string;
}

export interface BrainAnalysis {
  assumptions: string[];
  risks: string[];
  opportunities: string[];
  nextSteps: string[];
  priorities: FeaturePriority[];
}

function titleCase(value: string) {
  return value
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function analyzeBrain(answers: GrillAnswers): BrainAnalysis {
  const features = answers.features ?? [];
  const audience = answers.audience ?? [];
  const assumptions: string[] = [];
  const risks: string[] = [];
  const opportunities: string[] = [];
  const nextSteps: string[] = [];

  if (audience.length === 0) {
    assumptions.push("A primary audience has not been chosen yet.");
  } else {
    assumptions.push(
      `The initial audience is ${audience.map(titleCase).join(", ")}; test whether this is one segment or several.`
    );
  }

  if (answers.techLevel) {
    assumptions.push(`The build is expected to use a ${titleCase(answers.techLevel)} approach.`);
  }
  if (answers.northStar) {
    assumptions.push(`The north star is ${titleCase(answers.northStar)}.`);
  }
  if (answers.constraints?.trim()) {
    assumptions.push(`Constraints recorded: ${answers.constraints.trim()}`);
  }

  if (answers.timeline === "asap" || answers.timeline === "1month") {
    risks.push("The launch window is tight, which increases scope and quality risk.");
    nextSteps.push("Create a must-have list and explicitly defer anything not required for launch.");
  } else if (answers.timeline) {
    risks.push("A longer timeline can introduce scope drift.");
  }

  if (answers.techLevel === "ai-heavy") {
    risks.push("AI-heavy builds need cost, latency, evaluation, and fallback plans.");
  }
  if (answers.techLevel === "platform") {
    risks.push("Platform work may require reliability, permissions, and developer-operations planning.");
  }
  if (features.length > 6) {
    risks.push("The feature set is broad; delivery coordination will become a larger risk than individual code.");
  }
  if (features.includes("payments")) {
    risks.push("Payments require compliance, refunds, fraud, tax, and failure-state decisions.");
  }
  if (features.includes("auth")) {
    risks.push("Accounts add recovery, privacy, authorization, and retention requirements.");
  }
  if (features.includes("realtime")) {
    risks.push("Real-time behavior requires synchronization, offline, and conflict-handling rules.");
  }

  if (audience.length > 0) {
    opportunities.push(`Separate user needs for ${audience.map(titleCase).join(", ")} before prioritizing features.`);
  }
  if (answers.northStar === "growth") {
    opportunities.push("Add one measurable acquisition loop and a first activation milestone.");
  } else if (answers.northStar === "revenue") {
    opportunities.push("Validate willingness to pay before expanding the feature surface.");
  } else if (answers.northStar === "delight") {
    opportunities.push("Choose a small number of moments that should feel unusually polished.");
  } else if (answers.northStar === "speed") {
    opportunities.push("Use a vertical slice to prove the quickest complete user journey.");
  } else if (answers.northStar === "scale") {
    opportunities.push("Define load, availability, and cost targets before scaling infrastructure.");
  } else if (answers.northStar === "community") {
    opportunities.push("Identify the first repeatable reason members interact with each other.");
  }

  if (features.length === 0) {
    nextSteps.push("Define the smallest complete user journey and choose 3–5 must-have features.");
  } else {
    nextSteps.push(`Validate the top feature against a real ${audience[0] ? titleCase(audience[0]) : "target"} user.`);
  }
  nextSteps.push("Write down the riskiest assumption and the cheapest test that could disprove it.");
  if (answers.constraints?.trim()) {
    nextSteps.push("Turn each written constraint into an acceptance criterion.");
  }

  const priorities: FeaturePriority[] = features.map((feature, index) => {
    let score = 50 + (features.length - index) * 2;
    if (feature === "auth") score += 12;
    if (feature === "payments") score += answers.northStar === "revenue" ? 18 : 8;
    if (feature === "ai") score += answers.northStar === "growth" ? 12 : 6;
    if (feature === "analytics") score += 10;
    if (feature === "search") score += 8;
    return {
      name: titleCase(feature),
      score: Math.min(score, 100),
      reason:
        feature === "auth" || feature === "payments"
          ? "Foundational or revenue-critical for several core journeys."
          : `Supports the stated ${answers.northStar ? titleCase(answers.northStar) : "north star"} priority.`,
    };
  }).sort((left, right) => right.score - left.score);

  if (risks.length === 0) {
    risks.push("No major risks are identified yet; validate that the current assumptions match real users.");
  }

  return { assumptions, risks, opportunities, nextSteps, priorities };
}
