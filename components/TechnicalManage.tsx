'use client';
// Create / edit / delete UI for the student's own courses, categories and questions (Technical Round).
// Reuses the app's existing drawer, form-grid, button and theme classes — no colours of its own.
import React, { useEffect, useState } from 'react';
import { Atom, Binary, BookOpen, Brain, Braces, Bug, Calculator, Cloud, Code2, Cog, Cpu, Database, GitBranch, Globe, Layers, Lightbulb, Lock, Palette, Rocket, Server, Shield, Smartphone, Terminal, Wrench, X } from 'lucide-react';

// ---- the course icons you can pick from ----
const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  book: BookOpen, code: Code2, terminal: Terminal, globe: Globe, server: Server, database: Database, cpu: Cpu, layers: Layers, palette: Palette, rocket: Rocket,
  braces: Braces, git: GitBranch, shield: Shield, brain: Brain, atom: Atom, calculator: Calculator, bulb: Lightbulb, wrench: Wrench, mobile: Smartphone, cloud: Cloud,
  lock: Lock, bug: Bug, binary: Binary, cog: Cog,
};
export const COURSE_ICON_KEYS = Object.keys(ICONS);
export function CourseIcon({ name, size = 20 }: { name?: string; size?: number }) {
  const I = ICONS[name || ''] || BookOpen;
  return <I size={size} />;
}

// ---- what the page's save / delete functions look like (each returns an error message, or null when it worked) ----
export type QuestionInput = {
  isNew: boolean; subject: string; question_id: number; category_id: string | null; builtin_category: string | null;
  subcategory: string; question: string; english: string; hinglish: string; code_language: string; code_snippet: string;
};
export type TechManage = {
  saveCourse: (v: { id?: string; name: string; description: string; icon: string }) => Promise<string | null>;
  deleteCourse: (id: string) => Promise<string | null>;
  saveCategory: (v: { id?: string; subject: string; name: string }) => Promise<string | null>;
  deleteCategory: (id: string) => Promise<string | null>;
  saveQuestion: (v: QuestionInput) => Promise<string | null>;
  deleteQuestion: (subject: string, questionId: number) => Promise<string | null>;
};

