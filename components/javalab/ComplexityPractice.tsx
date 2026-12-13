'use client';
// Complexity Analysis – Practice Set: 25 Java snippets, choose the Big-O, see the English + Hinglish analysis, accuracy saved in Supabase. No editor.
import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CircleCheck, CircleX } from 'lucide-react';
import { COMPLEXITY, COMPLEXITY_META } from '@/lib/javalab/data';
import { complexityStats } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { Bar, Chip, CodeBlock, ContentLines, Ring } from './ui';

type F = 'all' | 'todo' | 'wrong' | 'correct';
export function ComplexityPractice({ store }: { store: JavaLabStore }) {
  const rows = store.state.complexity; const st = useMemo(() => complexityStats(COMPLEXITY, rows), [rows]);
  const [idx, setIdx] = useState(0); const [filter, setFilter] = useState<F>('all'); const [rules, setRules] = useState(false);
  const q = COMPLEXITY[idx]; const r = rows[q.id];
  const stateOf = (id: string) => (rows[id] ? (rows[id].correct ? 'correct' : 'wrong') : 'todo');
  const visible = COMPLEXITY.filter((x) => filter === 'all' || stateOf(x.id) === filter);
  const answered = !!r; const done = !!r?.correct;
  return <div className="jl-cx">
    <div className="jl-hero">
      <div className="jl-hero-text"><h2>Complexity Analysis – Practice Set</h2><p>{COMPLEXITY_META.purpose}</p>
        <span className="jl-countline"><b>{st.answered}</b>/{st.total} answered · <b>{st.correct}</b> correct · {st.wrong} wrong · {st.unanswered} not tried</span>
        <span className="jl-countline">Accuracy <b>{st.accuracy}%</b> (correct ÷ answered) · first-try accuracy <b>{st.firstTry}%</b></span>
      </div>
      <Ring pct={st.accuracy} label="Accuracy" />
    </div>
    <Bar pct={Math.round((st.answered / st.total) * 100)} tone="info" label="Answered" />
    <div className="jl-cx-diffs">{(Object.entries(st.byDifficulty) as [string, { answered: number; correct: number }][]).map(([d, v]) => <Chip key={d}>{d}: {v.correct}/{v.answered} correct</Chip>)}</div>
    <details className="jl-details" open={rules} onToggle={(e) => setRules((e.target as HTMLDetailsElement).open)}><summary>How to use &amp; quick rules</summary>
      <ul className="jl-list">{COMPLEXITY_META.howTo.map((h, i) => <li key={i}>{h}</li>)}</ul>
      <div className="jl-tablewrap"><table className="jl-table"><thead><tr><th>Pattern</th><th>Complexity</th><th>Hinglish</th></tr></thead><tbody>{COMPLEXITY_META.rules.map((x, i) => <tr key={i}><td>{x.pattern}</td><td><b>{x.complexity}</b></td><td>{x.hinglish}</td></tr>)}</tbody></table></div>
    </details>
    <div className="jl-cx-filters" role="group" aria-label="Filter questions">{(['all', 'todo', 'wrong', 'correct'] as F[]).map((f) => <button key={f} type="button" className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'todo' ? 'Not tried' : f === 'wrong' ? 'Wrong' : 'Correct'}</button>)}</div>
    <div className="jl-cx-nav" aria-label="Question navigator">{visible.map((x) => <button key={x.id} type="button" className={`s-${stateOf(x.id)}${x.id === q.id ? ' cur' : ''}`} onClick={() => setIdx(COMPLEXITY.indexOf(x))} aria-label={`Question ${x.number}: ${stateOf(x.id)}`}>{x.number}</button>)}{visible.length === 0 && <span className="jl-muted">No question in this filter.</span>}</div>
    <article className="jl-cx-card">
      <div className="jl-cx-head"><span className="jl-eyebrow">Question {q.number} of {COMPLEXITY.length}</span><h3>{q.title}</h3><div className="jl-cx-chips"><Chip>{q.difficulty}</Chip><Chip>{q.pattern}</Chip>{r && <Chip tone={r.correct ? 'good' : 'danger'}>{r.correct ? 'Correct' : 'Wrong'} · {r.attempts} attempt{r.attempts === 1 ? '' : 's'}</Chip>}</div></div>
      <CodeBlock code={q.code} lang={q.language || 'java'} title="JAVA CODE" />
      <p className="jl-prompt">What is the time complexity of this code?</p>
      <div className="jl-options" role="radiogroup" aria-label="Choose the time complexity">
        {q.options.map((o) => { const sel = r?.selected === o; const cls = answered && sel ? (r!.correct ? 'right' : 'wrong') : answered && done && o === q.correct ? 'right' : '';
          return <button key={o} type="button" role="radio" aria-checked={sel} disabled={done} className={`jl-option ${cls}${sel ? ' sel' : ''}`} onClick={() => store.answerComplexity(q.id, o, o === q.correct)}>{o}{answered && sel ? (r!.correct ? <CircleCheck size={17} /> : <CircleX size={17} />) : null}</button>; })}
      </div>
      {!answered && <p className="jl-muted">Pick an answer to see whether it is right and read the full analysis.</p>}
      {answered && !done && <p className="jl-feedback bad" role="status">Not quite — try another option. Your selection is saved; the analysis opens when you get it right.</p>}
      {done && <div className="jl-analysis" role="status">
        <p className="jl-feedback good"><CircleCheck size={16} /> Correct: <b>{q.expected}</b></p>
        <div className="jl-cols">
          <section className="jl-qblock"><h4>English analysis</h4><ContentLines v={q.english} /></section>
          <section className="jl-qblock hinglish"><h4>Hinglish analysis</h4><ContentLines v={q.hinglish} hinglish /></section>
        </div>
        <section className="jl-qblock"><h4>Recognition tip</h4><p className="jl-p">{q.tip}</p></section>
        {q.note && <section className="jl-qblock"><h4>Important note</h4><p className="jl-p">{q.note}</p></section>}
        {q.sourceNote && <section className="jl-qblock warn"><h4>Source note</h4><p className="jl-p">{q.sourceNote}</p></section>}
      </div>}
      <div className="jl-cx-foot">
        <button type="button" className="jl-btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ChevronLeft size={15} /> Previous</button>
        <button type="button" className="jl-btn" disabled={idx === COMPLEXITY.length - 1} onClick={() => setIdx(idx + 1)}>Next <ChevronRight size={15} /></button>
      </div>
    </article>
    <p className="jl-muted">{COMPLEXITY_META.final}</p>
  </div>;
}
