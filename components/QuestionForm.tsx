'use client';
// Structured question form + problem view for My Questions and Covered Questions.
// Fields: title, difficulty, topic/category, pattern, problem statement, input, output, example, hint, solution/explanation, source, link (+ tags).
// All fields are stored in the existing custom_questions table (see the v28 block in supabase/schema.sql).
import React, { useState } from 'react';
import { ExternalLink, Eye, EyeOff, Lightbulb, BookOpenCheck } from 'lucide-react';

export type QForm = {
  title: string; difficulty: string; topic: string; pattern: string; statement: string;
  input_format: string; output_format: string; example: string; hint: string; solution: string;
  source: string; link: string; tags: string;
};
export const EMPTY_QFORM: QForm = { title: '', difficulty: 'Medium', topic: '', pattern: '', statement: '', input_format: '', output_format: '', example: '', hint: '', solution: '', source: '', link: '', tags: '' };
export const qFormFrom = (q: any): QForm => ({
  title: q.title || '', difficulty: q.difficulty || 'Medium', topic: q.topic || '', pattern: q.pattern || '', statement: q.statement || '',
  input_format: q.input_format || '', output_format: q.output_format || '', example: q.example || '', hint: q.hint || '', solution: q.solution || '',
  source: q.source || '', link: q.link || '', tags: (q.tags || []).join(', '),
});
// What is written to the database
export const qFormPayload = (f: QForm) => ({
  title: f.title.trim(), difficulty: f.difficulty, topic: f.topic.trim(), pattern: f.pattern.trim(), statement: f.statement.trim(),
  input_format: f.input_format.trim(), output_format: f.output_format.trim(), example: f.example.trim(), hint: f.hint.trim(), solution: f.solution.trim(),
  source: f.source.trim() || null, link: f.link.trim() || null, tags: f.tags.split(',').map((x) => x.trim()).filter(Boolean),
});

export function QuestionFields({ f, setF, onEnter }: { f: QForm; setF: (v: QForm) => void; onEnter?: () => void }) {
  const set = (k: keyof QForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && onEnter) onEnter(); };
  return <div className="form-grid qform">
    <label className="full">Question title<input value={f.title} autoFocus onChange={set('title')} onKeyDown={enter} placeholder="e.g. Two Sum" /></label>
    <label>Difficulty<select value={f.difficulty} onChange={set('difficulty')}><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
    <label>Topic / Category<input value={f.topic} onChange={set('topic')} onKeyDown={enter} placeholder="e.g. Arrays" /></label>
    <label className="full">Pattern<input value={f.pattern} onChange={set('pattern')} onKeyDown={enter} placeholder="e.g. Hash Map, Two Pointers" /></label>
    <label className="full">Problem statement<textarea rows={5} value={f.statement} onChange={set('statement')} placeholder="Describe the problem clearly." /></label>
    <label>Input<textarea rows={3} value={f.input_format} onChange={set('input_format')} placeholder="Input format and constraints" /></label>
    <label>Output<textarea rows={3} value={f.output_format} onChange={set('output_format')} placeholder="What must be printed / returned" /></label>
    <label className="full">Example<textarea className="mono" rows={4} value={f.example} onChange={set('example')} placeholder={'Input: nums = [2,7,11,15], target = 9\nOutput: [0,1]'} /></label>
    <label className="full">Hint <small>(optional)</small><textarea rows={2} value={f.hint} onChange={set('hint')} placeholder="A nudge that does not give the answer away" /></label>
    <label className="full">Solution / Explanation <small>(optional)</small><textarea rows={4} value={f.solution} onChange={set('solution')} placeholder="Approach, complexity, edge cases" /></label>
    <label>Source <small>(optional)</small><input value={f.source} onChange={set('source')} onKeyDown={enter} placeholder="e.g. LeetCode" /></label>
    <label>Link <small>(optional)</small><input value={f.link} onChange={set('link')} onKeyDown={enter} placeholder="https://…" /></label>
    <label className="full">Tags <small>(optional, comma separated)</small><input value={f.tags} onChange={set('tags')} onKeyDown={enter} /></label>
  </div>;
}

// Hint and Solution stay hidden until you ask for them; asking is recorded as a "hint viewed" / "solution viewed" (never as solved).
function Reveal({ icon, label, text, onShow }: { icon: React.ReactNode; label: string; text: string; onShow: () => void }) {
  const [open, setOpen] = useState(false);
  return <section className={`pv-block pv-reveal ${open ? 'open' : ''}`}>
    <div className="pv-reveal-head"><h3>{icon} {label}</h3>
      <button type="button" className="notes-btn" onClick={() => { if (!open) onShow(); setOpen(!open); }}>{open ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show {label.toLowerCase()}</>}</button></div>
    {open && <div className="pv-text">{text}</div>}
  </section>;
}

export function CustomProblemView({ q, p, onReveal }: { q: any; p?: { hint_used?: boolean; solution_seen?: boolean } | null; onReveal?: (k: 'hint_used' | 'solution_seen') => void }) {
  const has = (v: any) => typeof v === 'string' && v.trim() !== '';
  const nothing = !has(q.statement) && !has(q.input_format) && !has(q.output_format) && !has(q.example) && !has(q.hint) && !has(q.solution);
  return <div className="pv">
    <section className="pv-block"><h3>Problem Statement</h3>
      {has(q.statement) ? <div className="pv-text">{q.statement}</div> : <p className="pv-empty">{nothing ? 'No problem statement was added for this question — use Edit to add the details.' : 'No problem statement added.'}</p>}</section>
    {(has(q.input_format) || has(q.output_format)) && <div className="pv-io">
      {has(q.input_format) && <section className="pv-block"><h3>Input</h3><div className="pv-text">{q.input_format}</div></section>}
      {has(q.output_format) && <section className="pv-block"><h3>Output</h3><div className="pv-text">{q.output_format}</div></section>}
    </div>}
    {has(q.example) && <section className="pv-block"><h3>Example</h3><pre className="pv-pre">{q.example}</pre></section>}
    {has(q.hint) && <Reveal icon={<Lightbulb size={14} />} label="Hint" text={q.hint} onShow={() => { if (onReveal && !p?.hint_used && !p?.solution_seen) onReveal('hint_used'); }} />}
    {has(q.solution) && <Reveal icon={<BookOpenCheck size={14} />} label="Solution" text={q.solution} onShow={() => { if (onReveal && !p?.solution_seen) onReveal('solution_seen'); }} />}
    {(has(q.source) || has(q.link)) && <div className="pv-source">
      {has(q.source) && <span className="badge">Source: {q.source}</span>}
      {has(q.link) && <a href={q.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> Open link</a>}
    </div>}
  </div>;
}
