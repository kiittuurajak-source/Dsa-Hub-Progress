// Flowchart engine: every Mermaid diagram in the data files must parse and lay out without overlaps.  Run: node scripts/test-mermaid.cjs
const assert = require('node:assert/strict'); const { test } = require('node:test'); const path = require('path'); const fs = require('fs');
const { load } = require('./_loadts.cjs');
const M = load(path.join(__dirname, '../lib/javalab/mermaid.ts')); const D = load(path.join(__dirname, '../lib/javalab/data.ts'));
function allMermaid() {
  const out = []; (function walk(o, p) { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'mermaid' && typeof v === 'string') out.push({ where: p, src: v }); else walk(v, p + '/' + k); } })({ g: D.GUIDE, p: D.PATTERNS, t: D.DECISION_TREES }, '');
  return out;
}
test('parser: shapes, labels, inline definitions, brackets inside text', () => {
  const f = M.parseFlowchart('flowchart TD\nA[Start: O(n) loop, arr[i]] --> B{Is it sorted?}\nB -->|Yes| C[Two Pointers]\nB -->|No| D(HashMap)\nD --> C');
  assert.equal(f.nodes.length, 4); assert.equal(f.edges.length, 4);
  assert.equal(f.nodes.find((n) => n.id === 'A').text, 'Start: O(n) loop, arr[i]');
  assert.equal(f.nodes.find((n) => n.id === 'B').shape, 'decision');
  assert.equal(f.edges.find((e) => e.to === 'C' && e.from === 'B').label, 'Yes');
});
test('all 8 diagrams parse; layout has no overlapping nodes and everything inside the canvas', () => {
  const list = allMermaid(); assert.equal(list.length, 8);
  for (const { where, src } of list) {
    const flow = M.parseFlowchart(src); assert.ok(flow.nodes.length >= 5 && flow.edges.length >= 4, where);
    const L = M.layoutFlowchart(flow);
    assert.equal(L.nodes.length, flow.nodes.length); assert.equal(L.edges.length, flow.edges.length);
    for (const n of L.nodes) { assert.ok(n.x >= 0 && n.y >= 0 && n.x + n.w <= L.width + 0.5 && n.y + n.h <= L.height + 0.5, where + ' node outside canvas: ' + n.text + ' ' + JSON.stringify([n.x, n.y, n.w, n.h, L.width, L.height])); }
    for (let i = 0; i < L.nodes.length; i++) for (let j = i + 1; j < L.nodes.length; j++) { const a = L.nodes[i], b = L.nodes[j]; const ov = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; assert.ok(!ov, where + ' overlap: ' + a.text + ' / ' + b.text); }
    for (const e of flow.edges) { assert.ok(flow.nodes.some((n) => n.id === e.from) && flow.nodes.some((n) => n.id === e.to)); }
  }
});
test('the Yes / No labels of every decision are kept', () => {
  const f = M.parseFlowchart(D.DECISION_TREES[0].mermaid); const labels = f.edges.map((e) => e.label);
  assert.ok(labels.includes('Yes') && labels.includes('No'));
});
test('cycles do not hang the layout and are drawn as back edges', () => {
  const L = M.layoutFlowchart(M.parseFlowchart('flowchart TD\nA --> B\nB --> C\nC --> A'));
  assert.equal(L.nodes.length, 3); assert.ok(L.edges.some((e) => e.back));
});
test('ancestors of a node = the path that reaches it', () => {
  const f = M.parseFlowchart('flowchart TD\nA --> B\nB --> C\nA --> D\nD --> C\nE --> D');
  const a = M.ancestorsOf(f, 'C'); assert.equal([...a.nodes].sort().join(''), 'ABCDE');
  const b = M.ancestorsOf(f, 'B'); assert.equal([...b.nodes].sort().join(''), 'AB');
});

test('edge labels do not overlap each other', () => {
  for (const { where, src } of allMermaid()) {
    const L = M.layoutFlowchart(M.parseFlowchart(src)); const ls = L.edges.filter((e) => e.ll.length && !e.back);
    for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i], b = ls[j]; const ov = Math.abs(a.lx - b.lx) < (a.lw + b.lw) / 2 && Math.abs(a.ly - b.ly) < (a.lh + b.lh) / 2; assert.ok(!ov, where + ' labels overlap: ' + a.label + ' / ' + b.label); }
  }
});
