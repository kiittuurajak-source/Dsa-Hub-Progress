'use client';
// Time Complexity Master Guide: the whole Hinglish guide (definitions, examples, tables, patterns, flowcharts) with "mark as read" tracking.
import React, { useMemo, useState } from 'react';
import { BookOpenCheck, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { GUIDE } from '@/lib/javalab/data';
import { topicStats } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { Bar, Empty, humanize } from './ui';
import { ContentView } from './ContentView';

type Part = { id: string; title: string; hint?: string; data: any };
function buildParts(): Part[] {
  const parts: Part[] = [];
  const g: any = GUIDE;
  for (const [k, v] of Object.entries(g)) {
    if (k === 'document' || k === 'how_to_use') continue;
    if (k === 'sections' && Array.isArray(v)) { v.forEach((s: any) => parts.push({ id: `section-${s.id}`, title: `${s.id}. ${s.title}`, hint: 'Guide section', data: Object.fromEntries(Object.entries(s).filter(([kk]) => kk !== 'id' && kk !== 'title')) })); continue; }
    if (k === 'flowcharts' && Array.isArray(v)) { v.forEach((f: any) => parts.push({ id: `flowchart-${f.id}`, title: `Flowchart: ${f.title}`, hint: 'Flowchart', data: f })); continue; }
    parts.push({ id: k, title: humanize(k), data: v });
  }
  return parts;
}
let _keys: string[] | null = null;
export const guideKeys = () => (_keys ||= buildParts().map((p) => `guide:${p.id}`));
export function GuideView({ store }: { store: JavaLabStore }) {
  const parts = useMemo(buildParts, []); const topics = store.state.topics;
  const keys = parts.map((p) => `guide:${p.id}`); const st = topicStats(keys, topics);
  const [open, setOpen] = useState<string | null>(parts[0]?.id || null); const [q, setQ] = useState('');
  const text = useMemo(() => Object.fromEntries(parts.map((p) => [p.id, (p.title + ' ' + JSON.stringify(p.data)).toLowerCase()])), [parts]);
  const shown = parts.filter((p) => !q.trim() || text[p.id].includes(q.trim().toLowerCase()));
  const doc: any = (GUIDE as any).document, how: any = (GUIDE as any).how_to_use;
  return <div className="jl-guide">
    <div className="jl-hero"><div className="jl-hero-text"><h2>{doc?.title || 'Time Complexity Master Guide'}</h2>
      {doc && <ContentView data={Object.fromEntries(Object.entries(doc).filter(([k]) => k !== 'title'))} />}
      <span className="jl-countline"><b>{st.learned}</b>/{st.total} parts read ({st.pct}%)</span></div></div>
    <Bar pct={st.pct} tone="good" label="Guide read" />
    {how && <details className="jl-details"><summary>How to use this guide</summary><ContentView data={how} /></details>}
    <label className="jl-search wide"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the guide (loops, recursion, log n, DP …)" aria-label="Search the guide" /></label>
    {shown.length === 0 && <Empty>Nothing in the guide matches “{q}”.</Empty>}
    <div className="jl-accordion">{shown.map((p) => { const isOpen = open === p.id || q.trim() !== ''; const read = !!topics[`guide:${p.id}`]?.learned;
      return <section key={p.id} className={`jl-acc${isOpen ? ' open' : ''}${read ? ' read' : ''}`}>
        <button type="button" className="jl-acc-head" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={isOpen}>{isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}<span>{p.title}</span>{p.hint && <small>{p.hint}</small>}{read && <em><BookOpenCheck size={14} /> Read</em>}</button>
        {isOpen && <div className="jl-acc-body"><ContentView data={p.data} />
          <div className="jl-acc-foot"><button type="button" className={`jl-btn${read ? ' primary' : ''}`} onClick={() => store.setTopic(`guide:${p.id}`, { learned: !read })} aria-pressed={read}>{read ? '✓ Marked as read' : 'Mark as read'}</button></div></div>}
      </section>; })}</div>
  </div>;
}
