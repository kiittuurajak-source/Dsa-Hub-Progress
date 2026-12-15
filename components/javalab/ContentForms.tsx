'use client';
// Forms for the student's own categories and questions, and for editing the built-in ones. Same fields (and the same look) as the built-in questions.
import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { LabBank, LabQuestion } from '@/lib/javalab/data';
import { emptyForm, formToBody, questionToForm, type QForm } from '@/lib/javalab/content';
import { useEscape } from './ui';

export type QuestionFormResult = { title: string; body: Record<string, any>; phaseId: string; groupId: string; newGroupTitle: string };
const NEW = '__new__';

export function QuestionFormModal({ mode, bank, question, phaseId, groupId, onSave, onReset, onClose }: {
  mode: 'add' | 'edit'; bank: LabBank; question?: LabQuestion; phaseId?: string; groupId?: string;
  onSave: (r: QuestionFormResult) => void; onReset?: () => void; onClose: () => void;
}) {
  useEscape(onClose);
  const kind = bank.kind; const isTask = !!question?.isTask;
  const [f, setF] = useState<QForm>(() => (question ? questionToForm(question) : emptyForm()));
  const [ph, setPh] = useState(phaseId || question?.phaseId || bank.phases[0].id);
  const groups = useMemo(() => (bank.phases.find((p) => p.id === ph) || bank.phases[0]).groups, [bank, ph]);
  const [gr, setGr] = useState(groupId || question?.groupId || '');
  const group = groups.some((g) => g.id === gr) ? gr : groups[0]?.id || NEW;
  const [newGroup, setNewGroup] = useState('');
  const set = (k: keyof QForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const setEx = (i: number, k: 'input' | 'output', v: string) => setF({ ...f, examples: f.examples.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const valid = f.title.trim() !== '' && (mode === 'edit' || group !== NEW || newGroup.trim() !== '');
  const submit = () => { if (!valid) return; onSave({ title: f.title.trim(), body: isTask ? {} : formToBody(kind, f), phaseId: ph, groupId: group, newGroupTitle: group === NEW ? newGroup.trim() : '' }); };
  const label = kind === 'oops' ? 'question' : isTask ? 'task' : 'question';
  return <div className="jl-modal-back" role="presentation"><div className="jl-form-modal" role="dialog" aria-modal="true" aria-label={mode === 'add' ? `Add ${label}` : `Edit ${label}`}>
    <header><h3>{mode === 'add' ? `Add a ${label}` : `Edit ${label}`}</h3><button type="button" className="jl-icon" onClick={onClose} aria-label="Close"><X size={17} /></button></header>
    <div className="jl-form-body">
      {mode === 'add' && <div className="jl-form-row">
        <label>{kind === 'oops' ? 'Stage' : 'Phase'}<select value={ph} onChange={(e) => { setPh(e.target.value); setGr(''); }}>{bank.phases.map((p) => <option key={p.id} value={p.id}>{p.label} — {p.title}</option>)}</select></label>
        <label>Category<select value={group} onChange={(e) => setGr(e.target.value)}>{groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}<option value={NEW}>+ New category…</option></select></label>
      </div>}
      {mode === 'add' && group === NEW && <label>New category name<input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="e.g. My practice set" autoFocus /></label>}
      <label>{kind === 'oops' ? 'Question' : 'Title'}<input value={f.title} onChange={set('title')} placeholder={kind === 'oops' ? 'e.g. What is encapsulation?' : 'e.g. Sum of two numbers'} autoFocus={mode === 'edit' || group !== NEW} /></label>
      {!isTask && kind !== 'oops' && <>
        <label>Problem statement<textarea rows={4} value={f.statement} onChange={set('statement')} placeholder="Describe the problem clearly." /></label>
        <div className="jl-form-row"><label>Input<textarea rows={2} value={f.input} onChange={set('input')} placeholder="What the program reads" /></label><label>Output<textarea rows={2} value={f.output} onChange={set('output')} placeholder="What it prints" /></label></div>
        <label>Assumptions &amp; constraints <small>(one per line)</small><textarea rows={2} value={f.constraints} onChange={set('constraints')} /></label>
        <div className="jl-form-examples"><div className="jl-form-exhead"><b>Examples</b><button type="button" className="jl-btn" onClick={() => setF({ ...f, examples: [...f.examples, { input: '', output: '' }] })}><Plus size={14} /> Add example</button></div>
          {f.examples.map((ex, i) => <div className="jl-form-ex" key={i}><div className="jl-form-exhead"><span>Example {i + 1}</span><button type="button" className="jl-icon sm" aria-label="Remove example" onClick={() => setF({ ...f, examples: f.examples.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></div>
            <div className="jl-form-row"><label>Input<textarea className="mono" rows={2} value={ex.input} onChange={(e) => setEx(i, 'input', e.target.value)} /></label><label>Output<textarea className="mono" rows={2} value={ex.output} onChange={(e) => setEx(i, 'output', e.target.value)} /></label></div></div>)}</div>
        <label>What to do <small>(one point per line — shown like a hint)</small><textarea rows={3} value={f.whatToDo} onChange={set('whatToDo')} /></label>
        <label>What not to do <small>(one point per line)</small><textarea rows={3} value={f.whatNotToDo} onChange={set('whatNotToDo')} /></label>
      </>}
      {!isTask && kind === 'oops' && <>
        <label>English answer<textarea rows={5} value={f.english} onChange={set('english')} /></label>
        <label>Hinglish answer<textarea rows={5} value={f.hinglish} onChange={set('hinglish')} /></label>
        <label>Java code example <small>(optional)</small><textarea className="mono" rows={7} value={f.code} onChange={set('code')} spellCheck={false} /></label>
      </>}
    </div>
    <footer>
      {mode === 'edit' && onReset && <button type="button" className="jl-btn danger" onClick={onReset} title="Throw away your edits and show the original again">Reset to original</button>}
      <span className="jl-grow" /><button type="button" className="jl-btn" onClick={onClose}>Cancel</button><button type="button" className="jl-btn primary" disabled={!valid} onClick={submit}>{mode === 'add' ? 'Add' : 'Save changes'}</button>
    </footer>
  </div></div>;
}

export function GroupFormModal({ title: initial = '', heading, onSave, onClose }: { title?: string; heading: string; onSave: (title: string) => void; onClose: () => void }) {
  useEscape(onClose);
  const [t, setT] = useState(initial);
  return <div className="jl-modal-back" role="presentation"><div className="jl-form-modal small" role="dialog" aria-modal="true" aria-label={heading}>
    <header><h3>{heading}</h3><button type="button" className="jl-icon" onClick={onClose} aria-label="Close"><X size={17} /></button></header>
    <div className="jl-form-body"><label>Category name<input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && t.trim()) onSave(t.trim()); }} autoFocus /></label></div>
    <footer><span className="jl-grow" /><button type="button" className="jl-btn" onClick={onClose}>Cancel</button><button type="button" className="jl-btn primary" disabled={!t.trim()} onClick={() => onSave(t.trim())}>Save</button></footer>
  </div></div>;
}
