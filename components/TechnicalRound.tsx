'use client';
// Technical Round (Computer Networks, OOPS, Operating System, DBMS, HR Round).
// Pure UI: all data comes in as props (questions from lib/technicalRound, saved rows from Supabase via the page).
// Only the app's existing theme variables and classes are used, so every theme works without extra colours.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft, Atom, Bookmark, BookmarkCheck, BookOpen, Boxes, Check, ChevronLeft, ChevronRight, Cpu, Database, FileCode, FolderPlus, Globe, Layers, ListChecks, MessagesSquare, Network, NotebookPen, Palette, Pencil, Plus, RotateCcw, Save, Server, Target, Trash2, X } from 'lucide-react';
import { TechRevisionRow, StatusPill } from './RevisionTracker';
import { techQKey } from '@/lib/revision';
import { MAX_REVISIONS, EMPTY_TECH_ROW, allTechQuestions, overallStats, statsFor, subjectStats, techKey } from '../lib/technicalTypes';
import type { TechCategory, TechProgress, TechQuestion, TechRow, TechSubject, TechSubjectKey } from '../lib/technicalTypes';
import { CategoryForm, ConfirmDialog, CourseForm, CourseIcon, QuestionForm } from './TechnicalManage';
import type { TechManage } from './TechnicalManage';

// The Markdown renderer is only downloaded when an answer is opened.
const TechMarkdown = dynamic(() => import('./TechMarkdown'), { ssr: false, loading: () => <div className="tech-md ghost">Loading…</div> });

export type TechView = { subject: TechSubjectKey | null; category: string | null };
export type TechOpen = { subject: TechSubjectKey; id: number } | null;
export type TechHandlers = {
  onRevise: (subject: TechSubjectKey, id: number) => void;
  onResetRevisions: (subject: TechSubjectKey, id: number) => void;
  onBookmark: (subject: TechSubjectKey, id: number) => void;
  onSaveNotes: (subject: TechSubjectKey, id: number, text: string) => void;
  onAddRevision: (subject: TechSubjectKey, id: number) => void;
  onArchiveRevision: (subject: TechSubjectKey, id: number, archived: boolean) => void;
};

const SUBJECT_ICON: Record<string, React.ReactNode> = {
  computer_networks: <Network size={20} />, oops: <Boxes size={20} />, operating_system: <Cpu size={20} />, dbms: <Database size={20} />, hr: <MessagesSquare size={20} />,
  javascript: <FileCode size={20} />, nodejs_express: <Server size={20} />, html: <Globe size={20} />, css: <Palette size={20} />, react: <Atom size={20} />, dsa_theory: <Layers size={20} />,
};
// Built-in subjects have a fixed icon; courses created on the website use the icon that was picked for them.
const subjectIcon = (s: TechSubject): React.ReactNode => (s.custom ? <CourseIcon name={s.icon} size={20} /> : SUBJECT_ICON[s.key] || <BookOpen size={20} />);
const rowOf = (p: TechProgress, q: { subject: TechSubjectKey; id: number }): TechRow => p[techKey(q.subject, q.id)] || EMPTY_TECH_ROW(q.subject, q.id);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Short preview for the question cards: the first words of the English answer with Markdown symbols removed.
// (An answer that is only a table is previewed from the table's cells.)
function previewOf(q: TechQuestion, max = 170): string {
  const prose = (t: string) => t.replace(/```[\s\S]*?```/g, ' ').replace(/^\s*\|.*\|\s*$/gm, ' ').replace(/^\s*([-*•]|\d+[.)])\s+/gm, '').replace(/[*_`#>|]/g, '').replace(/\s+/g, ' ').trim();
  const table = (t: string) => t.split('\n').filter((l) => /^\s*\|.*\|\s*$/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l))
    .map((l) => l.split('|').map((c) => c.replace(/[*_`]/g, '').trim()).filter(Boolean).join(' · ')).join(' ; ');
  const t = [prose(q.english), table(q.english), prose(q.hinglish), table(q.hinglish)].find((x) => x.length >= 12) || prose(q.english) || table(q.english);
  return t.length > max ? t.slice(0, max).trimEnd() + '…' : t;
}

