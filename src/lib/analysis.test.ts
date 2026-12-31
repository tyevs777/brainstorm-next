import { describe, expect, it } from "vitest";
import { analyzeBrain } from "./analysis";

describe("analyzeBrain", () => {
  it("marks an empty audience as an assumption", () => {
    const analysis = analyzeBrain({});

    expect(analysis.assumptions).toContain(
      "A primary audience has not been chosen yet."
    );
  });

  it("adds constraint and acceptance-criterion guidance", () => {
    const analysis = analyzeBrain({
      constraints: "Must work offline",
    });

    expect(analysis.assumptions.join(" ")).toContain("Must work offline");
    expect(analysis.nextSteps).toContain(
      "Turn each written constraint into an acceptance criterion."
    );
  });

  it("adds payment and account risks for relevant features", () => {
    const analysis = analyzeBrain({
      features: ["auth", "payments"],
      northStar: "revenue",
      timeline: "1month",
    });

    expect(analysis.risks.join(" ")).toContain("Payments require");
    expect(analysis.risks.join(" ")).toContain("Accounts add");
    expect(analysis.nextSteps.join(" ")).toContain("must-have list");
  });

  it("sorts feature priorities by score", () => {
    const analysis = analyzeBrain({
      audience: ["smb"],
      northStar: "revenue",
      features: ["search", "payments", "analytics"],
    });

    expect(analysis.priorities).toHaveLength(3);
    expect(analysis.priorities[0].name).toBe("Payments");
    expect(analysis.priorities[0].score).toBeGreaterThanOrEqual(
      analysis.priorities[1].score
    );
  });
});
