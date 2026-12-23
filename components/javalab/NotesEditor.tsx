'use client';
// Java Notes — forms to edit a topic (built-in or your own), add a new topic, and add / edit your own category.
import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { emptyNoteFields, topicFields, type NoteCategory, type NoteFields, type NoteTopic } from '@/lib/javalab/notes';
import { AskDialog } from './ui';

export type TopicFormResult = NoteFields & { title: string; cat: string };
const lines = (v: string[]) => v.join('\n');
const toLines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);

export function TopicEditorModal({ mode, cats, catId, topic, onSave, onReset, onDelete, onClose }: {
  mode: 'add' | 'edit'; cats: NoteCategory[]; catId: string; topic?: NoteTopic;
  onSave: (r: TopicFormResult) => void; onReset?: () => void; onDelete?: () => void; onClose: () => void;
}) {
  const init = useMemo(() => { const f = topic ? topicFields(topic) : emptyNoteFields(); return { title: topic?.title || '', cat: topic?.cat || catId, english: f.english, hinglish: f.hinglish, why: f.why, syntax: f.syntax, code: f.code, output: f.output, dryRun: lines(f.dryRun), points: lines(f.points), mistakes: lines(f.mistakes), extra: f.extra }; }, [topic, catId]);
  const [f, setF] = useState(init);
  const [ask, setAsk] = useState<null | 'discard' | 'reset' | 'delete'>(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(init);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const valid = f.title.trim() !== '';
  const submit = () => { if (!valid) return; onSave({ title: f.title.trim(), cat: f.cat, english: f.english.trim(), hinglish: f.hinglish.trim(), why: f.why.trim(), syntax: f.syntax.replace(/\s+$/, ''), code: f.code.replace(/\s+$/, ''), output: f.output.replace(/\s+$/, ''), dryRun: toLines(f.dryRun), points: toLines(f.points), mistakes: toLines(f.mistakes), extra: f.extra.trim() }); };
  const close = () => (dirty ? setAsk('discard') : onClose());
  const canMove = mode === 'add' || !!topic?.custom;
  const builtIn = mode === 'edit' && !topic?.custom;
  return <div className="jl-modal-back" role="presentation"><div className="jl-form-modal jn-form" role="dialog" aria-modal="true" aria-label={mode === 'add' ? 'Add a topic' : 'Edit topic'}>
    <header><h3>{mode === 'add' ? 'Add a new topic' : topic?.custom ? 'Edit your topic' : 'Edit this topic'}</h3><button type="button" className="jl-icon" onClick={close} aria-label="Close"><X size={17} /></button></header>
    <div className="jl-form-body">
      {builtIn && <p className="jn-form-note">You are editing your own copy. The original stays safe — “Reset to original” brings it back any time.</p>}
      <div className="jl-form-row">
        <label>Topic title<input value={f.title} onChange={set('title')} placeholder="e.g. Static keyword" autoFocus maxLength={160} /></label>
        {canMove && <label>Category<select value={f.cat} onChange={set('cat')}>{cats.map((c) => <option key={c.id} value={c.id}>{c.group === 'mine' ? '★ ' : ''}{c.title}</option>)}</select></label>}
      </div>
      <label>Simple English explanation<textarea rows={4} value={f.english} onChange={set('english')} placeholder="Explain it in simple English." /></label>
      <label>Hinglish explanation<textarea rows={4} value={f.hinglish} onChange={set('hinglish')} placeholder="Hinglish me samjhao — jaise dost ko samjhate ho." /></label>
      <label>Why it matters <small>(optional)</small><textarea rows={2} value={f.why} onChange={set('why')} placeholder="Interview me kyun poocha jata hai?" /></label>
      <label>Syntax <small>(optional — code)</small><textarea className="mono code" rows={4} value={f.syntax} onChange={set('syntax')} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={'dataType name = value;'} /></label>
      <label>Example code <small>(optional — a full Java program)</small><textarea className="mono code" rows={9} value={f.code} onChange={set('code')} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello");\n    }\n}'} /></label>
      <label>Expected output <small>(optional)</small><textarea className="mono" rows={3} value={f.output} onChange={set('output')} spellCheck={false} placeholder="Hello" /></label>
      <label>Dry run steps <small>(one step per line)</small><textarea rows={4} value={f.dryRun} onChange={set('dryRun')} placeholder={'Step 1: …\nStep 2: …'} /></label>
      <div className="jl-form-row">
        <label>Important points <small>(one per line)</small><textarea rows={5} value={f.points} onChange={set('points')} /></label>
        <label>Common mistakes <small>(one per line)</small><textarea rows={5} value={f.mistakes} onChange={set('mistakes')} /></label>
      </div>
      <label>Extra note <small>(optional)</small><textarea rows={2} value={f.extra} onChange={set('extra')} /></label>
    </div>
    <footer className="jn-form-foot">
      <button type="button" className="jl-btn primary" onClick={submit} disabled={!valid}>{mode === 'add' ? 'Add topic' : 'Save changes'}</button>
      <button type="button" className="jl-btn" onClick={close}>Cancel</button>
      <span className="jn-form-spacer" />
      {mode === 'edit' && topic?.edited && onReset && <button type="button" className="jl-btn" onClick={() => setAsk('reset')}>Reset to original</button>}
      {mode === 'edit' && topic?.custom && onDelete && <button type="button" className="jl-btn danger" onClick={() => setAsk('delete')}>Delete topic</button>}
    </footer>
    {ask === 'discard' && <AskDialog title="Discard your changes?" text="What you typed in this form has not been saved." yes="Yes, discard" danger onYes={onClose} onNo={() => setAsk(null)} />}
    {ask === 'reset' && <AskDialog title="Reset to the original?" text="Your edits to this topic will be removed and the original notes come back." yes="Yes, reset" danger onYes={() => { setAsk(null); onReset?.(); }} onNo={() => setAsk(null)} />}
    {ask === 'delete' && <AskDialog title="Delete this topic?" text={`“${topic?.title}” will be removed from your notes.`} yes="Yes, delete" danger onYes={() => { setAsk(null); onDelete?.(); }} onNo={() => setAsk(null)} />}
  </div></div>;
}

export function CategoryModal({ mode, cat, onSave, onDelete, onClose }: { mode: 'add' | 'edit'; cat?: NoteCategory; onSave: (title: string, overview: string) => void; onDelete?: () => void; onClose: () => void }) {
  const [title, setTitle] = useState(cat?.title || ''); const [overview, setOverview] = useState(cat?.overview || ''); const [ask, setAsk] = useState(false);
  return <div className="jl-modal-back" role="presentation"><div className="jl-form-modal small" role="dialog" aria-modal="true" aria-label={mode === 'add' ? 'New category' : 'Edit category'}>
    <header><h3>{mode === 'add' ? 'New category' : 'Edit category'}</h3><button type="button" className="jl-icon" onClick={onClose} aria-label="Close"><X size={17} /></button></header>
    <div className="jl-form-body">
      <label>Category name<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. My interview notes" autoFocus maxLength={120} /></label>
      <label>Short description <small>(optional)</small><textarea rows={3} value={overview} onChange={(e) => setOverview(e.target.value)} placeholder="What will this category hold?" /></label>
    </div>
    <footer className="jn-form-foot">
      <button type="button" className="jl-btn primary" disabled={!title.trim()} onClick={() => onSave(title.trim(), overview.trim())}>{mode === 'add' ? 'Create category' : 'Save'}</button>
      <button type="button" className="jl-btn" onClick={onClose}>Cancel</button>
      <span className="jn-form-spacer" />
      {mode === 'edit' && onDelete && <button type="button" className="jl-btn danger" onClick={() => setAsk(true)}>Delete</button>}
    </footer>
    {ask && <AskDialog title="Delete this category?" text="The category and all the topics inside it will be removed from your notes." yes="Yes, delete" danger onYes={() => { setAsk(false); onDelete?.(); }} onNo={() => setAsk(false)} />}
  </div></div>;
}
