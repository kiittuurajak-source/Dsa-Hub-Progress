// A small flowchart engine for the Mermaid "flowchart TD" diagrams in the Java DSA Lab data (no external library needed).
// parseFlowchart() reads  A[Text] --> B{Question?}  A -->|label| B  and inline node definitions; layoutFlowchart() places the nodes in layers.
export type FNode = { id: string; text: string; shape: 'box' | 'decision' | 'round' };
export type FEdge = { from: string; to: string; label: string; back?: boolean };
export type Flow = { nodes: FNode[]; edges: FEdge[]; dir: 'TD' | 'LR' };

const NODE = /^\s*([A-Za-z_][\w-]*)\s*(?:\[\[?(.*?)\]?\]|\{\{?(.*?)\}?\}|\(\((.*?)\)\)|\((.*?)\))?\s*/;
function readNode(s: string, nodes: Map<string, FNode>): { id: string; rest: string } | null {
  // node text may contain brackets/parentheses, e.g. A[O(n) if x[i] > 0]; find the matching closer by depth counting
  const m = /^\s*([A-Za-z_][\w-]*)/.exec(s); if (!m) return null;
  const id = m[1]; let rest = s.slice(m[0].length);
  const open = rest[0];
  const closer: Record<string, string> = { '[': ']', '{': '}', '(': ')' };
  if (open && closer[open]) {
    let depth = 0, i = 0, end = -1;
    for (; i < rest.length; i++) {
      const ch = rest[i];
      if (ch === open) depth++;
      else if (ch === closer[open]) { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end > 0) {
      const text = rest.slice(1, end).replace(/^["']|["']$/g, '').replace(/<br\s*\/?>/gi, ' ').trim();
      nodes.set(id, { id, text, shape: open === '{' ? 'decision' : open === '(' ? 'round' : 'box' });
      rest = rest.slice(end + 1);
    }
  }
  if (!nodes.has(id)) nodes.set(id, { id, text: id, shape: 'box' });
  return { id, rest };
}
export function parseFlowchart(src: string): Flow {
  const lines = src.split('\n').map((l) => l.trim()).filter(Boolean);
  const head = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)?/i.exec(lines[0] || '');
  const dir: 'TD' | 'LR' = head && /LR|RL/i.test(head[1] || '') ? 'LR' : 'TD';
  const nodes = new Map<string, FNode>(); const edges: FEdge[] = [];
  for (const line of lines.slice(head ? 1 : 0)) {
    let cur = readNode(line, nodes); if (!cur) continue;
    let rest = cur.rest;
    for (let guard = 0; guard < 20; guard++) {
      const arrow = /^\s*(?:--+>|==+>|-\.+->)(?:\|([^|]*)\|)?/.exec(rest) || /^\s*--\s*([^>-][^>]*?)\s*-->/.exec(rest);
      if (!arrow) break;
      const label = (arrow[1] || '').trim();
      const nxt = readNode(rest.slice(arrow[0].length), nodes); if (!nxt) break;
      edges.push({ from: cur.id, to: nxt.id, label });
      cur = nxt; rest = nxt.rest;
    }
  }
  return { nodes: [...nodes.values()], edges, dir };
}

// ---------- layout ----------
export type PNode = FNode & { x: number; y: number; w: number; h: number; lines: string[]; layer: number };
export type PEdge = FEdge & { path: string; lx: number; ly: number; ll: string[]; lw: number; lh: number };
export type Layout = { nodes: PNode[]; edges: PEdge[]; width: number; height: number };

function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/); const out: string[] = []; let cur = '';
  for (const w of words) { if (!cur) cur = w; else if ((cur + ' ' + w).length <= max) cur += ' ' + w; else { out.push(cur); cur = w; } }
  if (cur) out.push(cur); return out.length ? out : [''];
}
const CHAR_W = 6.6, LINE_H = 15;

