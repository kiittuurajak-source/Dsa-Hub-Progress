'use client';
// DSA Pattern Identification: all 15 patterns with their rules, techniques, examples, diagrams and decision trees.
import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, CheckSquare, Search, Square, X } from 'lucide-react';
import { PATTERNS, PATTERN_COMPARISONS, PATTERN_META, patternLevels } from '@/lib/javalab/data';
import { topicStats } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { Bar, Chip, Empty, Ring, humanize, useEscape } from './ui';
import { ContentView } from './ContentView';

const LEVELS = ['All Patterns', 'Beginner', 'Intermediate', 'Advanced'] as const;
const pkey = (id: number) => `pattern:${id}`;
// "START -> Is it sorted? -> YES: Two pointers -> NO: HashMap" drawn as a step flow
function FlowSteps({ text }: { text: string }) {
  const steps = text.split(/\s*->\s*/).map((s) => s.trim()).filter(Boolean);
  return <ol className="jl-stepflow">{steps.map((s, i) => { const tag = /^(YES|NO)\s*:/i.exec(s);
    return <li key={i} className={tag ? `branch ${tag[1].toLowerCase()}` : i === 0 ? 'start' : ''}><span>{s}</span>{i < steps.length - 1 && <em aria-hidden="true"><ArrowDown size={14} className="v" /><ArrowRight size={14} className="h" /></em>}</li>; })}</ol>;
}
const SHOWN = new Set(['id', 'name', 'difficulty', 'core_rule', 'identify_when', 'techniques', 'diagram', 'decision_tree', 'brute_force_signal', 'examples']);
const SECTION: [string, string][] = [['core_rule', 'Core identification rule'], ['identify_when', 'When to use'], ['techniques', 'Important techniques'], ['brute_force_signal', 'Brute-force signal']];

function PatternPanel({ p, store, onClose }: { p: any; store: JavaLabStore; onClose: () => void }) {
  const row = store.state.topics[pkey(p.id)]; const checks = row?.checks || {}; const learned = !!row?.learned, revised = !!row?.revised;
  const set = (patch: any) => store.setTopic(pkey(p.id), patch);
  const rest = Object.fromEntries(Object.entries(p).filter(([k]) => !SHOWN.has(k)));
  useEscape(onClose);
  const exDone = (p.examples || []).filter((_: any, i: number) => checks[`ex-${i}`]).length;
  return <div className="jl-overlay" role="dialog" aria-modal="true" aria-label={p.name} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="jl-drawer">
      <header className="jl-drawer-head"><div><span className="jl-eyebrow">Pattern {p.id}</span><h2>{p.name}</h2><div className="jl-drawer-meta"><Chip>{p.difficulty}</Chip>{learned && <Chip tone="good">Learned</Chip>}{revised && <Chip tone="purple">Revised</Chip>}</div></div><button type="button" className="jl-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
      <div className="jl-drawer-actions">
        <button type="button" className={`jl-btn${learned ? ' primary' : ''}`} onClick={() => set({ learned: !learned })} aria-pressed={learned}>{learned ? '✓ Learned' : 'Mark as learned'}</button>
        <button type="button" className={`jl-btn${revised ? ' primary' : ''}`} onClick={() => set({ revised: !revised })} aria-pressed={revised}>{revised ? '✓ Revised' : 'Mark as revised'}</button>
      </div>
      <div className="jl-drawer-scroll">
        {SECTION.map(([k, label]) => p[k] != null && p[k] !== '' && <section key={k} className="jl-qblock"><h4>{label}</h4><ContentView data={p[k]} /></section>)}
        {p.diagram && <section className="jl-qblock"><h4>Visual diagram</h4><FlowSteps text={String(p.diagram)} /></section>}
        {p.decision_tree != null && <section className="jl-qblock"><h4>Decision tree</h4>{typeof p.decision_tree === 'string' ? <FlowSteps text={p.decision_tree} /> : <ContentView data={p.decision_tree} />}</section>}
        {Object.keys(rest).length > 0 && <section className="jl-qblock"><h4>More about this pattern</h4><ContentView data={rest} /></section>}
        {Array.isArray(p.examples) && <section className="jl-qblock"><h4>Example problems — practice checklist ({exDone}/{p.examples.length})</h4>
          <ul className="jl-checklist">{p.examples.map((e: string, i: number) => { const on = !!checks[`ex-${i}`]; return <li key={i}><button type="button" className={`jl-check${on ? ' on' : ''}`} onClick={() => set({ checks: { ...checks, [`ex-${i}`]: !on } })} aria-pressed={on}>{on ? <CheckSquare size={16} /> : <Square size={16} />}<span>{e}</span></button></li>; })}</ul></section>}
      </div>
    </aside>
  </div>;
}

