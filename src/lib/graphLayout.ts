import type { BrainNode, BrainEdge, GrillAnswers } from "@/types";
import { v4 as uuid } from "uuid";

export function buildGraphFromAnswers(answers: GrillAnswers, title: string): {
  nodes: BrainNode[];
  edges: BrainEdge[];
} {
  const nodes: BrainNode[] = [];
  const edges: BrainEdge[] = [];

  // Core node
  const coreId = uuid();
  nodes.push({
    id: coreId,
    label: title || answers.ideaType || "My Idea",
    type: "core",
    x: 0, y: 0, vx: 0, vy: 0,
    comments: [],
  });

  const featureCount = answers.features?.length ?? 0;
  const audienceCount = answers.audience?.length ?? 0;
  const total = featureCount + audienceCount;

  answers.features?.forEach((f, i) => {
    const angle = (i / total) * Math.PI * 2;
    const r = 180;
    const id = uuid();
    nodes.push({
      id,
      label: f,
      type: "feature",
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      vx: 0, vy: 0,
      parent_id: coreId,
      comments: [],
    });
    edges.push({ id: uuid(), from: coreId, to: id, strength: 1, dashed: false });
  });

  answers.audience?.forEach((a, i) => {
    const angle = ((featureCount + i) / total) * Math.PI * 2;
    const r = 220;
    const id = uuid();
    nodes.push({
      id,
      label: a,
      type: "audience",
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      vx: 0, vy: 0,
      parent_id: coreId,
      comments: [],
    });
    edges.push({ id: uuid(), from: coreId, to: id, strength: 0.6, dashed: true });
  });

  if (answers.northStar) {
    const angle = Math.PI * 0.5;
    const id = uuid();
    nodes.push({
      id,
      label: `🎯 ${answers.northStar}`,
      type: "note",
      x: Math.cos(angle) * 260,
      y: Math.sin(angle) * 260,
      vx: 0, vy: 0,
      parent_id: coreId,
      comments: [],
    });
    edges.push({ id: uuid(), from: coreId, to: id, strength: 0.4, dashed: true });
  }

  if (answers.constraints?.trim()) {
    const id = uuid();
    nodes.push({
      id,
      label: `⚠️ ${answers.constraints.trim()}`,
      type: "note",
      x: 260,
      y: -260,
      vx: 0,
      vy: 0,
      parent_id: coreId,
      comments: [],
    });
    edges.push({ id: uuid(), from: coreId, to: id, strength: 0.4, dashed: true });
  }

  return { nodes, edges };
}