export function layoutFlowchart(flow: Flow, opts: { gapX?: number; gapY?: number } = {}): Layout {
  const gapX = opts.gapX ?? 36; const gapY = opts.gapY ?? (flow.edges.some((e) => e.label.length > 14) ? 84 : 64);
  const ids = flow.nodes.map((n) => n.id); const byId = new Map(flow.nodes.map((n) => [n.id, n]));
  // 1. mark back edges (cycles) with a DFS so the rest is a DAG
  const out = new Map<string, FEdge[]>(); ids.forEach((i) => out.set(i, []));
  flow.edges.forEach((e) => out.get(e.from)!.push(e));
  const state = new Map<string, number>(); const edges: FEdge[] = flow.edges.map((e) => ({ ...e }));
  const visit = (id: string) => { state.set(id, 1); for (const e of edges.filter((x) => x.from === id)) { const s = state.get(e.to) || 0; if (s === 1) e.back = true; else if (s === 0) visit(e.to); } state.set(id, 2); };
  const indeg0 = ids.filter((i) => !flow.edges.some((e) => e.to === i));
  [...indeg0, ...ids].forEach((i) => { if (!state.get(i)) visit(i); });
  const dag = edges.filter((e) => !e.back && e.from !== e.to);
  // 2. layers = longest path from a root
  const layer = new Map<string, number>(); ids.forEach((i) => layer.set(i, 0));
  for (let pass = 0; pass < ids.length; pass++) { let ch = false; for (const e of dag) { const l = layer.get(e.from)! + 1; if (l > layer.get(e.to)!) { layer.set(e.to, l); ch = true; } } if (!ch) break; }
  // 3. node sizes
  const sized = new Map<string, PNode>();
  for (const n of flow.nodes) {
    const lines = wrap(n.text, n.shape === 'decision' ? 20 : 26); const tw = Math.max(...lines.map((l) => l.length)) * CHAR_W, th = lines.length * LINE_H;
    const w = n.shape === 'decision' ? tw * 1.45 + 40 : tw + 30, h = n.shape === 'decision' ? th * 1.7 + 26 : th + 18;
    sized.set(n.id, { ...n, x: 0, y: 0, w: Math.max(w, 70), h: Math.max(h, 36), lines, layer: layer.get(n.id)! });
  }
  const maxLayer = Math.max(0, ...[...layer.values()]);
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
  ids.forEach((i) => layers[layer.get(i)!].push(i));
  // 4. order inside layers (barycentre sweeps), then x positions
  const parents = new Map<string, string[]>(); ids.forEach((i) => parents.set(i, []));
  dag.forEach((e) => parents.get(e.to)!.push(e.from));
  const pos = new Map<string, number>(); layers.forEach((l) => l.forEach((id, i) => pos.set(id, i)));
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let li = 1; li < layers.length; li++) {
      layers[li].sort((a, b) => { const ba = avg(parents.get(a)!.map((p) => pos.get(p)!)), bb = avg(parents.get(b)!.map((p) => pos.get(p)!)); return (ba - bb) || (pos.get(a)! - pos.get(b)!); });
      layers[li].forEach((id, i) => pos.set(id, i));
    }
  }
  function avg(a: number[]) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 1e6; }
  const rowW = layers.map((l) => l.reduce((s, id) => s + sized.get(id)!.w, 0) + gapX * Math.max(0, l.length - 1));
  const W = Math.max(...rowW, 120) + 60;
  const layerH = layers.map((l) => Math.max(...l.map((id) => sized.get(id)!.h), 0));
  let y = 30; const ys: number[] = []; layerH.forEach((h) => { ys.push(y); y += h + gapY; });
  const cx = new Map<string, number>();
  layers.forEach((l, li) => { let x = (W - rowW[li]) / 2; l.forEach((id) => { const n = sized.get(id)!; cx.set(id, x + n.w / 2); x += n.w + gapX; }); });
  // 5. pull children towards the mean of their parents (keeps the order, never overlaps)
  for (let it = 0; it < 6; it++) {
    layers.forEach((l, li) => {
      if (li === 0) return;
      const want = l.map((id) => { const p = parents.get(id)!; return p.length ? avg(p.map((q) => cx.get(q)!)) : cx.get(id)!; });
      let prevRight = -Infinity;
      l.forEach((id, i) => { const n = sized.get(id)!; let x = Math.max(want[i], prevRight + gapX + n.w / 2, 30 + n.w / 2); cx.set(id, x); prevRight = x + n.w / 2; });
      // if the row ran out of room to the right, shift it left as a block
      const overflow = prevRight + 30 - W; if (overflow > 0) l.forEach((id) => cx.set(id, cx.get(id)! - overflow));
      let left = 30; l.forEach((id) => { const n = sized.get(id)!; const x = Math.max(cx.get(id)!, left + n.w / 2); cx.set(id, x); left = x + n.w / 2 + gapX; });
    });
  }
  const width = Math.max(W, ...[...cx.entries()].map(([id, x]) => x + sized.get(id)!.w / 2 + 30));
  const nodes = ids.map((id) => { const n = sized.get(id)!; const li = layer.get(id)!; return { ...n, x: cx.get(id)! - n.w / 2, y: ys[li] + (layerH[li] - n.h) / 2 }; });
  const P = new Map(nodes.map((n) => [n.id, n]));
  const pedges: PEdge[] = edges.map((e) => {
    const a = P.get(e.from)!, b = P.get(e.to)!;
    const ll = e.label ? wrap(e.label, 16) : []; const lw = ll.length ? Math.max(...ll.map((l) => l.length)) * 6.2 + 14 : 0; const lh = ll.length ? ll.length * 13 + 8 : 0;
    if (e.back || a.layer >= b.layer) {   // loops back: leave from the side, curve round and re-enter from the side
      const sx = a.x + a.w, sy = a.y + a.h / 2, ex = b.x + b.w, ey = b.y + b.h / 2, bulge = Math.max(sx, ex) + 46;
      return { ...e, path: `M${sx},${sy} C${bulge},${sy} ${bulge},${ey} ${ex},${ey}`, lx: bulge - 6, ly: (sy + ey) / 2, ll, lw, lh };
    }
    const sx = a.x + a.w / 2, sy = a.y + a.h, ex = b.x + b.w / 2, ey = b.y, my = (sy + ey) / 2;
    // the label sits just above the node it leads to, so several branches from one decision never share a spot
    return { ...e, path: `M${sx},${sy} C${sx},${my} ${ex},${my} ${ex},${ey}`, lx: ex, ly: ey - 12 - lh / 2, ll, lw, lh };
  });
  // nudge labels that would still touch each other (same row, overlapping x range) upwards
  const placed: PEdge[] = [];
  for (const e of [...pedges].filter((x) => x.ll.length && !x.back).sort((p, q) => p.lx - q.lx)) {
    for (let guard = 0; guard < 6; guard++) {
      const hit = placed.find((o) => Math.abs(o.lx - e.lx) < (o.lw + e.lw) / 2 + 4 && Math.abs(o.ly - e.ly) < (o.lh + e.lh) / 2 + 2);
      if (!hit) break; e.ly -= (hit.lh + 4);
    }
    placed.push(e);
  }
  const height = y - gapY + 30;
  return { nodes, edges: pedges, width: width + (pedges.some((e) => e.back) ? 60 : 0), height };
}

// nodes that lead to `id` (used to highlight the path that reaches a clicked node)
export function ancestorsOf(flow: Flow, id: string): { nodes: Set<string>; edges: Set<number> } {
  const nodes = new Set<string>([id]); const edges = new Set<number>(); const stack = [id];
  while (stack.length) { const cur = stack.pop()!; flow.edges.forEach((e, i) => { if (e.to === cur && !nodes.has(e.from) || (e.to === cur && nodes.has(e.from) && !edges.has(i))) { edges.add(i); if (!nodes.has(e.from)) { nodes.add(e.from); stack.push(e.from); } } }); }
  return { nodes, edges };
}