export function PatternHub({ store }: { store: JavaLabStore }) {
  const topics = store.state.topics; const st = topicStats(PATTERNS.map((p) => pkey(p.id)), topics);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('All Patterns'); const [q, setQ] = useState(''); const [open, setOpen] = useState<any>(null); const [tab, setTab] = useState<'patterns' | 'confusion'>('patterns');
  const list = useMemo(() => PATTERNS.filter((p) => (level === 'All Patterns' || (patternLevels(p.difficulty) as string[]).includes(level)) && (!q.trim() || (p.name + ' ' + p.core_rule + ' ' + (p.examples || []).join(' ')).toLowerCase().includes(q.trim().toLowerCase()))), [level, q]);
  const cf: any = PATTERN_META.confusion;
  return <div className="jl-patterns">
    <div className="jl-hero"><div className="jl-hero-text"><h2>{PATTERN_META.heading}</h2><p>{PATTERN_META.subtitle} {PATTERN_META.description}</p>
      <span className="jl-countline"><b>{st.learned}</b>/{st.total} learned · <b>{st.revised}</b> revised</span></div><Ring pct={st.pct} label="Patterns learned" /></div>
    <Bar pct={st.pct} tone="good" label="Patterns learned" />
    <div className="jl-phase-tabs two" role="tablist"><button type="button" role="tab" aria-selected={tab === 'patterns'} className={tab === 'patterns' ? 'on' : ''} onClick={() => setTab('patterns')}><b>Patterns</b><span>{PATTERNS.length} patterns in learning order</span></button><button type="button" role="tab" aria-selected={tab === 'confusion'} className={tab === 'confusion' ? 'on' : ''} onClick={() => setTab('confusion')}><b>{cf?.title || 'Confusion zone'}</b><span>{PATTERN_COMPARISONS.length} “which pattern?” comparisons</span></button></div>
    {tab === 'patterns' ? <>
      <div className="jl-filters"><label className="jl-search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patterns, rules or examples…" aria-label="Search patterns" /></label>
        <div className="jl-cx-filters" role="group" aria-label="Level">{LEVELS.map((l) => <button key={l} type="button" className={level === l ? 'on' : ''} onClick={() => setLevel(l)}>{l}</button>)}</div></div>
      {list.length === 0 ? <Empty>No pattern matches.</Empty> : <div className="jl-cards-grid">{list.map((p) => { const r = topics[pkey(p.id)];
        return <button key={p.id} type="button" className={`jl-pcard${r?.learned ? ' learned' : ''}`} onClick={() => setOpen(p)}>
          <span className="jl-pnum">{String(p.id).padStart(2, '0')}</span><strong>{p.name}</strong><p>{p.core_rule}</p>
          <div className="jl-pmeta"><Chip>{p.difficulty}</Chip>{r?.learned && <Chip tone="good">Learned</Chip>}{r?.revised && <Chip tone="purple">Revised</Chip>}</div></button>; })}</div>}
    </> : <div className="jl-confusion">
      {cf?.description && <p className="jl-p">{cf.description}</p>}
      <div className="jl-tablewrap"><table className="jl-table"><thead><tr><th>If the problem says…</th><th>Think of</th></tr></thead><tbody>{PATTERN_COMPARISONS.map((c, i) => <tr key={i}><td>{c.situation}</td><td><b>{c.pattern}</b></td></tr>)}</tbody></table></div>
      {Object.entries(cf || {}).filter(([k]) => !['title', 'description', 'comparisons'].includes(k)).map(([k, v]) => <section key={k} className="jl-qblock"><h4>{humanize(k)}</h4><ContentView data={v} /></section>)}
    </div>}
    {open && <PatternPanel key={open.id} p={open} store={store} onClose={() => setOpen(null)} />}
  </div>;
}
