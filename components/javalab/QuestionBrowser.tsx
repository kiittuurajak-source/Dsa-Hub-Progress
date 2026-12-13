'use client';
// Phase-wise and category-wise question browser used by Logic Mastery, Arrays & Strings and the OOPS hub.
import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, CheckSquare, ChevronRight, Search, Square } from 'lucide-react';
import type { LabBank, LabQuestion } from '@/lib/javalab/data';
import { bankStats, type Count } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { RevisionMini } from '@/components/RevisionTracker';
import { Bar, BarChart, Chip, Empty, Ring } from './ui';

type StatusFilter = 'all' | 'todo' | 'attempted' | 'solved';
const STATUS_LABEL = { todo: 'To do', attempted: 'Attempted', solved: 'Solved' } as const;

export function QuestionRow({ q, store, onOpen, coding, number }: { q: LabQuestion; store: JavaLabStore; onOpen: (q: LabQuestion) => void; coding: boolean; number?: number }) {
  const it = store.state.items[q.qkey]; const status = it?.status || 'todo';
  return <li className={`jl-row s-${status}`}>
    <button type="button" className="jl-row-main" onClick={() => onOpen(q)}>
      <span className="jl-row-num">{number ?? q.order}</span>
      <span className="jl-row-title">{q.title}</span>
      <span className={`jl-status s-${status}`}>{status === 'solved' && !coding ? 'Completed' : STATUS_LABEL[status]}</span>
    </button>
    <span className="jl-row-side">
      <RevisionMini qkey={q.qkey} />
      {it?.notes?.trim() ? <span className="jl-note-dot" title="Has personal notes">✎</span> : null}
      <button type="button" className={`jl-star${it?.bookmarked ? ' on' : ''}`} onClick={() => store.toggleBookmark(q.qkey)} aria-pressed={!!it?.bookmarked} aria-label={it?.bookmarked ? 'Remove bookmark' : 'Bookmark'}>{it?.bookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}</button>
    </span>
  </li>;
}

export function CountLine({ c, solvedLabel = 'solved' }: { c: Count; solvedLabel?: string }) {
  return <span className="jl-countline"><b>{c.solved}</b>/{c.total} {solvedLabel} · {c.attempted} attempted · {c.pending} pending</span>;
}