function Bar({ pct, label }: { pct: number; label?: string }) {
  return <div className="track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}><div className="fill" style={{ width: `${pct}%` }} /></div>;
}
function Stat({ title, value, meta, icon, tone }: { title: string; value: string; meta: string; icon: React.ReactNode; tone: string }) {
  return <div className={`stat-card tone-${tone}`}><div className="stat-icon">{icon}</div><div><span>{title}</span><strong>{value}</strong><small>{meta}</small></div></div>;
}

// ---- 3-level revision control: 1 tick (amber) -> 2 ticks (blue) -> 3 ticks (green, final). Colours come from theme variables. ----
function RevisionButton({ count, onClick, compact }: { count: number; onClick: () => void; compact?: boolean }) {
  const done = count >= MAX_REVISIONS;
  const title = count === 0 ? 'Mark revision 1' : done ? 'Completed — all 3 revisions done' : `Revision ${count} of 3 — click to mark revision ${count + 1}`;
  const text = count === 0 ? 'Mark revised' : done ? 'Completed' : `Revised ${count}/3`;
  return (
    <button type="button" className={`tech-rev lvl-${count} ${compact ? 'compact' : ''}`} title={title} aria-label={title} aria-disabled={done}
      onClick={(e) => { e.stopPropagation(); if (!done) onClick(); }}>
      <span className="tech-ticks" aria-hidden="true">{[1, 2, 3].map((n) => <Check key={n} size={compact ? 13 : 15} className={n <= count ? 'on' : ''} />)}</span>
      {!compact && <span className="tech-rev-text">{text}</span>}
    </button>
  );
}
function BookmarkButton({ on, onClick, label }: { on: boolean; onClick: () => void; label?: boolean }) {
  return (
    <button type="button" className={`tech-bm ${on ? 'on' : ''}`} aria-pressed={on} title={on ? 'Remove bookmark' : 'Bookmark this question'} aria-label={on ? 'Remove bookmark' : 'Bookmark this question'}
      onClick={(e) => { e.stopPropagation(); onClick(); }}>
      {on ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}{label && <span>{on ? 'Bookmarked' : 'Bookmark'}</span>}
    </button>
  );
}

// ---- Question card ----
function QuestionCard({ q, row, h, onOpen, onEdit, onDelete }: { q: TechQuestion; row: TechRow; h: TechHandlers; onOpen: () => void; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <article className={`panel tech-q lvl-${row.revision_count}`}>
      <button type="button" className="tech-q-main" onClick={onOpen} aria-label={`Open question ${q.id}: ${q.question}`}>
        <span className="tech-id">Q{q.id}</span>
        <span className="tech-q-body"><strong>{q.question}{q.custom && <span className="badge tech-mine">My question</span>}</strong><span className="tech-preview">{previewOf(q)}</span></span>
      </button>
      <div className="tech-q-actions">
        {q.custom && onEdit && <button type="button" className="tech-tool" title="Edit question" aria-label="Edit question" onClick={(e) => { e.stopPropagation(); onEdit(); }}><Pencil size={14} /></button>}
        {q.custom && onDelete && <button type="button" className="tech-tool danger" title="Delete question" aria-label="Delete question" onClick={(e) => { e.stopPropagation(); onDelete(); }}><Trash2 size={14} /></button>}
        <StatusPill qkey={techQKey(q.subject, q.id)} compact />
        <BookmarkButton on={row.bookmarked} onClick={() => h.onBookmark(q.subject, q.id)} />
        <RevisionButton count={row.revision_count} compact onClick={() => h.onRevise(q.subject, q.id)} />
      </div>
    </article>
  );
}

