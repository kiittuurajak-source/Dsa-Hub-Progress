'use client';
// One question opened from any list: its content, status, bookmark, personal notes, revision ticks and (for coding questions) the Java editor.
import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Code2, X } from 'lucide-react';
import { BANKS, type LabQuestion } from '@/lib/javalab/data';
import type { JavaLabStore } from './useJavaLabStore';
import { QuestionBody } from './QuestionBody';
import { RevisionPanel, StatusPill } from '@/components/RevisionTracker';
import { useEscape } from './ui';

export function QuestionDrawer({ q, store, onClose, onNavigate, onEditor }: { q: LabQuestion; store: JavaLabStore; onClose: () => void; onNavigate: (q: LabQuestion) => void; onEditor: (q: LabQuestion) => void }) {
  const it = store.state.items[q.qkey]; const status = it?.status || 'todo'; const coding = q.kind !== 'oops';
  const bank = BANKS[q.kind]; const idx = bank.questions.findIndex((x) => x.qkey === q.qkey); const prev = bank.questions[idx - 1], next = bank.questions[idx + 1];
  const [notes, setNotes] = useState(it?.notes || ''); const dirty = useRef(false); const timer = useRef<any>(null); const storeRef = useRef(store); storeRef.current = store;
  useEffect(() => { setNotes(storeRef.current.state.items[q.qkey]?.notes || ''); dirty.current = false; }, [q.qkey]);
  useEffect(() => { store.touch(q.qkey); store.markOpened(q.qkey); }, [q.qkey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const flushNotes = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } if (dirty.current) { dirty.current = false; storeRef.current.setNotes(q.qkey, notesRef.current); } };
  const notesRef = useRef(notes); notesRef.current = notes;
  useEffect(() => () => flushNotes(), [q.qkey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (v: string) => { setNotes(v); dirty.current = true; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flushNotes, 800); };
  useEscape(() => { flushNotes(); onClose(); });
  const go = (x?: LabQuestion) => { if (x) { flushNotes(); onNavigate(x); } };
  return <div className="jl-overlay" role="dialog" aria-modal="true" aria-label={q.title} onMouseDown={(e) => { if (e.target === e.currentTarget) { flushNotes(); onClose(); } }}>
    <aside className="jl-drawer">
      <header className="jl-drawer-head">
        <div><span className="jl-eyebrow">{q.module} · {q.groupTitle}</span><h2>{q.title}</h2><div className="jl-drawer-meta"><span className={`jl-status s-${status}`}>{status === 'solved' && !coding ? 'Completed' : status === 'solved' ? 'Solved' : status === 'attempted' ? 'Attempted' : 'To do'}</span><StatusPill qkey={q.qkey} /></div></div>
        <button type="button" className="jl-icon" onClick={() => { flushNotes(); onClose(); }} aria-label="Close"><X size={18} /></button>
      </header>
      <div className="jl-drawer-actions">
        <button type="button" className={`jl-btn${status === 'solved' ? ' primary' : ''}`} onClick={() => store.setStatus(q.qkey, status === 'solved' ? 'todo' : 'solved')} aria-pressed={status === 'solved'}>{status === 'solved' ? (coding ? '✓ Solved' : '✓ Completed') : (coding ? 'Mark solved' : 'Mark completed')}</button>
        <button type="button" className={`jl-btn${it?.bookmarked ? ' on' : ''}`} onClick={() => store.toggleBookmark(q.qkey)} aria-pressed={!!it?.bookmarked}>{it?.bookmarked ? <><BookmarkCheck size={15} /> Bookmarked</> : <><Bookmark size={15} /> Bookmark</>}</button>
        {(coding || q.raw.code_example?.code) && <button type="button" className="jl-btn accent" onClick={() => { flushNotes(); onEditor(q); }}><Code2 size={15} /> {coding ? 'Open Java editor' : 'Try the code in the editor'}</button>}
      </div>
      <div className="jl-drawer-scroll">
        <QuestionBody q={q} />
        <RevisionPanel qkey={q.qkey} />
        <section className="jl-qblock"><h4>Personal notes</h4>
          <textarea className="jl-textarea" value={notes} onChange={(e) => edit(e.target.value)} onBlur={flushNotes} maxLength={20000} placeholder="Write your own notes for this question…" aria-label="Personal notes" />
          <span className="jl-muted">Saved automatically to your account.</span></section>
      </div>
      <footer className="jl-drawer-foot">
        <button type="button" className="jl-btn" disabled={!prev} onClick={() => go(prev)}><ChevronLeft size={15} /> Previous</button>
        <span className="jl-muted">{idx + 1} / {bank.questions.length}</span>
        <button type="button" className="jl-btn" disabled={!next} onClick={() => go(next)}>Next <ChevronRight size={15} /></button>
      </footer>
    </aside>
  </div>;
}
