"use client";
import { create } from "zustand";
import type { BrainNode, BrainEdge, GrillAnswers } from "@/types";

interface BrainStore {
  // Grill Me state
  grillStep: number;
  answers: GrillAnswers;
  ideaTitle: string;

  // Canvas state
  nodes: BrainNode[];
  edges: BrainEdge[];
  selectedNodeId: string | null;
  panX: number;
  panY: number;
  zoom: number;

  // Actions
  setGrillStep: (s: number) => void;
  setAnswer: (key: keyof GrillAnswers, val: string | string[]) => void;
  setIdeaTitle: (t: string) => void;
  setNodes: (n: BrainNode[]) => void;
  setEdges: (e: BrainEdge[]) => void;
  updateNode: (id: string, patch: Partial<BrainNode>) => void;
  addNode: (n: BrainNode) => void;
  addEdge: (e: BrainEdge) => void;
  selectNode: (id: string | null) => void;
  setPan: (x: number, y: number) => void;
  setZoom: (z: number) => void;
  reset: () => void;
}

export const useBrainStore = create<BrainStore>((set) => ({
  grillStep: 0,
  answers: {},
  ideaTitle: "",
  nodes: [],
  edges: [],
  selectedNodeId: null,
  panX: 0,
  panY: 0,
  zoom: 1,

  setGrillStep: (s) => set({ grillStep: s }),
  setAnswer: (key, val) =>
    set((state) => ({ answers: { ...state.answers, [key]: val } })),
  setIdeaTitle: (t) => set({ ideaTitle: t }),
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
  updateNode: (id, patch) =>
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    })),
  addNode: (n) => set((state) => ({ nodes: [...state.nodes, n] })),
  addEdge: (e) => set((state) => ({ edges: [...state.edges, e] })),
  selectNode: (id) => set({ selectedNodeId: id }),
  setPan: (panX, panY) => set({ panX, panY }),
  setZoom: (zoom) => set({ zoom }),
  reset: () =>
    set({
      grillStep: 0,
      answers: {},
      ideaTitle: "",
      nodes: [],
      edges: [],
      selectedNodeId: null,
      panX: 0,
      panY: 0,
      zoom: 1,
    }),
}));
