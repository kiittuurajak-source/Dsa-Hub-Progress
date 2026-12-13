'use client';
// DSA Learning Hub: the 21-topic roadmap as connected, numbered cards, a detail panel per topic, decision diagrams and completion tracking.
import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { DECISION_TREES } from '@/lib/javalab/data';
import { ROADMAP, ROADMAP_PHASES, practiceFor, roadmapKey, type RoadmapTopic } from '@/lib/javalab/roadmap';
import { topicStats } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { Bar, Chip, Ring, useEscape } from './ui';
import { MermaidDiagram } from './MermaidDiagram';

function TopicPanel({ t, store, onClose }: { t: RoadmapTopic; store: JavaLabStore; onClose: () => void }) {
  const [topic, setTopic] = useState(t);
  const isDone = !!store.state.topics[roadmapKey(topic.id)]?.learned;
  const pp = useMemo(() => practiceFor(topic), [topic]); const tr = DECISION_TREES.find((d) => d.id === topic.diagramId);
  const j = ROADMAP.indexOf(topic);
  useEscape(onClose);
  return <div className="jl-overlay" role="dialog" aria-modal="true" aria-label={topic.name} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="jl-drawer">
      <header className="jl-drawer-head"><div><span className="jl-eyebrow">{topic.phase === 1 ? 'Phase 1 · Fundamentals' : 'Phase 2 · Advanced DSA'} · Topic {String(topic.num).padStart(2, '0')}</span><h2>{topic.name}</h2><div className="jl-drawer-meta">{isDone ? <Chip tone="good">Completed</Chip> : <Chip>In your roadmap</Chip>}</div></div><button type="button" className="jl-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
      <div className="jl-drawer-actions"><button type="button" className={`jl-btn${isDone ? ' primary' : ''}`} onClick={() => store.setTopic(roadmapKey(topic.id), { learned: !isDone })} aria-pressed={isDone}><Check size={15} /> {isDone ? 'Completed' : 'Mark as completed'}</button></div>
      <div className="jl-drawer-scroll">
        <section className="jl-qblock"><h4>1 · What is this topic?</h4><p className="jl-p">{topic.what}</p></section>
        <section className="jl-qblock"><h4>2 · Important concepts to learn</h4><ul className="jl-list">{topic.concepts.map((c, k) => <li key={k}>{c}</li>)}</ul></section>
        <section className="jl-qblock"><h4>3 · Subtopics in the correct learning order</h4><ol className="jl-steps">{topic.subtopics.map((c, k) => <li key={k}><b>{k + 1}</b><span>{c}</span></li>)}</ol></section>
        {tr && <section className="jl-qblock"><h4>Decision diagram</h4><MermaidDiagram src={tr.mermaid} title={tr.title} description={tr.description} /></section>}
        <section className="jl-qblock"><h4>4 · Practice questions (from your DSA Problems list)</h4>
          {(['Easy', 'Medium', 'Hard'] as const).map((d) => <div key={d} className="jl-practice"><div className="jl-practice-head"><Chip tone={d === 'Easy' ? 'good' : d === 'Medium' ? 'hint' : 'danger'}>{d}</Chip><span className="jl-muted">{pp[d].length} shown</span></div>
            {pp[d].length ? <ul className="jl-list">{pp[d].map((x) => <li key={x.id}>{x.title}<span className="jl-muted"> · {x.section}</span></li>)}</ul> : <p className="jl-muted">No {d.toLowerCase()} question for this topic in your DSA Problems list.</p>}</div>)}
        </section>
      </div>
      <footer className="jl-drawer-foot"><button type="button" className="jl-btn" disabled={j === 0} onClick={() => setTopic(ROADMAP[j - 1])}>← {j > 0 ? ROADMAP[j - 1].name : ''}</button><span className="jl-muted">{j + 1} / {ROADMAP.length}</span><button type="button" className="jl-btn" disabled={j === ROADMAP.length - 1} onClick={() => setTopic(ROADMAP[j + 1])}>{j < ROADMAP.length - 1 ? ROADMAP[j + 1].name : ''} →</button></footer>
    </aside>
  </div>;
}

export function RoadmapHub({ store }: { store: JavaLabStore }) {
  const topics = store.state.topics; const st = topicStats(ROADMAP.map((t) => roadmapKey(t.id)), topics);
  const [open, setOpen] = useState<RoadmapTopic | null>(null); const [confirm, setConfirm] = useState(false);
  const reset = () => { ROADMAP.forEach((t) => { if (topics[roadmapKey(t.id)]?.learned) store.setTopic(roadmapKey(t.id), { learned: false }); }); setConfirm(false); };
  return <div className="jl-roadmap">
    <div className="jl-hero"><div className="jl-hero-text"><h2>DSA Learning Hub</h2><p>Follow the roadmap in order. Open a topic to see what it is, the concepts, the subtopics, practice questions and a diagram; mark it completed when you are done.</p>
      <span className="jl-countline"><b>{st.learned}</b>/{st.total} topics completed · {st.total - st.learned} remaining</span>
      {confirm ? <span className="jl-confirm">Reset all roadmap progress? <button type="button" className="jl-btn danger" onClick={reset}>Yes, reset</button><button type="button" className="jl-btn" onClick={() => setConfirm(false)}>Keep</button></span>
        : <button type="button" className="jl-btn" disabled={st.learned === 0} onClick={() => setConfirm(true)}><RotateCcw size={14} /> Reset progress</button>}</div>
      <Ring pct={st.pct} label="Roadmap completion" /></div>
    {ROADMAP_PHASES.map((ph) => { const list = ROADMAP.filter((t) => t.phase === ph.n); const ps = topicStats(list.map((t) => roadmapKey(t.id)), topics);
      return <section key={ph.n} className="jl-phase"><div className="jl-phase-head"><h3>{ph.title}</h3><span className="jl-countline"><b>{ps.learned}</b>/{ps.total} completed</span></div><Bar pct={ps.pct} tone={ph.n === 1 ? 'info' : 'purple'} />
        <ol className="jl-flow">{list.map((t, i) => { const done = !!topics[roadmapKey(t.id)]?.learned;
          return <li key={t.id} className="jl-flow-item">
            <button type="button" className={`jl-topic${done ? ' done' : ''}`} onClick={() => setOpen(t)} aria-label={`Topic ${t.num}: ${t.name}${done ? ' (completed)' : ''}`}><span className="jl-topic-num">{String(t.num).padStart(2, '0')}</span><span className="jl-topic-name">{t.name}</span>{done && <Check size={15} className="jl-topic-check" />}</button>
            {i < list.length - 1 && <span className="jl-arrow" aria-hidden="true"><ArrowRight className="h" size={18} /><ArrowDown className="v" size={18} /></span>}
          </li>; })}</ol></section>; })}
    <section className="jl-phase"><div className="jl-phase-head"><h3>Decision diagrams</h3><span className="jl-muted">Visual decision trees — click a box to follow the path</span></div>
      {DECISION_TREES.map((d) => <details className="jl-details" key={d.id}><summary>{d.title}</summary><MermaidDiagram src={d.mermaid} title={d.title} description={d.description} /></details>)}</section>
    {open && <TopicPanel key={open.id} t={open} store={store} onClose={() => setOpen(null)} />}
  </div>;
}
