'use client';
// Edit a built-in DSA / Placement question: name, description, examples (input / output text) and hint.
// The built-in data is never modified. Your version is stored per user (table question_overrides) and shown instead of the original.
// Examples are display text only — the test cases that check your code in the editor stay exactly as they were.
import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';

export type QOverride = { qkey: string; title: string; description: string; hint: string; examples: { input: string; output: string }[]; updated_at?: string };
type Orig = { title: string; description: string; hint: string; examples: { input: string; output: string }[] };

export function EditBuiltinQuestion({ qkey, qnum, orig, current, onClose, onSave, onReset }: {
  qkey: string; qnum: string; orig: Orig; current?: QOverride;
  onClose: () => void; onSave: (v: QOverride) => Promise<string | null>; onReset: (qkey: string) => Promise<string | null>;
}) {
  const [title, setTitle] = useState(current?.title?.trim() ? current.title : orig.title);
  const [description, setDescription] = useState(current?.description?.trim() ? current.description : orig.description);
  const [hint, setHint] = useState(current?.hint?.trim() ? current.hint : orig.hint);
  const [examples, setExamples] = useState(current?.examples?.length ? current.examples : orig.examples);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const setEx = (i: number, k: 'input' | 'output', v: string) => setExamples(examples.map((e, j) => (j === i ? { ...e, [k]: v } : e)));
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

  async function save() {
    if (!title.trim() || busy) return;
    setBusy(true); setErr('');
    const cleanEx = examples.map((e) => ({ input: e.input.trim(), output: e.output.trim() })).filter((e) => e.input || e.output);
    // a field that is the same as the original is stored empty, so "no change" stays clean
    const e = await onSave({
      qkey, title: title.trim() === orig.title ? '' : title.trim(), description: description.trim() === orig.description.trim() ? '' : description.trim(),
      hint: hint.trim() === orig.hint.trim() ? '' : hint.trim(), examples: same(cleanEx, orig.examples) ? [] : cleanEx,
    });
    setBusy(false);
    if (e) setErr(e); else onClose();
  }
  async function reset() {
    setBusy(true); const e = await onReset(qkey); setBusy(false);
    if (e) setErr(e); else onClose();
  }

  return <div className="overlay"><aside className="drawer add-drawer">
    <div className="drawer-head"><div><div className="eyebrow">EDIT QUESTION · Q{qnum}</div><h2>Edit question</h2></div><button className="close" onClick={onClose}><X size={18} /></button></div>
    <div className="form-grid qform">
      <label className="full">Name<input value={title} autoFocus onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="full">Description<textarea rows={6} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <div className="full ebq-examples">
        <div className="ebq-head"><span>Examples</span><button type="button" className="notes-btn" onClick={() => setExamples([...examples, { input: '', output: '' }])}><Plus size={14} /> Add example</button></div>
        {examples.length === 0 && <p className="pv-empty">No examples. Use “Add example” to write one.</p>}
        {examples.map((ex, i) => <div className="ebq-ex" key={i}>
          <div className="ebq-ex-top"><b>Example {i + 1}</b><button type="button" className="tech-tool danger" title="Remove example" aria-label="Remove example" onClick={() => setExamples(examples.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
          <label>Input<textarea className="mono" rows={2} value={ex.input} onChange={(e) => setEx(i, 'input', e.target.value)} /></label>
          <label>Output<textarea className="mono" rows={2} value={ex.output} onChange={(e) => setEx(i, 'output', e.target.value)} /></label>
        </div>)}
        <p className="ebq-note">Examples are what you see on screen. The test cases that check your code stay the same.</p>
      </div>
      <label className="full">Hint<textarea rows={3} value={hint} onChange={(e) => setHint(e.target.value)} /></label>
    </div>
    {err && <p className="ebq-err">{err}</p>}
    <div className="edit-footer">
      <button type="button" className="danger-btn" disabled={busy || !current} title={current ? 'Go back to the original question' : 'Nothing to reset — this question is unchanged'} onClick={reset}><RotateCcw size={14} /> Reset to original</button>
      <button type="button" className="primary" disabled={!title.trim() || busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
    </div>
  </aside></div>;
}
