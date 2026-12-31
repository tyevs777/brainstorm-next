"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BrainNode, BrainEdge, BrainNodePosition, GrillAnswers } from "@/types";

interface GraphSnapshot {
  nodes: BrainNode[];
  edges: BrainEdge[];
}

const HISTORY_LIMIT = 50;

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
  version: number;
  historyPast: GraphSnapshot[];
  historyFuture: GraphSnapshot[];
  historyTransaction: GraphSnapshot | null;
  historyTransactionChanged: boolean;

  // Actions
  setGrillStep: (s: number) => void;
  setAnswer: (key: keyof GrillAnswers, val: string | string[]) => void;
  setIdeaTitle: (t: string) => void;
  setNodes: (n: BrainNode[]) => void;
  setEdges: (e: BrainEdge[]) => void;
  updateNode: (id: string, patch: Partial<BrainNode>) => void;
  updateNodePositions: (positions: BrainNodePosition[]) => void;
  addNode: (n: BrainNode) => void;
  addEdge: (e: BrainEdge) => void;
  beginHistoryTransaction: () => void;
  endHistoryTransaction: () => void;
  undo: () => void;
  redo: () => void;
  selectNode: (id: string | null) => void;
  setPan: (x: number, y: number) => void;
  setZoom: (z: number) => void;
  setVersion: (v: number) => void;
  reset: () => void;
}

export const useBrainStore = create<BrainStore>()(
  persist(
    (set) => ({
      grillStep: 0,
      answers: {},
      ideaTitle: "",
      nodes: [],
      edges: [],
      selectedNodeId: null,
      panX: 0,
      panY: 0,
      zoom: 1,
      version: 1,
      historyPast: [],
      historyFuture: [],
      historyTransaction: null,
      historyTransactionChanged: false,

      setGrillStep: (s) => set({ grillStep: s }),
      setAnswer: (key, val) =>
        set((state) => ({ answers: { ...state.answers, [key]: val } })),
      setIdeaTitle: (t) => set({ ideaTitle: t }),
      setNodes: (nodes) =>
        set({
          nodes,
          historyPast: [],
          historyFuture: [],
          historyTransaction: null,
          historyTransactionChanged: false,
        }),
      setEdges: (edges) =>
        set({
          edges,
          historyPast: [],
          historyFuture: [],
          historyTransaction: null,
          historyTransactionChanged: false,
        }),
      updateNode: (id, patch) =>
        set((state) => {
          if (!state.nodes.some((node) => node.id === id)) return state;
          const history = state.historyTransaction
            ? { historyTransactionChanged: true }
            : {
                historyPast: [
                  ...state.historyPast.slice(-(HISTORY_LIMIT - 1)),
                  { nodes: state.nodes, edges: state.edges },
                ],
                historyFuture: [],
              };
          return {
            ...history,
            nodes: state.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
          };
        }),
      updateNodePositions: (positions) =>
        set((state) => {
          if (positions.length === 0) return state;
          const positionsById = new Map(positions.map((position) => [position.id, position]));
          return {
            nodes: state.nodes.map((node) => {
              const position = positionsById.get(node.id);
              return position
                ? { ...node, x: position.x, y: position.y, vx: position.vx, vy: position.vy }
                : node;
            }),
          };
        }),
      addNode: (node) =>
        set((state) => {
          const history = state.historyTransaction
            ? { historyTransactionChanged: true }
            : {
                historyPast: [
                  ...state.historyPast.slice(-(HISTORY_LIMIT - 1)),
                  { nodes: state.nodes, edges: state.edges },
                ],
                historyFuture: [],
              };
          return { ...history, nodes: [...state.nodes, node] };
        }),
      addEdge: (edge) =>
        set((state) => {
          const history = state.historyTransaction
            ? { historyTransactionChanged: true }
            : {
                historyPast: [
                  ...state.historyPast.slice(-(HISTORY_LIMIT - 1)),
                  { nodes: state.nodes, edges: state.edges },
                ],
                historyFuture: [],
              };
          return { ...history, edges: [...state.edges, edge] };
        }),
      beginHistoryTransaction: () =>
        set((state) => state.historyTransaction ? state : ({
          historyTransaction: { nodes: state.nodes, edges: state.edges },
          historyTransactionChanged: false,
        })),
      endHistoryTransaction: () =>
        set((state) => {
          if (!state.historyTransaction) return state;
          return {
            historyPast: state.historyTransactionChanged
              ? [
                  ...state.historyPast.slice(-(HISTORY_LIMIT - 1)),
                  state.historyTransaction,
                ]
              : state.historyPast,
            historyFuture: state.historyTransactionChanged ? [] : state.historyFuture,
            historyTransaction: null,
            historyTransactionChanged: false,
          };
        }),
      undo: () =>
        set((state) => {
          if (state.historyTransaction || state.historyPast.length === 0) return state;
          const previous = state.historyPast[state.historyPast.length - 1];
          return {
            nodes: previous.nodes,
            edges: previous.edges,
            historyPast: state.historyPast.slice(0, -1),
            historyFuture: [
              { nodes: state.nodes, edges: state.edges },
              ...state.historyFuture,
            ].slice(0, HISTORY_LIMIT),
          };
        }),
      redo: () =>
        set((state) => {
          if (state.historyTransaction || state.historyFuture.length === 0) return state;
          const next = state.historyFuture[0];
          return {
            nodes: next.nodes,
            edges: next.edges,
            historyPast: [
              ...state.historyPast,
              { nodes: state.nodes, edges: state.edges },
            ].slice(-HISTORY_LIMIT),
            historyFuture: state.historyFuture.slice(1),
          };
        }),
      selectNode: (id) => set({ selectedNodeId: id }),
      setPan: (panX, panY) => set({ panX, panY }),
      setZoom: (zoom) => set({ zoom }),
      setVersion: (version) => set({ version }),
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
          version: 1,
          historyPast: [],
          historyFuture: [],
          historyTransaction: null,
          historyTransactionChanged: false,
        }),
    }),
    {
      name: "brainstorm-draft",
      partialize: (state) => ({
        grillStep: state.grillStep,
        answers: state.answers,
        ideaTitle: state.ideaTitle,
        nodes: state.nodes,
        edges: state.edges,
        selectedNodeId: state.selectedNodeId,
        panX: state.panX,
        panY: state.panY,
        zoom: state.zoom,
        version: state.version,
      }),
    }
  )
);