// ---- Notes box: add / edit / save. Saves automatically a moment after typing, and when the question is closed or changed. ----
function NotesBox({ keyId, value, onSave }: { keyId: string; value: string; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [status, setStatus] = useState<'saved' | 'dirty'>('saved');
  const draftRef = useRef(value), savedRef = useRef(value), saveRef = useRef(onSave);
  saveRef.current = onSave;
  // a different question: start from its saved notes
  useEffect(() => {
    draftRef.current = value; savedRef.current = value; setDraft(value); setStatus('saved');
    const saveForThisQuestion = onSave;                       // bound to THIS question (captured now)
    return () => { if (draftRef.current !== savedRef.current) saveForThisQuestion(draftRef.current); };   // don't lose typing on close / next
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyId]);
  // notes updated elsewhere (another device) while nothing is being typed here
  useEffect(() => { if (draftRef.current === savedRef.current && value !== draftRef.current) { draftRef.current = value; savedRef.current = value; setDraft(value); } }, [value]);
  const flush = () => { if (draftRef.current !== savedRef.current) { savedRef.current = draftRef.current; saveRef.current(draftRef.current); } setStatus('saved'); };
  useEffect(() => {
    if (draft === savedRef.current) return;
    setStatus('dirty');
    const t = setTimeout(flush, 900);
    return () => clearTimeout(t);
  }, [draft]);
  return (
    <div className="tech-notes">
      <textarea value={draft} placeholder="Write your own notes for this question…" aria-label="Personal notes"
        onChange={(e) => { draftRef.current = e.target.value; setDraft(e.target.value); }} onBlur={flush} />
      <div className="tech-notes-foot">
        <span className={`tech-save-state ${status}`}>{status === 'dirty' ? 'Unsaved changes…' : draft.trim() ? 'Saved ✓' : 'Nothing saved yet'}</span>
        <button type="button" className="notes-btn" onClick={flush} disabled={status === 'saved'}><Save size={14} /> Save notes</button>
      </div>
    </div>
  );
}

// ---- Full question details ----
function QuestionDetail({ subject, q, siblings, row, h, onClose, onOpenOther, onEdit, onDelete }: { subject: TechSubject; q: TechQuestion; siblings: TechQuestion[]; row: TechRow; h: TechHandlers; onClose: () => void; onOpenOther: (id: number) => void; onEdit?: () => void; onDelete?: () => void }) {
  const idx = siblings.findIndex((x) => x.id === q.id);
  const prev = idx > 0 ? siblings[idx - 1] : null, next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const [confirmReset, setConfirmReset] = useState(false);
  const bodyRef = useRef<HTMLElement>(null);
  useEffect(() => { setConfirmReset(false); bodyRef.current?.scrollTo({ top: 0 }); }, [q.id, q.subject]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const done = row.revision_count >= MAX_REVISIONS;
  return (
    <div className="overlay tech-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="drawer tech-drawer" ref={bodyRef} role="dialog" aria-modal="true" aria-label={`Question ${q.id}`}>
        <div className="drawer-head">
          <div>
            <div className="eyebrow">{subject.name.toUpperCase()}</div>
            <div className="tech-crumbs"><span>{q.category}</span>{q.subcategory && <span className="badge">{q.subcategory}</span>}</div>
          </div>
          <div className="tech-head-actions">
            {q.custom && onEdit && <button type="button" className="notes-btn" onClick={onEdit}><Pencil size={14} /> Edit</button>}
            {q.custom && onDelete && <button type="button" className="notes-btn tech-danger-btn" onClick={onDelete}><Trash2 size={14} /> Delete</button>}
            <button className="close" onClick={onClose} aria-label="Close"><X size={18} /></button>
          </div>
        </div>

        <div className="tech-title"><span className="tech-id big">Q{q.id}</span><h2>{q.question}</h2></div>

        <section className="tech-tracker" aria-label="Revision tracker">
          <div className="tech-tracker-main">
            <div><strong>Revision tracker</strong><span>{done ? 'All 3 revisions done — this question is completed.' : `${row.revision_count} of 3 revisions done.`}</span></div>
            <div className="tech-tracker-actions">
              <RevisionButton count={row.revision_count} onClick={() => h.onRevise(q.subject, q.id)} />
              <BookmarkButton on={row.bookmarked} label onClick={() => h.onBookmark(q.subject, q.id)} />
            </div>
          </div>
          {row.revision_count > 0 && (confirmReset
            ? <div className="tech-reset"><span>Reset revisions for this question to 0?</span><button type="button" className="notes-btn" onClick={() => { h.onResetRevisions(q.subject, q.id); setConfirmReset(false); }}>Yes, reset</button><button type="button" className="notes-btn" onClick={() => setConfirmReset(false)}>Cancel</button></div>
            : <button type="button" className="tech-reset-link" onClick={() => setConfirmReset(true)}><RotateCcw size={12} /> Reset revisions</button>)}
        </section>

        <section className="tech-sec"><h3>English answer</h3><TechMarkdown text={q.english} /></section>
        <section className="tech-sec"><h3>Hinglish answer</h3><TechMarkdown text={q.hinglish} /></section>
        {q.code && (
          <section className="tech-sec"><h3>Code example{q.code.language && <span className="badge">{q.code.language}</span>}</h3>
            <pre className="tech-code"><code>{q.code.snippet}</code></pre>
          </section>
        )}
        <section className="tech-sec"><h3>Personal notes</h3><NotesBox keyId={techKey(q.subject, q.id)} value={row.notes} onSave={(t) => h.onSaveNotes(q.subject, q.id, t)} /></section>
        <TechRevisionRow qkey={techQKey(q.subject, q.id)} added={!!row.rev_started_on || row.revision_count > 0} archived={!!row.rev_archived} onAdd={() => h.onAddRevision(q.subject, q.id)} onRestore={() => h.onArchiveRevision(q.subject, q.id, false)} />

        <div className="tech-pager">
          <button type="button" className="notes-btn" disabled={!prev} onClick={() => prev && onOpenOther(prev.id)}><ChevronLeft size={15} /> {prev ? `Q${prev.id}` : 'Previous'}</button>
          <span>{idx + 1} / {siblings.length} in this category</span>
          <button type="button" className="notes-btn" disabled={!next} onClick={() => next && onOpenOther(next.id)}>{next ? `Q${next.id}` : 'Next'} <ChevronRight size={15} /></button>
        </div>
      </aside>
    </div>
  );
}

// ---- Quick revision material that ships inside each JSON file (full forms / keywords, important topics, tips) ----
function Extras({ subject }: { subject: TechSubject }) {
  const e = subject.extras;
  if (!e.fullForms && !e.practice && e.lists.every((l) => l.items.length === 0) && e.notes.every((n) => !n.text)) return null;
  return (
    <details className="panel tech-extra">
      <summary><ListChecks size={16} /> Quick revision &amp; interview tips</summary>
      <div className="tech-extra-body">
        {e.fullForms && e.fullForms.rows.length > 0 && (
          <div><h4>{e.fullForms.title}</h4>
            <div className="tech-table-wrap"><table><thead><tr><th>{e.fullForms.headA}</th><th>{e.fullForms.headB}</th></tr></thead>
              <tbody>{e.fullForms.rows.map(([a, b], i) => <tr key={i}><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div></div>
        )}
        {e.lists.filter((l) => l.items.length > 0).map((l) => <div key={l.title}><h4>{l.title}</h4><ul>{l.items.map((it, i) => <li key={i}>{it}</li>)}</ul></div>)}
        {e.practice && <div><h4>{e.practice.title}</h4><ol className="tech-practice">{e.practice.items.map((it, i) => <li key={i}><strong>{it.title}</strong>{it.description && <p>{it.description}</p>}{it.code && <pre className="tech-code"><code>{it.code}</code></pre>}</li>)}</ol></div>}
        {e.notes.filter((n) => n.text).map((n) => <div key={n.title} className="tech-tip"><strong>{n.title}</strong><p>{n.text}</p></div>)}
      </div>
    </details>
  );
}

// ================= Main page: subjects -> categories -> questions =================
type FormState =
  | { kind: 'course'; edit?: TechSubject }
  | { kind: 'category'; subject: TechSubject; edit?: TechCategory }
  | { kind: 'question'; subject: TechSubject; category: TechCategory; edit?: TechQuestion }
  | { kind: 'delete'; title: string; body: React.ReactNode; confirm: string; run: () => Promise<string | null> };

export function TechnicalRound({ subjects, progress, view, setView, open, setOpen, handlers, manage }: { subjects: TechSubject[] | null; progress: TechProgress; view: TechView; setView: (v: TechView) => void; open: TechOpen; setOpen: (o: TechOpen) => void; handlers: TechHandlers; manage: TechManage }) {
  const [form, setForm] = useState<FormState | null>(null);
  const subject = subjects?.find((s) => s.key === view.subject) || null;
  const category = subject?.categories.find((c) => c.key === view.category) || null;
  const total = useMemo(() => (subjects ? overallStats(subjects, progress) : null), [subjects, progress]);
  const openSubject = open && subjects ? subjects.find((s) => s.key === open.subject) || null : null;
  const openQuestion = open && openSubject ? allTechQuestions(openSubject).find((q) => q.id === open.id) || null : null;
  const openSiblings = openSubject && openQuestion ? openSubject.categories.find((c) => c.key === openQuestion.categoryKey)?.questions || [] : [];

  if (!subjects) return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">INTERVIEW PREPARATION</div><h1>Technical Round</h1><p>Loading questions…</p></div></div></div>;

  // ---- own content: forms and delete confirmations ----
  const askDelete = (title: string, body: React.ReactNode, confirm: string, run: () => Promise<string | null>, after: () => void) =>
    setForm({ kind: 'delete', title, body, confirm, run: async () => { const err = await run(); if (!err) after(); return err; } });
  const deleteCourse = (s: TechSubject) => askDelete(`Delete course "${s.name}"?`,
    <p>This permanently deletes the course with its {s.categories.length} {s.categories.length === 1 ? 'category' : 'categories'}, {plural(s.total, 'question')} and all your revisions, bookmarks and notes for them. This cannot be undone.</p>,
    'Delete course', () => manage.deleteCourse(s.key), () => { if (view.subject === s.key) setView({ subject: null, category: null }); if (open && open.subject === s.key) setOpen(null); });
  const deleteCategory = (sub: TechSubject, c: TechCategory) => askDelete(`Delete category "${c.name}"?`,
    <p>This permanently deletes the category with its {plural(c.questions.length, 'question')} and all your revisions, bookmarks and notes for them. This cannot be undone.</p>,
    'Delete category', () => manage.deleteCategory(c.id!), () => { if (view.subject === sub.key && view.category === c.key) setView({ subject: sub.key, category: null }); if (open && open.subject === sub.key && openQuestion?.categoryKey === c.key) setOpen(null); });
  const deleteQuestion = (q: TechQuestion) => askDelete(`Delete question Q${q.id}?`,
    <p><strong>{q.question}</strong><br />Your revisions, bookmark and notes for this question are deleted too. This cannot be undone.</p>,
    'Delete question', () => manage.deleteQuestion(q.subject, q.id), () => { if (open && open.subject === q.subject && open.id === q.id) setOpen(null); });
  const editQuestion = (sub: TechSubject, q: TechQuestion) => { const cat = sub.categories.find((c) => c.key === q.categoryKey); if (cat) setForm({ kind: 'question', subject: sub, category: cat, edit: q }); };

  const detail = openSubject && openQuestion && (
    <QuestionDetail subject={openSubject} q={openQuestion} siblings={openSiblings} row={rowOf(progress, openQuestion)} h={handlers}
      onEdit={() => editQuestion(openSubject, openQuestion)} onDelete={() => deleteQuestion(openQuestion)}
      onClose={() => setOpen(null)} onOpenOther={(id) => { setOpen({ subject: openSubject.key, id }); const q = openSiblings.find((x) => x.id === id); if (q) setView({ subject: openSubject.key, category: q.categoryKey }); }} />
  );
  let formUi: React.ReactNode = null;
  if (form?.kind === 'course') {
    const e = form.edit;
    formUi = <CourseForm initial={e ? { id: e.key, name: e.name, description: e.description || '', icon: e.icon || 'book' } : undefined} onSubmit={manage.saveCourse} onClose={() => setForm(null)} />;
  } else if (form?.kind === 'category') {
    const { subject: sub, edit } = form;
    formUi = <CategoryForm initial={edit ? { id: edit.id!, name: edit.name } : undefined} subjectName={sub.name} takenNames={sub.categories.filter((c) => c.key !== edit?.key).map((c) => c.name)}
      onSubmit={(name) => manage.saveCategory({ id: edit?.id, subject: sub.key, name })} onClose={() => setForm(null)} />;
  } else if (form?.kind === 'question') {
    const { subject: sub, category: cat, edit } = form;
    const taken = new Set(allTechQuestions(sub).map((q) => q.id));
    formUi = <QuestionForm subjectName={sub.name} categoryName={cat.name} takenIds={taken} suggestedId={Math.max(0, ...taken) + 1}
      initial={edit ? { question_id: edit.id, question: edit.question, english: edit.english, hinglish: edit.hinglish, code_language: edit.code?.language || '', code_snippet: edit.code?.snippet || '', subcategory: edit.subcategory || '' } : undefined}
      onSubmit={(v) => manage.saveQuestion({ ...v, isNew: !edit, subject: sub.key, category_id: cat.custom ? cat.id! : null, builtin_category: cat.custom ? null : cat.name })} onClose={() => setForm(null)} />;
  } else if (form?.kind === 'delete') {
    formUi = <ConfirmDialog title={form.title} body={form.body} confirmText={form.confirm} onConfirm={form.run} onClose={() => setForm(null)} />;
  }

  // 1) Subject cards
  if (!subject) {
    return (
      <div className="page-stack">
        <div className="page-title-row"><div><div className="eyebrow">INTERVIEW PREPARATION</div><h1>Technical Round</h1><p>Pick a subject. Revise every question three times to complete it.</p></div>
          <div className="title-actions">{total && <span className="badge">{total.completed} / {total.total} completed</span>}<button type="button" className="primary" onClick={() => setForm({ kind: 'course' })}><Plus size={16} /> Add course</button></div></div>
        {total && <section className="panel tech-overall"><div className="tech-overall-top"><strong>Overall progress</strong><span>{total.completed} of {total.total} questions completed · {total.pct}%</span></div><Bar pct={total.pct} label="Overall Technical Round progress" /></section>}
        <div className="tech-grid">
          {subjects.map((s) => {
            const st = subjectStats(s, progress);
            return (
              <div className="tech-card-shell" key={s.key}>
                <button type="button" className="panel tech-card" onClick={() => setView({ subject: s.key, category: null })}>
                  <span className="stat-icon tech-card-icon">{subjectIcon(s)}</span>
                  <span className="tech-card-body">
                    <strong>{s.name}{s.custom && <span className="badge tech-mine">My course</span>}</strong>
                    {s.custom && s.description && <span className="tech-card-desc">{s.description}</span>}
                    <span className="tech-card-meta">{plural(st.total, 'question')} · {s.categories.length} {s.categories.length === 1 ? 'category' : 'categories'}</span>
                    <Bar pct={st.pct} label={`${s.name} progress`} />
                    <span className="tech-card-prog"><b>{st.completed}/{st.total}</b> completed <em>{st.pct}%</em></span>
                  </span>
                  <ChevronRight size={18} className="tech-card-arrow" />
                </button>
                {s.custom && <div className="tech-card-tools">
                  <button type="button" className="tech-tool" title="Edit course" aria-label={`Edit course ${s.name}`} onClick={() => setForm({ kind: 'course', edit: s })}><Pencil size={14} /></button>
                  <button type="button" className="tech-tool danger" title="Delete course" aria-label={`Delete course ${s.name}`} onClick={() => deleteCourse(s)}><Trash2 size={14} /></button>
                </div>}
              </div>
            );
          })}
        </div>
        {detail}
        {formUi}
      </div>
    );
  }

  const crumbs = (
    <nav className="tech-crumb-nav" aria-label="Breadcrumb">
      <button type="button" onClick={() => setView({ subject: null, category: null })}>Technical Round</button><ChevronRight size={13} />
      {category ? <><button type="button" onClick={() => setView({ subject: subject.key, category: null })}>{subject.name}</button><ChevronRight size={13} /><span aria-current="page">{category.name}</span></> : <span aria-current="page">{subject.name}</span>}
    </nav>
  );

  // 2) Category cards
  if (!category) {
    const st = subjectStats(subject, progress);
    return (
      <div className="page-stack">
        {crumbs}
        <div className="page-title-row"><div><div className="eyebrow">TECHNICAL ROUND</div><h1>{subject.name}</h1><p>{subject.custom && subject.description ? `${subject.description} · ` : ''}{plural(st.total, 'question')} in {st.categories.length} {st.categories.length === 1 ? 'category' : 'categories'} · {st.completed} completed ({st.pct}%)</p></div>
          <div className="title-actions"><button type="button" className="notes-btn" onClick={() => setView({ subject: null, category: null })}><ArrowLeft size={14} /> All subjects</button>
            <button type="button" className="primary" onClick={() => setForm({ kind: 'category', subject })}><FolderPlus size={16} /> Create category</button></div></div>
        {subject.categories.length === 0 && <section className="panel tech-empty"><strong>No categories yet</strong><p>Create your first category, then add your questions inside it.</p><button type="button" className="primary" onClick={() => setForm({ kind: 'category', subject })}><FolderPlus size={16} /> Create category</button></section>}
        <div className="tech-grid">
          {subject.categories.map((c, i) => {
            const cs = st.categories[i];
            return (
              <div className="tech-card-shell" key={c.key}>
                <button type="button" className="panel tech-card" onClick={() => setView({ subject: subject.key, category: c.key })}>
                  <span className="tech-card-body">
                    <strong>{c.name}{c.custom && <span className="badge tech-mine">Mine</span>}</strong>
                    <span className="tech-card-meta">{plural(cs.total, 'question')} · {cs.completed} completed</span>
                    <Bar pct={cs.pct} label={`${c.name} progress`} />
                    <span className="tech-card-prog"><b>{cs.completed}/{cs.total}</b> completed <em>{cs.pct}%</em></span>
                  </span>
                  <ChevronRight size={18} className="tech-card-arrow" />
                </button>
                {c.custom && <div className="tech-card-tools">
                  <button type="button" className="tech-tool" title="Edit category" aria-label={`Edit category ${c.name}`} onClick={() => setForm({ kind: 'category', subject, edit: c })}><Pencil size={14} /></button>
                  <button type="button" className="tech-tool danger" title="Delete category" aria-label={`Delete category ${c.name}`} onClick={() => deleteCategory(subject, c)}><Trash2 size={14} /></button>
                </div>}
              </div>
            );
          })}
        </div>
        <Extras subject={subject} />
        {detail}
        {formUi}
      </div>
    );
  }

  // 3) Question cards (grouped by subcategory when the data has one)
  const cs = statsFor(category.questions, progress);
  const groups: { title: string | null; qs: TechQuestion[] }[] = [];
  for (const q of category.questions) {
    let g = groups.find((x) => x.title === q.subcategory);
    if (!g) { g = { title: q.subcategory, qs: [] }; groups.push(g); }
    g.qs.push(q);
  }
  return (
    <div className="page-stack">
      {crumbs}
      <div className="page-title-row"><div><div className="eyebrow">{subject.name.toUpperCase()}</div><h1>{category.name}</h1><p>{plural(cs.total, 'question')} · {cs.completed} completed ({cs.pct}%) · {cs.bookmarked} bookmarked</p></div>
        <div className="title-actions"><button type="button" className="notes-btn" onClick={() => setView({ subject: subject.key, category: null })}><ArrowLeft size={14} /> All categories</button>
          <button type="button" className="primary" onClick={() => setForm({ kind: 'question', subject, category })}><Plus size={16} /> Add question</button></div></div>
      {category.questions.length === 0 && <section className="panel tech-empty"><strong>No questions in this category yet</strong><p>Add your first question with its English and Hinglish answer.</p><button type="button" className="primary" onClick={() => setForm({ kind: 'question', subject, category })}><Plus size={16} /> Add question</button></section>}
      <section className="panel tech-overall"><div className="tech-overall-top"><strong>Category progress</strong><span>{cs.completed} of {cs.total} completed · {cs.pct}%</span></div><Bar pct={cs.pct} label="Category progress" /></section>
      {groups.map((g) => (
        <div key={g.title || 'main'} className="tech-group">
          {g.title && <h3 className="tech-sub-title">{g.title} <span className="badge">{g.qs.length}</span></h3>}
          <div className="tech-list">{g.qs.map((q) => <QuestionCard key={q.id} q={q} row={rowOf(progress, q)} h={handlers} onOpen={() => setOpen({ subject: q.subject, id: q.id })} onEdit={() => editQuestion(subject, q)} onDelete={() => deleteQuestion(q)} />)}</div>
        </div>
      ))}
      {detail}
      {formUi}
    </div>
  );
}

// ================= Progress page section =================
export function TechnicalProgressSection({ subjects, progress }: { subjects: TechSubject[] | null; progress: TechProgress }) {
  const all = useMemo(() => (subjects ? overallStats(subjects, progress) : null), [subjects, progress]);
  const per = useMemo(() => (subjects ? subjects.map((s) => subjectStats(s, progress)) : []), [subjects, progress]);
  return (
    <section className="tech-progress" aria-label="Technical Round progress">
      <div className="tech-section-title"><div className="eyebrow">TECHNICAL ROUND PROGRESS</div><h2>Interview preparation</h2><p>A question is completed after its 3rd revision. Independent from DSA and Placement.</p></div>
      {!all ? <section className="panel"><div className="empty">Loading Technical Round progress…</div></section> : <>
        <div className="stats-grid">
          <Stat title="Total questions" value={String(all.total)} meta={`across ${subjects!.length} subjects`} icon={<Layers />} tone="purple" />
          <Stat title="Completed (3 ticks)" value={`${all.completed} / ${all.total}`} meta="all 3 revisions done" icon={<Target />} tone="green" />
          <Stat title="Remaining" value={String(all.remaining)} meta="not yet at 3 revisions" icon={<ListChecks />} tone="amber" />
          <Stat title="Overall completion" value={`${all.pct}%`} meta="Technical Round" icon={<Check />} tone="red" />
        </div>
        <div className="stats-grid">
          <Stat title="Bookmarked" value={String(all.bookmarked)} meta="saved questions" icon={<BookmarkCheck />} tone="purple" />
          <Stat title="Revised once" value={String(all.once)} meta="1 tick" icon={<Check />} tone="amber" />
          <Stat title="Revised twice" value={String(all.twice)} meta="2 ticks" icon={<Check />} tone="purple" />
          <Stat title="Revised 3 times" value={String(all.completed)} meta="3 ticks · completed" icon={<Check />} tone="green" />
        </div>
        <section className="panel tech-overall"><div className="tech-overall-top"><strong>Overall Technical Round completion</strong><span>{all.completed} / {all.total} · {all.pct}%</span></div><Bar pct={all.pct} label="Overall Technical Round completion" /></section>
        <div className="tech-subject-grid">
          {subjects!.map((s, i) => {
            const st = per[i];
            return (
              <section className="panel tech-subject-panel" key={s.key}>
                <div className="panel-head"><div className="tech-subject-head"><span className="stat-icon">{subjectIcon(s)}</span><div><h2>{s.name}</h2><p>{st.completed} of {st.total} completed · {st.remaining} remaining</p></div></div><span className="badge">{st.pct}%</span></div>
                <Bar pct={st.pct} label={`${s.name} completion`} />
                <div className="chips tech-mini"><span className="badge">1st revision: {st.once}</span><span className="badge">2nd revision: {st.twice}</span><span className="badge">Completed: {st.completed}</span><span className="badge">Bookmarked: {st.bookmarked}</span></div>
                <div className="progress-bars tech-cat-bars">
                  {st.categories.map((c) => (
                    <div className="bar-row" key={c.name}>
                      <div className="bar-label"><span>{c.name}</span><strong>{c.completed}/{c.total} · {c.pct}%</strong></div>
                      <Bar pct={c.pct} label={`${c.name} progress`} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </>}
    </section>
  );
}

// ================= Bookmarks / Notes page section =================
export function TechnicalSavedSection({ subjects, progress, onOpen }: { subjects: TechSubject[] | null; progress: TechProgress; onOpen: (subject: TechSubjectKey, id: number) => void }) {
  const rows = useMemo(() => {
    if (!subjects) return [];
    return subjects.flatMap((s) => allTechQuestions(s).map((q) => ({ s, q, r: rowOf(progress, q) }))).filter((x) => x.r.bookmarked || x.r.notes.trim());
  }, [subjects, progress]);
  return (
    <section className="panel notes-list tech-saved">
      <div className="panel-head"><div><h2>Technical Round</h2><p>Bookmarked questions and your personal notes from Computer Networks, OOPS, OS, DBMS and HR.</p></div></div>
      {!subjects ? <div className="empty">Loading…</div> : rows.length === 0
        ? <div className="empty">No bookmarks or notes in Technical Round yet.</div>
        : rows.map(({ s, q, r }) => (
          <button key={techKey(q.subject, q.id)} className="saved-note" onClick={() => onOpen(q.subject, q.id)}>
            {r.bookmarked ? <BookmarkCheck size={17} /> : <NotebookPen size={17} />}
            <div><strong>{q.question}</strong><span>{s.name} · {q.category}{r.bookmarked ? ' · Bookmarked' : ''}{r.notes.trim() ? ' · Has notes' : ''}{r.revision_count > 0 ? ` · ${r.revision_count}/3 revisions` : ''}</span></div>
            <ChevronRight size={16} />
          </button>
        ))}
    </section>
  );
}