export function QuestionBrowser({ bank, store, onOpen, coding, title, intro }: { bank: LabBank; store: JavaLabStore; onOpen: (q: LabQuestion) => void; coding: boolean; title: string; intro?: React.ReactNode }) {
  const items = store.state.items, topics = store.state.topics;
  const stats = useMemo(() => bankStats(bank, items, topics), [bank, items, topics]);
  const [phaseId, setPhaseId] = useState(bank.phases[0].id);
  const [q, setQ] = useState(''); const [status, setStatus] = useState<StatusFilter>('all'); const [marked, setMarked] = useState(false); const [group, setGroup] = useState('all');
  const phase = bank.phases.find((p) => p.id === phaseId) || bank.phases[0]; const pst = stats.phases.find((p) => p.phase.id === phase.id)!;
  const searching = q.trim() !== '' || status !== 'all' || marked;
  const match = (x: LabQuestion) => {
    const it = items[x.qkey]; const s = it?.status || 'todo';
    if (status !== 'all' && s !== status) return false; if (marked && !it?.bookmarked) return false;
    if (q.trim()) { const t = q.trim().toLowerCase(); if (!(x.title.toLowerCase().includes(t) || x.groupTitle.toLowerCase().includes(t) || x.id.toLowerCase().includes(t))) return false; }
    return true;
  };
  const flat = useMemo(() => (searching ? bank.questions.filter(match) : []), [searching, q, status, marked, items, bank]);   // eslint-disable-line react-hooks/exhaustive-deps
  const groups = group === 'all' ? phase.groups : phase.groups.filter((g) => g.id === group);
  const donut = stats.overall;
  return <div className="jl-browser">
    <div className="jl-hero">
      <div className="jl-hero-text"><h2>{title}</h2>{intro && <p>{intro}</p>}
        <CountLine c={donut} solvedLabel={coding ? 'solved' : 'completed'} />
        {stats.tasks.total > 0 && <span className="jl-countline"><b>{stats.tasks.done}</b>/{stats.tasks.total} operation tasks done</span>}
      </div>
      <Ring pct={donut.pct} label={`${title} completion`} />
    </div>
    <div className="jl-phase-graph" aria-label="Phase-wise progress">
      <BarChart data={stats.phases.map((p) => ({ label: `${p.phase.label}: ${p.count.pct}% (${p.count.solved}/${p.count.total})`, value: p.count.pct, sub: p.phase.label.replace(/^(Phase|Stage) /, '') }))} height={96} />
      <span className="jl-muted">% completed in each {bank.kind === 'oops' ? 'stage' : 'phase'}</span>
    </div>
    <div className="jl-phase-tabs" role="tablist">
      {stats.phases.map((p) => <button key={p.phase.id} type="button" role="tab" aria-selected={!searching && p.phase.id === phase.id} className={!searching && p.phase.id === phase.id ? 'on' : ''} onClick={() => { setPhaseId(p.phase.id); setGroup('all'); setQ(''); setStatus('all'); setMarked(false); }}>
        <b>{p.phase.label}</b><span>{p.phase.title}</span><Bar pct={p.count.pct || (p.tasks.total ? Math.round((p.tasks.done / p.tasks.total) * 100) : 0)} /><small>{p.count.total ? `${p.count.solved}/${p.count.total}` : `${p.tasks.done}/${p.tasks.total} tasks`}</small>
      </button>)}
    </div>
    <div className="jl-filters">
      <label className="jl-search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${bank.questions.length} questions…`} aria-label="Search questions" /></label>
      <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} aria-label="Status filter"><option value="all">All status</option><option value="todo">To do</option><option value="attempted">Attempted</option><option value="solved">{coding ? 'Solved' : 'Completed'}</option></select>
      {!searching && phase.groups.length > 1 && <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Category filter"><option value="all">All categories</option>{phase.groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select>}
      <button type="button" className={`jl-toggle${marked ? ' on' : ''}`} onClick={() => setMarked((m) => !m)} aria-pressed={marked}><Bookmark size={14} /> Bookmarked</button>
    </div>
    {searching ? <section className="jl-group"><div className="jl-group-head"><h3>{flat.length} matching question{flat.length === 1 ? '' : 's'}</h3></div>
      {flat.length === 0 ? <Empty>No question matches these filters.</Empty> : <ul className="jl-rows">{flat.map((x) => <QuestionRow key={x.qkey} q={x} store={store} onOpen={onOpen} coding={coding} />)}</ul>}</section>
    : <>
      <div className="jl-phase-intro"><h3>{phase.label} — {phase.title}</h3>{phase.subtitle && <p className="jl-muted">{phase.subtitle}</p>}{phase.goal && <p className="jl-p">{phase.goal}</p>}<CountLine c={pst.count} solvedLabel={coding ? 'solved' : 'completed'} /></div>
      {groups.map((g) => { const gs = pst.groups.find((x) => x.id === g.id)!;
        return <section className="jl-group" key={g.id}>
          <div className="jl-group-head"><h3>{g.title}</h3>{g.questions.length > 0 && <CountLine c={gs.count} solvedLabel={coding ? 'solved' : 'done'} />}</div>
          {g.questions.length > 0 && <Bar pct={gs.count.pct} tone="good" />}
          {g.note && <p className="jl-muted">{g.note}</p>}
          {g.tasks.length > 0 && <div className="jl-tasks"><div className="jl-tasks-head"><b>Operation checklist</b><span>{gs.tasks.done}/{gs.tasks.total} done</span></div><Bar pct={gs.tasks.total ? Math.round((gs.tasks.done / gs.tasks.total) * 100) : 0} tone="info" />
            <ul>{g.tasks.map((t) => { const done = !!topics[t.key]?.learned; return <li key={t.key}><button type="button" className={`jl-check${done ? ' on' : ''}`} onClick={() => store.setTopic(t.key, { learned: !done })} aria-pressed={done}>{done ? <CheckSquare size={16} /> : <Square size={16} />}<span>{t.text}</span></button></li>; })}</ul></div>}
          {g.questions.length > 0 && <ul className="jl-rows">{g.questions.map((x, i) => <QuestionRow key={x.qkey} q={x} store={store} onOpen={onOpen} coding={coding} number={i + 1} />)}</ul>}
        </section>; })}
    </>}
  </div>;
}
