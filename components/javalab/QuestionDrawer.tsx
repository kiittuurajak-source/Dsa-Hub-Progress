'use client';
// One question opened from any list: its content, status, bookmark, personal notes, revision ticks and (for coding questions) the Java editor.
import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Code2, Pencil, Trash2, X } from 'lucide-react';
import type { LabQuestion } from '@/lib/javalab/data';
import type { JavaLabStore } from './useJavaLabStore';
import { QuestionBody } from './QuestionBody';
import { RevisionPanel } from '@/components/RevisionTracker';
import { Chip, ModeMenu, statusView, useEscape } from './ui';

export function QuestionDrawer({ q, list, store, onClose, onNavigate, onEditor, onEdit, onDelete }: { q: LabQuestion; list: LabQuestion[]; store: JavaLabStore; onClose: () => void; onNavigate: (q: LabQuestion) => void; onEditor: (q: LabQuestion) => void; onEdit: (q: LabQuestion) => void; onDelete: (q: LabQuestion) => void }) {
  const it = store.state.items[q.qkey]; const coding = q.kind !== 'oops' || !!q.isTask; const sv = statusView(it, coding); const solved = it?.status === 'solved';
  const idx = list.findIndex((x) => x.qkey === q.qkey); const prev = list[idx - 1], next = list[idx + 1];
  const [notes, setNotes] = useState(it?.notes || ''); const dirty = useRef(false); const timer = useRef<any>(null); const storeRef = useRef(store); storeRef.current = store;
  const [menu, setMenu] = useState<DOMRect | null>(null);
  useEffect(() => { setNotes(storeRef.current.state.items[q.qkey]?.notes || ''); dirty.current = false; }, [q.qkey]);
  useEffect(() => { store.markOpened(q.qkey); }, [q.qkey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const notesRef = useRef(notes); notesRef.current = notes;
  const flushNotes = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } if (dirty.current) { dirty.current = false; storeRef.current.setNotes(q.qkey, notesRef.current); } };
  useEffect(() => () => flushNotes(), [q.qkey]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEscape(() => { if (menu) setMenu(null); else { flushNotes(); onClose(); } });
  const edit = (v: string) => { setNotes(v); dirty.current = true; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flushNotes, 800); };
  const go = (x?: LabQuestion) => { if (x) { flushNotes(); onNavigate(x); } };
  const label = q.isTask ? 'task' : 'question';
  return <div className="jl-overlay" role="dialog" aria-modal="true" aria-label={q.title} onMouseDown={(e) => { if (e.target === e.currentTarget) { flushNotes(); onClose(); } }}>
    <aside className="jl-drawer">
      <header className="jl-drawer-head">
        <div><span className="jl-eyebrow">{q.module} · {q.groupTitle}</span><h2>{q.title}</h2><div className="jl-drawer-meta"><span className={`jl-status ${sv.cls}`}>{sv.text}</span>{q.custom && <Chip tone="info">Mine</Chip>}{q.edited && <Chip tone="hint">Edited</Chip>}</div></div>
        <button type="button" className="jl-icon" onClick={() => { flushNotes(); onClose(); }} aria-label="Close"><X size={18} /></button>
      </header>
      <div className="jl-drawer-actions">
        <button type="button" className={`jl-btn${solved ? ' primary' : ''}`} onClick={(e) => setMenu(e.currentTarget.getBoundingClientRect())} aria-haspopup="dialog">{solved ? `✓ ${coding ? 'Solved' : 'Completed'}` : (coding ? 'Mark solved' : 'Mark completed')}</button>
        <button type="button" className={`jl-btn${it?.bookmarked ? ' on' : ''}`} onClick={() => store.toggleBookmark(q.qkey)} aria-pressed={!!it?.bookmarked}>{it?.bookmarked ? <><BookmarkCheck size={15} /> Bookmarked</> : <><Bookmark size={15} /> Bookmark</>}</button>
        {(coding || q.raw.code_example?.code) && <button type="button" className="jl-btn accent" onClick={() => { flushNotes(); onEditor(q); }}><Code2 size={15} /> {coding ? 'Open Java editor' : 'Try the code in the editor'}</button>}
        <button type="button" className="jl-btn" onClick={() => { flushNotes(); onEdit(q); }}><Pencil size={15} /> Edit</button>
        {q.custom && <button type="button" className="jl-btn danger" onClick={() => { flushNotes(); onDelete(q); }}><Trash2 size={15} /> Delete</button>}
      </div>
      <div className="jl-drawer-scroll">
        <QuestionBody q={q} />
        <RevisionPanel qkey={q.qkey} idleText={`Revisions (Day 5 · 10 · 15) start when you mark this ${label} ${coding ? 'solved' : 'completed'}`} />
        <section className="jl-qblock"><h4>Personal notes</h4>
          <textarea className="jl-textarea" value={notes} onChange={(e) => edit(e.target.value)} onBlur={flushNotes} maxLength={20000} placeholder="Write your own notes…" aria-label="Personal notes" />
          <span className="jl-muted">Saved automatically to your account.</span></section>
      </div>
      <footer className="jl-drawer-foot">
        <button type="button" className="jl-btn" disabled={!prev} onClick={() => go(prev)}><ChevronLeft size={15} /> Previous</button>
        <span className="jl-muted">{idx + 1} / {list.length}</span>
        <button type="button" className="jl-btn" disabled={!next} onClick={() => go(next)}>Next <ChevronRight size={15} /></button>
      </footer>
    </aside>
    {menu && <ModeMenu anchor={menu} kind={coding ? 'coding' : 'learn'} current={it?.solve_mode} solved={solved} onPick={(m) => { store.markSolved(q.qkey, m); setMenu(null); }} onUnsolve={() => { store.markUnsolved(q.qkey); setMenu(null); }} onClose={() => setMenu(null)} />}
  </div>;
}
