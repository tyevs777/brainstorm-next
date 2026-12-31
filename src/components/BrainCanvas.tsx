"use client";
import { useEffect, useRef, useCallback, useState } from "react";
import { useBrainStore } from "@/store/brainStore";
import type { BrainNode, BrainNodePosition } from "@/types";
import { v4 as uuid } from "uuid";
import NodeTooltip from "./NodeTooltip";
import StrandPanel from "./StrandPanel";

const NODE_COLORS: Record<string, string> = {
  core:     "#7c6fff",
  feature:  "#ff6fb0",
  audience: "#6fffd4",
  fork:     "#ffd46f",
  note:     "#6fbaff",
};

const NODE_RADIUS: Record<string, number> = {
  core: 32, feature: 18, audience: 16, fork: 15, note: 14,
};

interface Particle { x: number; y: number; vx: number; vy: number; alpha: number; }
interface CanvasPointer { x: number; y: number; }
interface PinchGesture { distance: number; zoom: number; worldX: number; worldY: number; }
interface DragGesture {
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  nodeId?: string;
  panStart?: { mx: number; my: number; px: number; py: number };
}

export default function BrainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef   = useRef<number>(0);
  const particles = useRef<Particle[]>([]);

  const updateNode = useBrainStore((state) => state.updateNode);
  const updateNodePositions = useBrainStore((state) => state.updateNodePositions);
  const addNode = useBrainStore((state) => state.addNode);
  const addEdge = useBrainStore((state) => state.addEdge);
  const beginHistoryTransaction = useBrainStore((state) => state.beginHistoryTransaction);
  const endHistoryTransaction = useBrainStore((state) => state.endHistoryTransaction);
  const setPan = useBrainStore((state) => state.setPan);
  const setZoom = useBrainStore((state) => state.setZoom);
  const initialState = useBrainStore.getState();
  const nodesRef = useRef(initialState.nodes);
  const edgesRef = useRef(initialState.edges);

  const [hoveredNode, setHoveredNode] = useState<BrainNode | null>(null);
  const hoveredNodeRef = useRef(hoveredNode);
  hoveredNodeRef.current = hoveredNode;
  const [tooltipPos,  setTooltipPos]  = useState({ x: 0, y: 0 });
  const [panelNode,   setPanelNode]   = useState<BrainNode | null>(null);

  const panRef  = useRef({ x: initialState.panX, y: initialState.panY });
  const zoomRef = useRef(initialState.zoom);
  const dragging = useRef<DragGesture | null>(null);
  const activePointers = useRef(new Map<number, CanvasPointer>());
  const pinch = useRef<PinchGesture | null>(null);

  useEffect(() => useBrainStore.subscribe((state, previousState) => {
    if (state.nodes !== previousState.nodes) nodesRef.current = state.nodes;
    if (state.edges !== previousState.edges) edgesRef.current = state.edges;
  }), []);

  /* ── Init particles ── */
  useEffect(() => {
    const W = window.innerWidth, H = window.innerHeight;
    particles.current = Array.from({ length: 60 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      alpha: Math.random() * 0.4 + 0.1,
    }));
  }, []);

  /* ── Physics tick ── */
  const tickPhysics = useCallback(() => {
    const ns = nodesRef.current;
    if (ns.length === 0) return;
    const nodesById = new Map(ns.map((node) => [node.id, node] as const));
    const core = ns.find((node) => node.type === "core");
    const positions: BrainNodePosition[] = [];

    ns.forEach((n) => {
      if (n.type === "core" || n.id === dragging.current?.nodeId) return;
      let fx = 0, fy = 0;

      // Repulsion
      ns.forEach((other) => {
        if (other.id === n.id) return;
        const dx = n.x - other.x, dy = n.y - other.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = 2500 / (dist * dist);
        fx += (dx / dist) * force;
        fy += (dy / dist) * force;
      });

      // Spring toward parent
      const parent = (n.parent_id && nodesById.get(n.parent_id)) ?? core;
      if (parent) {
        const ideal = n.type === "audience" ? 220 : 180;
        const dx = n.x - parent.x, dy = n.y - parent.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const stretch = dist - ideal;
        fx -= (dx / dist) * stretch * 0.03;
        fy -= (dy / dist) * stretch * 0.03;
      }

      const vx = (n.vx + fx * 0.016) * 0.88;
      const vy = (n.vy + fy * 0.016) * 0.88;
      positions.push({ id: n.id, x: n.x + vx, y: n.y + vy, vx, vy });
    });
    updateNodePositions(positions);
  }, [updateNodePositions]);

  /* ── Draw ── */
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const W = canvas.width, H = canvas.height;
    const px = panRef.current.x, py = panRef.current.y, z = zoomRef.current;

    ctx.clearRect(0, 0, W, H);

    // Background gradient
    const bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
    bg.addColorStop(0, "#0f0f24");
    bg.addColorStop(1, "#0a0a18");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Particles
    particles.current.forEach((p) => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(124,111,255,${p.alpha})`;
      ctx.fill();
    });

    ctx.save();
    ctx.translate(W / 2 + px, H / 2 + py);
    ctx.scale(z, z);

    const nodes = nodesRef.current;
    const nodesById = new Map(nodes.map((node) => [node.id, node] as const));

    // Edges
    edgesRef.current.forEach((e) => {
      const a = nodesById.get(e.from);
      const b = nodesById.get(e.to);
      if (!a || !b) return;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 40;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      if (e.dashed) ctx.setLineDash([6, 4]);
      ctx.strokeStyle = `rgba(124,111,255,${e.strength * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Nodes
    nodes.forEach((n) => {
      const r = NODE_RADIUS[n.type] ?? 16;
      const color = NODE_COLORS[n.type] ?? "#7c6fff";
      const isHov = hoveredNode?.id === n.id;

      // Glow
      const glow = ctx.createRadialGradient(n.x, n.y, r * 0.5, n.x, n.y, r * (isHov ? 3.5 : 2.5));
      glow.addColorStop(0, color + "55");
      glow.addColorStop(1, "transparent");
      ctx.beginPath();
      ctx.arc(n.x, n.y, r * (isHov ? 3.5 : 2.5), 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();

      // Circle
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
      ctx.fillStyle = color + "33";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = isHov ? 2.5 : 1.5;
      ctx.stroke();

      // White center dot (core)
      if (n.type === "core") {
        ctx.beginPath();
        ctx.arc(n.x, n.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }

      // Label
      ctx.font = `${n.type === "core" ? "bold " : ""}${n.type === "core" ? 13 : 11}px 'Segoe UI', sans-serif`;
      ctx.fillStyle = isHov ? "#fff" : "#ccccee";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.label, n.x, n.y + r + 12);

      // Comment badge
      if (n.comments.length > 0) {
        ctx.beginPath();
        ctx.arc(n.x + r * 0.7, n.y - r * 0.7, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#ff6fb0";
        ctx.fill();
        ctx.font = "bold 8px sans-serif";
        ctx.fillStyle = "#fff";
        ctx.fillText(String(n.comments.length), n.x + r * 0.7, n.y - r * 0.7);
      }
    });

    ctx.restore();
  }, [hoveredNode]);

  /* ── RAF loop ── */
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      if (frame % 2 === 0) tickPhysics();
      draw();
      frame++;
      animRef.current = requestAnimationFrame(loop);
    };
    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [tickPhysics, draw]);

  /* ── Resize ── */
  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current;
      if (!c) return;
      c.width = window.innerWidth;
      c.height = window.innerHeight;
      if (hoveredNodeRef.current) showNodeTooltip(hoveredNodeRef.current);
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  /* ── Helpers ── */
  function nodeAt(mx: number, my: number, touch = false) {
    const canvas = canvasRef.current!;
    const W = canvas.width, H = canvas.height;
    const cx = (mx - W / 2 - panRef.current.x) / zoomRef.current;
    const cy = (my - H / 2 - panRef.current.y) / zoomRef.current;
    return nodesRef.current.find((n) => {
      const radius = NODE_RADIUS[n.type] ?? 16;
      const r = touch ? Math.max(22, radius + 8) : radius + 4;
      return Math.hypot(n.x - cx, n.y - cy) < r;
    }) ?? null;
  }

  function nodeScreenPos(n: BrainNode) {
    const canvas = canvasRef.current!;
    const W = canvas.width, H = canvas.height;
    return {
      x: n.x * zoomRef.current + W / 2 + panRef.current.x,
      y: n.y * zoomRef.current + H / 2 + panRef.current.y,
    };
  }

  function showNodeTooltip(node: BrainNode) {
    const pos = nodeScreenPos(node);
    const radius = (NODE_RADIUS[node.type] ?? 16) * zoomRef.current;
    const width = 190;
    const height = 160;
    setTooltipPos({
      x: Math.max(8, Math.min(pos.x + radius + 8, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(pos.y - 20, window.innerHeight - height - 8)),
    });
  }

  /* ── Pointer events ── */
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size >= 2) {
      if (dragging.current?.nodeId) endHistoryTransaction();
      dragging.current = null;
      setHoveredNode(null);
      const [first, second] = Array.from(activePointers.current.values());
      const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const canvas = canvasRef.current!;
      const distance = Math.hypot(first.x - second.x, first.y - second.y) || 1;
      pinch.current = {
        distance,
        zoom: zoomRef.current,
        worldX: (midpoint.x - canvas.width / 2 - panRef.current.x) / zoomRef.current,
        worldY: (midpoint.y - canvas.height / 2 - panRef.current.y) / zoomRef.current,
      };
      return;
    }

    const node = nodeAt(e.clientX, e.clientY, e.pointerType === "touch");
    if (node) {
      beginHistoryTransaction();
      dragging.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        nodeId: node.id,
      };
    } else {
      if (e.pointerType === "touch") setHoveredNode(null);
      dragging.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        panStart: { mx: e.clientX, my: e.clientY, px: panRef.current.x, py: panRef.current.y },
      };
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (activePointers.current.has(e.pointerId)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pinch.current && activePointers.current.size >= 2) {
      const [first, second] = Array.from(activePointers.current.values());
      const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const canvas = canvasRef.current!;
      const distance = Math.hypot(first.x - second.x, first.y - second.y);
      const nextZoom = Math.min(3, Math.max(0.3, pinch.current.zoom * distance / pinch.current.distance));
      const nextPanX = midpoint.x - canvas.width / 2 - pinch.current.worldX * nextZoom;
      const nextPanY = midpoint.y - canvas.height / 2 - pinch.current.worldY * nextZoom;
      zoomRef.current = nextZoom;
      panRef.current = { x: nextPanX, y: nextPanY };
      setZoom(nextZoom);
      setPan(nextPanX, nextPanY);
      return;
    }

    const gesture = dragging.current;
    if (gesture?.pointerId === e.pointerId && gesture.nodeId) {
      if (!gesture.moved && Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) < 4) return;
      gesture.moved = true;
      const canvas = canvasRef.current!;
      const W = canvas.width, H = canvas.height;
      const cx = (e.clientX - W / 2 - panRef.current.x) / zoomRef.current;
      const cy = (e.clientY - H / 2 - panRef.current.y) / zoomRef.current;
      updateNode(gesture.nodeId, { x: cx, y: cy, vx: 0, vy: 0 });
    } else if (gesture?.pointerId === e.pointerId && gesture.panStart) {
      gesture.moved = gesture.moved ||
        Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) >= 4;
      const { mx, my, px, py } = gesture.panStart;
      const nx = px + (e.clientX - mx);
      const ny = py + (e.clientY - my);
      panRef.current = { x: nx, y: ny };
      setPan(nx, ny);
    } else if (e.pointerType === "mouse") {
      const node = nodeAt(e.clientX, e.clientY);
      setHoveredNode(node);
      if (node) showNodeTooltip(node);
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>, canceled = false) {
    const gesture = dragging.current;
    if (pinch.current) {
      activePointers.current.delete(e.pointerId);
      if (activePointers.current.size < 2) pinch.current = null;
      dragging.current = null;
      return;
    }
    if (gesture?.pointerId === e.pointerId) {
      if (gesture.nodeId) {
        endHistoryTransaction();
        if (!canceled && e.pointerType === "touch" && !gesture.moved) {
          const node = nodesRef.current.find((candidate) => candidate.id === gesture.nodeId);
          if (node) {
            setHoveredNode(node);
            showNodeTooltip(node);
          }
        }
      }
      dragging.current = null;
    }
    activePointers.current.delete(e.pointerId);
  }

  function onPointerLeave(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.pointerType === "mouse" && !dragging.current && !pinch.current) {
      setHoveredNode(null);
    }
  }

  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    const nz = Math.min(3, Math.max(0.3, zoomRef.current - e.deltaY * 0.001));
    zoomRef.current = nz;
    setZoom(nz);
  }

  /* ── Tooltip actions ── */
  function handleEdit(node: BrainNode) {
    const label = prompt("Rename node:", node.label);
    if (label?.trim()) updateNode(node.id, { label: label.trim() });
    setHoveredNode(null);
  }

  function handleFork(node: BrainNode) {
    const id = uuid();
    beginHistoryTransaction();
    addNode({
      id, label: `${node.label} (fork)`,
      type: "fork",
      x: node.x + 80, y: node.y - 60,
      vx: 0, vy: 0,
      parent_id: node.id,
      comments: [],
    });
    addEdge({ id: uuid(), from: node.id, to: id, strength: 0.8, dashed: true });
    endHistoryTransaction();
    setHoveredNode(null);
  }

  function handleNotes(node: BrainNode) {
    setPanelNode(node);
    setHoveredNode(null);
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        className="fixed inset-0 cursor-crosshair touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(event) => onPointerUp(event, true)}
        onPointerLeave={onPointerLeave}
        onWheel={onWheel}
      />

      {hoveredNode && (
        <NodeTooltip
          node={hoveredNode}
          x={tooltipPos.x}
          y={tooltipPos.y}
          onEdit={handleEdit}
          onFork={handleFork}
          onNotes={handleNotes}
          onClose={() => setHoveredNode(null)}
        />
      )}

      {panelNode && (
        <StrandPanel
          node={panelNode}
          onClose={() => setPanelNode(null)}
        />
      )}
    </>
  );
}
