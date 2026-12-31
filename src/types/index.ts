export type NodeType = "core" | "feature" | "audience" | "fork" | "note";

export interface BrainNode {
  id: string;
  label: string;
  type: NodeType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  parent_id?: string | null;
  comments: string[];
  data?: Record<string, unknown>;
}

export type BrainNodePosition = Pick<BrainNode, "id" | "x" | "y" | "vx" | "vy">;

export interface BrainEdge {
  id: string;
  from: string;
  to: string;
  strength: number;
  dashed: boolean;
}

export interface Brainstorm {
  id: string;
  user_id: string;
  title: string;
  answers: GrillAnswers;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  nodes?: BrainNode[];
  edges?: BrainEdge[];
}

export interface GrillAnswers {
  ideaType?: string;
  audience?: string[];
  techLevel?: string;
  features?: string[];
  timeline?: string;
  northStar?: string;
  constraints?: string;
  tags?: string[];
}

export interface QuestionOption {
  value: string;
  label: string;
  emoji?: string;
}

export interface GrillQuestion {
  id: number;
  step: number;
  question: string;
  subtext?: string;
  inputType: "chip-single" | "chip-multi" | "radio-card" | "dropdown";
  key: keyof GrillAnswers;
  options: QuestionOption[];
}
