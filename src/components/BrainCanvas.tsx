"use client";
import { useEffect, useRef, useCallback, useState } from "react";
import { useBrainStore } from "@/store/brainStore";
import type { BrainNode } from "@/types";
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

export default function BrainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef   = useRef<number>(0);
  const particles = useRef<Particle[]>([]);

  const { nodes, edges, updateNode, addNode, addEdge, panX, panY, zoom, setPan, setZoom } = useBrainStore();
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  const [hoveredNode, setHoveredNode] = useState<BrainNode | null>(null);
  const [tooltipPos,  setTooltipPos]  = useState({ x: 0, y: 0 });
  const [panelNode,   setPanelNode]   = useState<BrainNode | null>(null);

  const panRef  = useRef({ x: panX, y: panY });
  const zoomRef = useRef(zoom);
  const dragging = useRef<{ nodeId?: string; panStart?: { mx: number; my: number; px: number; py: number } } | null>(null);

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

    ns.forEach((n) => {
      if (n.type === "core") return;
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
      const parent = ns.find((p) => p.id === n.parent_id) ?? ns.find((p) => p.type === "core");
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
      updateNode(n.id, { x: n.x + vx, y: n.y + vy, vx, vy });
    });
  }, [updateNode]);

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

    // Edges
    edgesRef.current.forEach((e) => {
      const a = nodesRef.current.find((n) => n.id === e.from);
      const b = nodesRef.current.find((n) => n.id === e.to);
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
    nodesRef.current.forEach((n) => {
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
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  /* ── Helpers ── */
  function nodeAt(mx: number, my: number) {
    const canvas = canvasRef.current!;
    const W = canvas.width, H = canvas.height;
    const cx = (mx - W / 2 - panRef.current.x) / zoomRef.current;
    const cy = (my - H / 2 - panRef.current.y) / zoomRef.current;
    return nodesRef.current.find((n) => {
      const r = (NODE_RADIUS[n.type] ?? 16) + 4;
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

  /* ── Mouse events ── */
  function onMouseDown(e: React.MouseEvent) {
    const node = nodeAt(e.clientX, e.clientY);
    if (node) {
      dragging.current = { nodeId: node.id };
    } else {
      dragging.current = { panStart: { mx: e.clientX, my: e.clientY, px: panRef.current.x, py: panRef.current.y } };
    }
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!dragging.current) {
      const node = nodeAt(e.clientX, e.clientY);
      setHoveredNode(node);
      if (node) {
        const pos = nodeScreenPos(node);
        const r = (NODE_RADIUS[node.type] ?? 16) * zoomRef.current;
        setTooltipPos({ x: pos.x + r + 8, y: pos.y - 20 });
      }
      return;
    }

    if (dragging.current.nodeId) {
      const canvas = canvasRef.current!;
      const W = canvas.width, H = canvas.height;
      const cx = (e.clientX - W / 2 - panRef.current.x) / zoomRef.current;
      const cy = (e.clientY - H / 2 - panRef.current.y) / zoomRef.current;
      updateNode(dragging.current.nodeId, { x: cx, y: cy, vx: 0, vy: 0 });
    } else if (dragging.current.panStart) {
      const { mx, my, px, py } = dragging.current.panStart;
      const nx = px + (e.clientX - mx);
      const ny = py + (e.clientY - my);
      panRef.current = { x: nx, y: ny };
      setPan(nx, ny);
    }
  }

  function onMouseUp() { dragging.current = null; }

  function onMouseLeave() {
    dragging.current = null;
    setHoveredNode(null);
  }

  function onWheel(e: React.WheelEvent) {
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
    addNode({
      id, label: `${node.label} (fork)`,
      type: "fork",
      x: node.x + 80, y: node.y - 60,
      vx: 0, vy: 0,
      parent_id: node.id,
      comments: [],
    });
    addEdge({ id: uuid(), from: node.id, to: id, strength: 0.8, dashed: true });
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
        className="fixed inset-0 cursor-crosshair"
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseLeave}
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