function Shell({ title, eyebrow, onClose, wide, children }: { title: string; eyebrow: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay tech-overlay tech-form-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className={`drawer add-drawer tech-form ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div><button className="close" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </aside>
    </div>
  );
}
// The message appears next to the Save button; scroll it into view so it is never hidden below a long form.
function Err({ msg }: { msg: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  useEffect(() => { if (msg) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [msg]);
  return msg ? <div ref={ref} className="tech-form-error" role="alert">{msg}</div> : null;
}

// ---- Course (name, description, icon) ----
export function CourseForm({ initial, onSubmit, onClose }: { initial?: { id: string; name: string; description: string; icon: string }; onSubmit: (v: { id?: string; name: string; description: string; icon: string }) => Promise<string | null>; onClose: () => void }) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [icon, setIcon] = useState(initial?.icon || 'book');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (saving) return;
    if (!name.trim()) { setError('Please enter a course name.'); return; }
    setSaving(true); setError('');
    const err = await onSubmit({ id: initial?.id, name: name.trim(), description: description.trim(), icon });
    setSaving(false);
    if (err) setError(err); else onClose();
  };
  return (
    <Shell title={initial ? 'Edit course' : 'Add course'} eyebrow="TECHNICAL ROUND" onClose={onClose}>
      <div className="form-grid">
        <label className="full">Course name<input value={name} maxLength={120} autoFocus placeholder="e.g. Python, Data Structures, System Design" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} /></label>
        <label className="full">Description (optional)<textarea value={description} maxLength={500} rows={3} placeholder="What is this course about?" onChange={(e) => setDescription(e.target.value)} /></label>
        <div className="full tech-icon-field"><span>Icon</span>
          <div className="tech-icon-grid" role="radiogroup" aria-label="Course icon">
            {COURSE_ICON_KEYS.map((k) => <button type="button" key={k} role="radio" aria-checked={icon === k} aria-label={k} title={k} className={`tech-icon-opt ${icon === k ? 'on' : ''}`} onClick={() => setIcon(k)}><CourseIcon name={k} size={18} /></button>)}
          </div>
        </div>
      </div>
      <Err msg={error} />
      <button className="primary wide" disabled={saving || !name.trim()} onClick={submit}>{saving ? 'Saving…' : initial ? 'Save course' : 'Create course'}</button>
    </Shell>
  );
}

// ---- Category (name) ----
export function CategoryForm({ initial, takenNames, subjectName, onSubmit, onClose }: { initial?: { id: string; name: string }; takenNames: string[]; subjectName: string; onSubmit: (name: string) => Promise<string | null>; onClose: () => void }) {
  const [name, setName] = useState(initial?.name || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (saving) return;
    const n = name.trim();
    if (!n) { setError('Please enter a category name.'); return; }
    if (takenNames.some((t) => t.trim().toLowerCase() === n.toLowerCase())) { setError(`"${n}" already exists in ${subjectName}. Choose another name.`); return; }
    setSaving(true); setError('');
    const err = await onSubmit(n);
    setSaving(false);
    if (err) setError(err); else onClose();
  };
  return (
    <Shell title={initial ? 'Edit category' : 'Create category'} eyebrow={subjectName.toUpperCase()} onClose={onClose}>
      <div className="form-grid">
        <label className="full">Category name<input value={name} maxLength={160} autoFocus placeholder="e.g. Basics, Arrays, Interview questions" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} /></label>
      </div>
      <Err msg={error} />
      <button className="primary wide" disabled={saving || !name.trim()} onClick={submit}>{saving ? 'Saving…' : initial ? 'Save category' : 'Create category'}</button>
    </Shell>
  );
}

// ---- Question (id, title, English, Hinglish, code, subcategory) ----
export type QuestionFormInitial = { question_id: number; question: string; english: string; hinglish: string; code_language: string; code_snippet: string; subcategory: string };
export function QuestionForm({ initial, subjectName, categoryName, takenIds, suggestedId, onSubmit, onClose }: {
  initial?: QuestionFormInitial; subjectName: string; categoryName: string; takenIds: Set<number>; suggestedId: number;
  onSubmit: (v: Omit<QuestionInput, 'isNew' | 'subject' | 'category_id' | 'builtin_category'>) => Promise<string | null>; onClose: () => void;
}) {
  const editing = !!initial;
  const [idText, setIdText] = useState(String(initial?.question_id ?? suggestedId));
  const [question, setQuestion] = useState(initial?.question || '');
  const [english, setEnglish] = useState(initial?.english || '');
  const [hinglish, setHinglish] = useState(initial?.hinglish || '');
  const [language, setLanguage] = useState(initial?.code_language || '');
  const [code, setCode] = useState(initial?.code_snippet || '');
  const [sub, setSub] = useState(initial?.subcategory || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (saving) return;
    const id = Number(idText);
    if (!editing) {
      if (!/^\d+$/.test(idText.trim()) || !Number.isSafeInteger(id) || id < 1 || id > 2147483647) { setError('Question ID must be a whole number from 1 upwards.'); return; }
      if (takenIds.has(id)) { setError(`ID ${id} is already used in ${subjectName}. Choose a different ID.`); return; }
    }
    if (!question.trim()) { setError('Please enter the question title.'); return; }
    if (!english.trim()) { setError('Please write the English answer.'); return; }
    if (!hinglish.trim()) { setError('Please write the Hinglish answer.'); return; }
    setSaving(true); setError('');
    const err = await onSubmit({ question_id: editing ? initial!.question_id : id, question: question.trim(), english, hinglish, code_language: language.trim(), code_snippet: code.trim() ? code : '', subcategory: sub.trim() });
    setSaving(false);
    if (err) setError(err); else onClose();
  };
  return (
    <Shell title={editing ? 'Edit question' : 'Add question'} eyebrow={`${subjectName} · ${categoryName}`.toUpperCase()} onClose={onClose} wide>
      <div className="form-grid">
        <label>Question ID<input type="number" min={1} step={1} value={idText} disabled={editing} onChange={(e) => setIdText(e.target.value)} />{editing && <small className="tech-hint">The ID cannot change after the question is created (your revisions and notes are linked to it).</small>}</label>
        <label>Subcategory (optional)<input value={sub} maxLength={160} placeholder="e.g. Inheritance" onChange={(e) => setSub(e.target.value)} /></label>
        <label className="full">Question title<input value={question} maxLength={1000} autoFocus={!editing} onChange={(e) => setQuestion(e.target.value)} /></label>
        <label className="full">English answer<textarea rows={8} value={english} onChange={(e) => setEnglish(e.target.value)} /></label>
        <label className="full">Hinglish answer<textarea rows={8} value={hinglish} onChange={(e) => setHinglish(e.target.value)} /></label>
        <small className="full tech-hint">Answers support Markdown: **bold**, lists, `code`, tables and fenced code blocks. Line breaks are kept as you type them.</small>
        <label>Code language (optional)<input value={language} list="tech-code-langs" placeholder="e.g. javascript, python, sql" onChange={(e) => setLanguage(e.target.value)} />
          <datalist id="tech-code-langs">{['javascript', 'typescript', 'jsx', 'html', 'css', 'python', 'java', 'cpp', 'c', 'sql', 'bash', 'json', 'text'].map((l) => <option key={l} value={l} />)}</datalist></label>
        <label className="full">Code example (optional)<textarea className="tech-code-input" rows={8} spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste or type the code exactly as it should appear" /></label>
      </div>
      <Err msg={error} />
      <button className="primary wide" disabled={saving} onClick={submit}>{saving ? 'Saving…' : editing ? 'Save question' : 'Add question'}</button>
    </Shell>
  );
}

// ---- Delete confirmation ----
export function ConfirmDialog({ title, body, confirmText, onConfirm, onClose }: { title: string; body: React.ReactNode; confirmText: string; onConfirm: () => Promise<string | null>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true); setError('');
    const err = await onConfirm();
    setBusy(false);
    if (err) setError(err); else onClose();
  };
  return (
    <Shell title={title} eyebrow="PLEASE CONFIRM" onClose={onClose}>
      <div className="tech-confirm-body">{body}</div>
      <Err msg={error} />
      <div className="tech-confirm-actions">
        <button type="button" className="notes-btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className="primary tech-danger" onClick={go} disabled={busy}>{busy ? 'Deleting…' : confirmText}</button>
      </div>
    </Shell>
  );
}
