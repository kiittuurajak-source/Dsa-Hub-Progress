'use client';
// Interactive flowchart: zoom, pan, fullscreen, Yes/No labels, direction arrows; clicking a node highlights the path that leads to it
// and explains the choices that follow it. Drawn with the engine in lib/javalab/mermaid.ts (no external library).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { ancestorsOf, layoutFlowchart, parseFlowchart } from '@/lib/javalab/mermaid';

export function MermaidDiagram({ src, title, description }: { src: string; title?: string; description?: string }) {
  const flow = useMemo(() => parseFlowchart(src), [src]);
  const L = useMemo(() => layoutFlowchart(flow), [flow]);
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [full, setFull] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  useEffect(() => { if (!full) return; const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setFull(false); } }; window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true); }, [full]);
  const path = useMemo(() => (sel ? ancestorsOf(flow, sel) : null), [sel, flow]);
  const selNode = sel ? L.nodes.find((n) => n.id === sel) : null;
  const choices = sel ? L.edges.filter((e) => e.from === sel).map((e) => ({ label: e.label, to: L.nodes.find((n) => n.id === e.to)?.text || e.to })) : [];
  const zoom = (f: number) => setView((v) => ({ ...v, k: Math.max(0.4, Math.min(2.6, v.k * f)) }));
  return <figure className={`jl-diagram${full ? ' full' : ''}`}>
    <figcaption className="jl-diagram-head">
      <div>{title && <strong>{title}</strong>}{description && <span>{description}</span>}</div>
      <div className="jl-diagram-tools" role="toolbar" aria-label="Diagram controls">
        <button type="button" onClick={() => zoom(1.2)} aria-label="Zoom in"><Plus size={15} /></button>
        <button type="button" onClick={() => zoom(1 / 1.2)} aria-label="Zoom out"><Minus size={15} /></button>
        <button type="button" onClick={() => { setView({ k: 1, x: 0, y: 0 }); setSel(null); }} aria-label="Reset view"><RotateCcw size={14} /></button>
        <button type="button" onClick={() => setFull((f) => !f)} aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}>{full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
      </div>
    </figcaption>
    <div className="jl-diagram-stage"
      onWheel={(e) => { if (e.ctrlKey || e.metaKey || full) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false }; }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.abs(dx) + Math.abs(dy) > 4) { d.moved = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy })); }}   /* the pointer is captured only once a real drag starts, so a plain click still reaches the node */
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <svg viewBox={`0 0 ${L.width} ${L.height}`} width={L.width * view.k} height={L.height * view.k} style={{ transform: `translate(${view.x}px,${view.y}px)` }} role="img" aria-label={title || 'Flowchart'}>
        <defs><marker id="jl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="jl-arrow" /></marker></defs>
        {L.edges.map((e, i) => <g key={i} className={`jl-edge${e.back ? ' back' : ''}${path ? (path.edges.has(i) ? ' on' : ' dim') : ''}`}>
          <path d={e.path} fill="none" markerEnd="url(#jl-arrow)" />
          {e.ll.length > 0 && <g><rect x={e.lx - e.lw / 2} y={e.ly - e.lh / 2} width={e.lw} height={e.lh} rx="8" className="jl-edge-label-bg" />{e.ll.map((l, j) => <text key={j} x={e.lx} y={e.ly - e.lh / 2 + 13 + j * 13} textAnchor="middle" className="jl-edge-label">{l}</text>)}</g>}
        </g>)}
        {L.nodes.map((n) => { const cx = n.x + n.w / 2, cy = n.y + n.h / 2; const state = path ? (path.nodes.has(n.id) ? ' on' : ' dim') : '';
          return <g key={n.id} className={`jl-node ${n.shape}${state}${sel === n.id ? ' sel' : ''}`} tabIndex={0} role="button" aria-label={n.text}
            onClick={() => { if (!drag.current?.moved) setSel((s) => (s === n.id ? null : n.id)); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel((s) => (s === n.id ? null : n.id)); } }}>
            {n.shape === 'decision' ? <polygon points={`${cx},${n.y} ${n.x + n.w},${cy} ${cx},${n.y + n.h} ${n.x},${cy}`} /> : <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={n.shape === 'round' ? n.h / 2 : 9} />}
            {n.lines.map((l, i) => <text key={i} x={cx} y={cy - ((n.lines.length - 1) * 15) / 2 + i * 15} textAnchor="middle" dominantBaseline="central">{l}</text>)}
          </g>; })}
      </svg>
    </div>
    <div className="jl-diagram-note" aria-live="polite">
      {selNode ? <><strong>{selNode.text}</strong>{choices.length ? <ul>{choices.map((c, i) => <li key={i}>{c.label ? <b>{c.label}</b> : null}{c.label ? ' → ' : '→ '}{c.to}</li>)}</ul> : <span> — end of this path.</span>}</> : <span>Drag to move · scroll with Ctrl to zoom · click a box to highlight the path that leads to it.</span>}
    </div>
  </figure>;
}
