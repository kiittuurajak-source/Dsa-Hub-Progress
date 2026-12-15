'use client';
// Smart Revision UI. All colours come from the theme variables (--danger / --hint / --good / --purple / --accent / --border ...),
// so every one of the 11 themes restyles these controls automatically. The data lives in Home (page.tsx) and is passed through context,
// so a question shows the same status and ticks on every screen.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, ArrowRight, Check, CalendarClock, X } from 'lucide-react';
import {
  REV_LABEL, REV_NUMBERS, addDays, daysBetween, localDateStr, REV_STATE_LABEL, STATUS_LABEL, buildReminders, recentlyCompleted, archivedItems, doneAtOf, doneCount, dueOf, questionStatus, revState,
  MODE_LABEL, REV_MODES, canTick, modeOf, type ProgressLike, type Resolver, type RevMode, type RevNo, type TrackerMap, type TrackerRow,
} from '@/lib/revision';

export type RevisionCtx = {
  rows: TrackerMap;
  today: string;                                          // 'YYYY-MM-DD' (local calendar day)
  rowFor: (qkey: string) => TrackerRow | undefined;       // the saved row (Technical Round: also a display-only row for revisions made before the tracker existed)
  progressOf: (qkey: string) => ProgressLike;             // solved / hint / solution state from the existing progress tables
  tick: (qkey: string, n: RevNo, done: boolean, mode?: RevMode | null) => void;  // creates the row on first use, then saves the tick
  archive: (qkeys: string[], archived: boolean) => void;   // move to / bring back from the Archive (schedule and ticks are kept)
  clear: (qkeys: string[]) => void;                       // remove questions from the revision schedule (their ticks too; solved / hint state is kept)
  open: (qkey: string) => void;                           // opens the question where it lives
  resolve: Resolver;                                      // current title / category of a question (null = question no longer exists)
  hasProgress: (qkey: string) => boolean;                 // false for kinds without hint / solution / solve (Technical Round)
};
const Ctx = createContext<RevisionCtx | null>(null);
export const RevisionProvider = Ctx.Provider;
export const useRevision = () => useContext(Ctx);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDay = (s: string | null | undefined) => { if (!s) return '—'; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return `${d} ${MONTHS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const fmtWhen = (iso: string | null | undefined) => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d.getTime())) return ''; return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const ORD: Record<RevNo, string> = { 1: '1st', 2: '2nd', 3: '3rd' };

function dueText(row: TrackerRow | undefined, n: RevNo, today: string) {
  if (!row || !dueOf(row, n)) return 'Scheduled from your first activity';
  const st = revState(row, n, today);
  if (st === 'done') { const w = fmtWhen(doneAtOf(row, n)); return w ? `Done ${w}` : 'Done'; }
  return `Due ${fmtDay(dueOf(row, n))}`;
}

// ---- the overall status pill (red / yellow / green / purple) ----
export function StatusPill({ qkey, compact }: { qkey: string; compact?: boolean }) {
  const c = useRevision(); if (!c) return null;
  const st = questionStatus(c.rowFor(qkey), c.hasProgress(qkey) ? c.progressOf(qkey) : undefined);
  if (st === 'none') return null;          // nothing to show until the question is attempted, hinted, solved or fully revised
  return <span className={`qs-pill qs-${st}`} title={STATUS_LABEL[st]}><i />{compact ? (st === 'hint' ? 'Hint' : st === 'mastered' ? '3/3' : STATUS_LABEL[st]) : STATUS_LABEL[st]}</span>;
}

// ---- "How did this revision go?" menu. Opens when a tick is pressed; the answer is saved with the tick. ----
const MODE_HELP: Record<RevMode, string> = { solved: 'Did it without looking at anything', hint: 'Needed a hint to get there', seen: 'Had to look at the solution' };
function TickMenu({ qkey, n, anchor, onClose }: { qkey: string; n: RevNo; anchor: DOMRect; onClose: () => void }) {
  const c = useRevision()!; const row = c.rowFor(qkey);
  const done = !!(row && doneAtOf(row, n)); const cur = row ? modeOf(row, n) : null;
  const canUndo = !row || canTick(row, n, false);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const W = 252; const left = Math.max(8, Math.min(anchor.left, window.innerWidth - W - 8));
  const below = anchor.bottom + 6 + 250 < window.innerHeight; const top = below ? anchor.bottom + 6 : Math.max(8, anchor.top - 6 - 236);
  const pick = (m: RevMode) => { c.tick(qkey, n, true, m); onClose(); };
  return createPortal(<>
    <div className="rev-menu-backdrop" onClick={onClose} />
    <div className="rev-menu" role="dialog" aria-label={`How did the ${ORD[n]} revision go?`} style={{ top, left, width: W }}>
      <div className="rev-menu-title">{done ? `${ORD[n]} revision · change result` : `How did the ${ORD[n]} revision go?`}</div>
      {REV_MODES.map((m) => <button key={m} type="button" className={`rev-menu-opt m-${m}${done && cur === m ? ' on' : ''}`} onClick={() => pick(m)}>
        <i /><span><b>{MODE_LABEL[m]}</b><small>{MODE_HELP[m]}</small></span>{done && cur === m && <Check size={14} />}
      </button>)}
      {done && <button type="button" className="rev-menu-undo" disabled={!canUndo} title={canUndo ? '' : `Take back the ${n === 1 ? '2nd' : '3rd'} revision first`} onClick={() => { c.tick(qkey, n, false); onClose(); }}>Mark as not done</button>}
    </div>
  </>, document.body);
}

// ---- three independent ticks (in order: 1st → 2nd → 3rd) ----
function Tick({ qkey, n, small }: { qkey: string; n: RevNo; small?: boolean }) {
  const c = useRevision()!; const row = c.rowFor(qkey);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const st = row ? revState(row, n, c.today) : 'upcoming';
  const done = st === 'done';
  const mode = row && done ? modeOf(row, n) : null;
  const locked = n > 1 && !(row && doneAtOf(row, (n - 1) as RevNo));      // the previous revision is not done yet
  const label = mode ? MODE_LABEL[mode] : done ? 'Done' : REV_STATE_LABEL[st];
  const title = locked ? `Complete the ${ORD[(n - 1) as RevNo]} revision first` : `${REV_LABEL[n]} (day ${n * 5}) — ${dueText(row, n, c.today)}${done ? ` · ${label} · click to change` : ' · click to mark done'}`;
  return <>
    <button type="button" className={`rev-tick rev-${st}${mode ? ` m-${mode}` : ''}${small ? ' small' : ''}${locked ? ' locked' : ''}`} title={title} aria-disabled={locked} aria-label={`${REV_LABEL[n]}: ${label}`}
      onClick={(e) => { e.stopPropagation(); if (locked) { c.tick(qkey, n, true); return; } if (qkey.startsWith('tech:')) { c.tick(qkey, n, !done); return; } setAnchor(e.currentTarget.getBoundingClientRect()); }}>
      {done ? <Check size={small ? 11 : 14} strokeWidth={3} /> : <span>{n}</span>}
    </button>
    {anchor && <TickMenu qkey={qkey} n={n} anchor={anchor} onClose={() => setAnchor(null)} />}
  </>;
}

// "Complete" button of a reminder: opens the same menu
function CompleteButton({ qkey, n }: { qkey: string; n: RevNo }) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  return <>
    <button type="button" className="primary rev-complete" onClick={(e) => setAnchor(e.currentTarget.getBoundingClientRect())}><Check size={14} /> Complete</button>
    {anchor && <TickMenu qkey={qkey} n={n} anchor={anchor} onClose={() => setAnchor(null)} />}
  </>;
}

// compact: status + three ticks inline (rows in lists / cards)
export function RevisionMini({ qkey }: { qkey: string }) {
  const c = useRevision(); if (!c) return null;
  return <span className="rev-mini" onClick={(e) => e.stopPropagation()}>
    <StatusPill qkey={qkey} compact />
    <span className="rev-ticks">{REV_NUMBERS.map((n) => <Tick key={n} qkey={qkey} n={n} small />)}</span>
  </span>;
}

// full: used in the question detail, the code editor and the Technical Round question page
export function RevisionPanel({ qkey, className, idleText }: { qkey: string; className?: string; idleText?: string }) {
  const c = useRevision(); if (!c) return null;
  const row = c.rowFor(qkey); const n = doneCount(row);
  return <section className={`rev-panel ${className || ''}`} aria-label="Revision tracker">
    <div className="rev-panel-head">
      <div><strong>Revision tracker</strong><span>{row?.first_seen_at ? `Tracking since ${fmtWhen(row.first_seen_at)} · ${n} of 3 revisions done` : (idleText || 'Tracking starts the moment you open this question')}</span></div>
      <StatusPill qkey={qkey} />
    </div>
    <ul className="rev-list">
      {REV_NUMBERS.map((k) => {
        const st = row ? revState(row, k, c.today) : 'upcoming';
        return <li key={k} className={`rev-item rev-${st}`}>
          <Tick qkey={qkey} n={k} />
          <div><b>{ORD[k]} revision{row && modeOf(row, k) ? <u className={`rev-mode m-${modeOf(row, k)}`}>{MODE_LABEL[modeOf(row, k)!]}</u> : null}</b><span>Day {k * 5} · {dueText(row, k, c.today)}</span></div>
          {row && dueOf(row, k) && st !== 'upcoming' && <em className={`rev-state rev-${st}`}>{REV_STATE_LABEL[st]}</em>}
        </li>;
      })}
    </ul>
  </section>;
}

// ---- Technical Round: small 3-tick row (saved in the question's own Technical Round revision count, not in the Revision page) ----
export function TechRevisionRow({ qkey, added, archived, onAdd, onRestore }: { qkey: string; added?: boolean; archived?: boolean; onAdd?: () => void; onRestore?: () => void }) {
  const c = useRevision(); if (!c) return null;
  const row = c.rowFor(qkey); const n = doneCount(row);
  return <section className="tech-rev-row" aria-label="Revision">
    <div><strong>Revision</strong><span>{n} of 3 done{added ? (archived ? ' · in the Technical Revision archive' : ' · in Technical Revision') : ''}</span></div>
    <div className="tech-rev-ticks">
      {!added && onAdd && <button type="button" className="notes-btn" onClick={onAdd}>+ Add to Technical Revision</button>}
      {archived && onRestore && <button type="button" className="notes-btn" onClick={onRestore}>Restore</button>}
      {REV_NUMBERS.map((k) => <span key={k} className="tech-rev-tick"><Tick qkey={qkey} n={k} small /><em>{ORD[k]}</em></span>)}
    </div>
  </section>;
}

// What "Clear" offers: put it in the Archive, remove it completely (back to 0), or keep it where it is
function ClearChoices({ onArchive, onRemove, onKeep }: { onArchive: () => void; onRemove: () => void; onKeep: () => void }) {
  return <span className="rev-clear-ask">
    <button type="button" className="notes-btn" onClick={onArchive} title="Move to the Archive — revisions are kept, restore any time"><Archive size={14} /> Archive</button>
    <button type="button" className="danger-btn" onClick={onRemove} title="Remove completely — its revisions go back to 0">Remove</button>
    <button type="button" className="notes-btn" onClick={onKeep}>Keep</button>
  </span>;
}

// ---- Technical Revision page: Technical Round questions you added (or started revising), with Day 5 / 10 / 15 dates and 3 ticks ----
type TechSubjectLite = { key: string; name: string; categories: { questions: { id: number; question: string; category: string }[] }[] };
type TechRowLite = { subject: string; question_id: number; revision_count: number; revised_at?: string | null; updated_at?: string | null; rev_started_on?: string | null; rev_archived?: boolean };
export function TechRevisionPage({ subjects, progress, onOpen, onArchive, onRemove }: {
  subjects: TechSubjectLite[] | null; progress: Record<string, TechRowLite>;
  onOpen: (subject: any, id: number) => void; onArchive: (subject: any, id: number, archived: boolean) => void; onRemove: (subject: any, id: number) => void;
}) {
  const c = useRevision(); const [ask, setAsk] = useState<string | null>(null);
  const info = useMemo(() => {
    const m = new Map<string, { title: string; subject: string; category: string }>();
    for (const sub of subjects || []) for (const cat of sub.categories) for (const q of cat.questions) m.set(`${sub.key}:${q.id}`, { title: q.question, subject: sub.name, category: q.category });
    return m;
  }, [subjects]);
  const today = c?.today || localDateStr(new Date());
  const items = useMemo(() => Object.values(progress)
    .filter((r) => (r.rev_started_on || r.revision_count >= 1) && info.has(`${r.subject}:${r.question_id}`))
    .map((r) => {
      const base = r.rev_started_on || localDateStr(new Date(r.revised_at || r.updated_at || Date.now()));   // before this feature existed: the last revision day
      const n = r.revision_count; const nextRev = Math.min(3, n + 1) as RevNo;
      const due = addDays(base, 5 * nextRev); const days = daysBetween(today, due);
      const state: 'overdue' | 'due' | 'upcoming' = days < 0 ? 'overdue' : days === 0 ? 'due' : 'upcoming';
      return { r, n, due, days, state, archived: !!r.rev_archived, k: `${r.subject}:${r.question_id}` };
    })
    .sort((a, b) => a.days - b.days || String(b.r.revised_at || '').localeCompare(String(a.r.revised_at || ''))), [progress, info, today]);
  const active = items.filter((i) => !i.archived), archived = items.filter((i) => i.archived);
  const pending = active.filter((i) => i.n < 3);
  const groups = [
    { n: 0, day: 5, title: 'Day 5 · 1st revision', empty: 'No question is waiting for its 1st revision.' },
    { n: 1, day: 10, title: 'Day 10 · 2nd revision', empty: 'No question is waiting for its 2nd revision.' },
    { n: 2, day: 15, title: 'Day 15 · 3rd revision', empty: 'No question is waiting for its 3rd revision.' },
  ];
  const when = (iso?: string | null) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const renderRow = (i: (typeof items)[number], mode: 'pending' | 'done' | 'archive') => {
    const q = info.get(i.k)!; const qkey = `tech:${i.k}`;
    return <li key={i.k} className={`rev-reminder ${mode === 'pending' ? `rev-${i.state}` : 'rev-done'}`}>
      <div className="rev-reminder-main">
        <strong>{q.title}</strong>
        <div className="chips"><span className="badge">{q.subject} · {q.category}</span>
          {mode === 'pending' && <span className="rev-when">Due {fmtDay(i.due)}{i.state === 'overdue' ? ` · ${-i.days} day${-i.days === 1 ? '' : 's'} late` : i.state === 'upcoming' ? ` · in ${i.days} day${i.days === 1 ? '' : 's'}` : ''}</span>}
          {mode !== 'pending' && when(i.r.revised_at || i.r.updated_at) && <span className="rev-when">Last revised {when(i.r.revised_at || i.r.updated_at)}</span>}
        </div>
      </div>
      <span className="rev-ticks tech-rev-page-ticks">{REV_NUMBERS.map((n) => <Tick key={n} qkey={qkey} n={n} />)}</span>
      <div className="rev-reminder-actions">
        {mode === 'pending' && <em className={`rev-state rev-${i.state}`}>{REV_STATE_LABEL[i.state]}</em>}
        <button type="button" className="notes-btn" onClick={() => onOpen(i.r.subject, i.r.question_id)}>Open <ArrowRight size={14} /></button>
        {mode === 'archive'
          ? <button type="button" className="notes-btn" onClick={() => onArchive(i.r.subject, i.r.question_id, false)}>Restore</button>
          : ask === i.k
            ? <ClearChoices onArchive={() => { onArchive(i.r.subject, i.r.question_id, true); setAsk(null); }} onRemove={() => { onRemove(i.r.subject, i.r.question_id); setAsk(null); }} onKeep={() => setAsk(null)} />
            : <button type="button" className="notes-btn rev-clear" title="Archive it, remove it, or keep it" onClick={() => setAsk(i.k)}><X size={14} /> Clear</button>}
      </div>
    </li>;
  };
  return <div className="page-stack rev-page">
    <div className="page-title-row"><div><div className="eyebrow">TECHNICAL ROUND</div><h1>Technical Revision</h1><p>Add a Technical Round question (or tick its 1st revision) and it is scheduled for day 5, 10 and 15. Revisions go in order: 1st, then 2nd, then 3rd.</p></div></div>
    <div className="rev-summary">
      <span className="rev-state rev-overdue">{pending.filter((i) => i.state === 'overdue').length} overdue</span>
      <span className="rev-state rev-due">{pending.filter((i) => i.state === 'due').length} due today</span>
      <span className="rev-state rev-upcoming">{pending.filter((i) => i.state === 'upcoming').length} upcoming</span>
      <span className="rev-state rev-done">{active.filter((i) => i.n === 3).length} completed</span>
    </div>
    {!subjects && <p className="rev-empty">Loading Technical Round questions…</p>}
    {subjects && groups.map((g) => {
      const list = active.filter((i) => i.n === g.n);
      return <section key={g.n} className="panel rev-upcoming rev-group" aria-label={g.title}>
        <div className="panel-head">
          <div><div className="eyebrow">DAY {g.day}</div><h2><CalendarClock size={18} /> {g.title}</h2></div>
          <div className="chips"><span className="badge">{list.length} question{list.length === 1 ? '' : 's'}</span></div>
        </div>
        {list.length === 0 ? <p className="rev-empty">{g.empty}</p> : <ul className="rev-reminders">{list.map((i) => renderRow(i, 'pending'))}</ul>}
      </section>;
    })}
    {subjects && <section className="panel rev-upcoming rev-completed" aria-label="Completed">
      <div className="panel-head"><div><div className="eyebrow">DONE</div><h2><Check size={18} /> Completed · 3 of 3</h2></div><div className="chips"><span className="badge">{active.filter((i) => i.n === 3).length} questions</span></div></div>
      {active.filter((i) => i.n === 3).length === 0 ? <p className="rev-empty">No question has all 3 revisions yet.</p> : <ul className="rev-reminders">{active.filter((i) => i.n === 3).map((i) => renderRow(i, 'done'))}</ul>}
    </section>}
    {subjects && <section className="panel rev-upcoming rev-archive" aria-label="Archive">
      <div className="panel-head"><div><div className="eyebrow">CLEARED</div><h2><Archive size={18} /> Archive</h2></div><div className="chips"><span className="badge">{archived.length} question{archived.length === 1 ? '' : 's'}</span></div></div>
      {archived.length === 0 ? <p className="rev-empty">Questions you clear from the list above are kept here. Restore them any time.</p> : <ul className="rev-reminders">{archived.map((i) => renderRow(i, 'archive'))}</ul>}
    </section>}
  </div>;
}

// ---- Archive (Revision page): questions you cleared; schedule and ticks are kept, Restore brings them back ----
function ArchiveSection() {
  const c = useRevision();
  const items = useMemo(() => (c ? archivedItems((Object.values(c.rows) as TrackerRow[]).filter((r) => !r.qkey.startsWith('tech:')), c.resolve) : []), [c?.rows, c?.resolve]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [askDel, setAskDel] = useState<string | null>(null);
  if (!c) return null;
  const when = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  return <section className="panel rev-upcoming rev-archive" aria-label="Archive">
    <div className="panel-head">
      <div><div className="eyebrow">CLEARED</div><h2><Archive size={18} /> Archive</h2></div>
      <div className="chips"><span className="badge">{items.length} question{items.length === 1 ? '' : 's'}</span></div>
    </div>
    {items.length === 0
      ? <p className="rev-empty">Questions you clear from the lists above are kept here, with their revisions. Restore them any time.</p>
      : <ul className="rev-reminders">{items.map((i) => <li key={i.qkey} className="rev-reminder rev-done">
        <div className="rev-reminder-main">
          <strong>{i.title}</strong>
          <div className="chips"><span className="badge">{i.category || i.module}</span><span className="badge">{i.done} of 3 revisions</span><span className="rev-when">Archived {when(i.archivedAt)}</span></div>
        </div>
        <span />
        <div className="rev-reminder-actions">
          <button type="button" className="notes-btn" onClick={() => c.open(i.qkey)}>Open <ArrowRight size={14} /></button>
          <button type="button" className="primary rev-complete" onClick={() => c.archive([i.qkey], false)}>Restore</button>
          {askDel === i.qkey
            ? <span className="rev-clear-ask"><button type="button" className="danger-btn" onClick={() => { c.clear([i.qkey]); setAskDel(null); }}>Delete for good</button><button type="button" className="notes-btn" onClick={() => setAskDel(null)}>Keep</button></span>
            : <button type="button" className="notes-btn" title="Remove its schedule and revisions for good" onClick={() => setAskDel(i.qkey)}>Delete</button>}
        </div>
      </li>)}</ul>}
  </section>;
}

// ---- Revision page: pending revisions grouped by day (Day 5 / Day 10 / Day 15) ----
const GROUPS: { rev: RevNo; day: number; title: string; empty: string }[] = [
  { rev: 1, day: 5, title: 'Day 5 · 1st revision', empty: 'No question is waiting for its 1st revision.' },
  { rev: 2, day: 10, title: 'Day 10 · 2nd revision', empty: 'No question is waiting for its 2nd revision.' },
  { rev: 3, day: 15, title: 'Day 15 · 3rd revision', empty: 'No question is waiting for its 3rd revision.' },
];
function ReminderRow({ i }: { i: ReturnType<typeof buildReminders>[number] }) {
  const c = useRevision()!; const [ask, setAsk] = useState(false);
  return <li className={`rev-reminder rev-${i.state}`}>
    <div className="rev-reminder-main">
      <strong>{i.title}</strong>
      <div className="chips"><span className="badge">{i.category || i.module}</span><span className="rev-when">Due {fmtDay(i.due)}{i.state === 'overdue' ? ` · ${-i.days} day${-i.days === 1 ? '' : 's'} late` : i.state === 'upcoming' ? ` · in ${i.days} day${i.days === 1 ? '' : 's'}` : ''}</span></div>
    </div>
    <em className={`rev-state rev-${i.state}`}>{REV_STATE_LABEL[i.state]}</em>
    <div className="rev-reminder-actions">
      <button type="button" className="notes-btn" onClick={() => c.open(i.qkey)}>Open <ArrowRight size={14} /></button>
      <CompleteButton qkey={i.qkey} n={i.rev} />
      {ask
        ? <ClearChoices onArchive={() => c.archive([i.qkey], true)} onRemove={() => c.clear([i.qkey])} onKeep={() => setAsk(false)} />
        : <button type="button" className="notes-btn rev-clear" title="Archive it, remove it, or keep it" onClick={() => setAsk(true)}><X size={14} /> Clear</button>}
    </div>
  </li>;
}
export function RevisionPage({ title = 'Revision', eyebrow = 'SMART REVISION', intro }: { title?: string; eyebrow?: string; intro?: string } = {}) {
  const c = useRevision(); const [askAll, setAskAll] = useState(false);
  const items = useMemo(() => (c ? buildReminders((Object.values(c.rows) as TrackerRow[]).filter((r) => !r.qkey.startsWith('tech:')), c.today, c.resolve) : []), [c?.rows, c?.today, c?.resolve]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null;
  const late = items.filter((i) => i.state === 'overdue').length, due = items.filter((i) => i.state === 'due').length;
  return <div className="page-stack rev-page">
    <div className="page-title-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{intro || 'Every question you open is scheduled for revision on day 5, 10 and 15. The 2nd revision shows up only after the 1st is done, the 3rd after the 2nd.'}</p></div></div>
    <div className="rev-summary">
      <span className="rev-state rev-overdue">{late} overdue</span><span className="rev-state rev-due">{due} due today</span><span className="rev-state rev-upcoming">{items.length - late - due} upcoming</span>
      {items.length > 0 && (askAll
        ? <span className="rev-clear-ask">All {items.length} questions:<button type="button" className="notes-btn" onClick={() => { c.archive(items.map((i) => i.qkey), true); setAskAll(false); }}><Archive size={14} /> Archive all</button><button type="button" className="danger-btn" onClick={() => { c.clear(items.map((i) => i.qkey)); setAskAll(false); }}>Remove all</button><button type="button" className="notes-btn" onClick={() => setAskAll(false)}>Keep</button></span>
        : <button type="button" className="notes-btn rev-clear-all" onClick={() => setAskAll(true)}><X size={14} /> Clear all</button>)}
    </div>
    {GROUPS.map((g) => {
      const list = items.filter((i) => i.rev === g.rev);
      return <section key={g.rev} className="panel rev-upcoming rev-group" aria-label={g.title}>
        <div className="panel-head">
          <div><div className="eyebrow">DAY {g.day}</div><h2><CalendarClock size={18} /> {g.title}</h2></div>
          <div className="chips"><span className="badge">{list.length} question{list.length === 1 ? '' : 's'}</span></div>
        </div>
        {list.length === 0 ? <p className="rev-empty">{g.empty}</p> : <ul className="rev-reminders">{list.map((i) => <ReminderRow key={i.qkey} i={i} />)}</ul>}
      </section>;
    })}
    <CompletedRevisions />
    <ArchiveSection />
  </div>;
}

// ---- Dashboard: revisions you completed in the last 2 days (below Upcoming Revisions) ----
export function CompletedRevisions() {
  const c = useRevision();
  const items = useMemo(() => (c ? recentlyCompleted((Object.values(c.rows) as TrackerRow[]).filter((r) => !r.qkey.startsWith('tech:')), new Date(), c.resolve) : []), [c?.rows, c?.today, c?.resolve]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null;
  const when = (iso: string) => { const d = new Date(iso); const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0'); return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hh}:${mm}`; };
  return <section className="panel rev-upcoming rev-completed" aria-label="Completed revisions">
    <div className="panel-head">
      <div><div className="eyebrow">LAST 2 DAYS</div><h2><Check size={18} /> Completed Revisions</h2></div>
      {items.length > 0 && <div className="chips"><span className="rev-state rev-done">{items.length} done</span></div>}
    </div>
    {items.length === 0
      ? <p className="rev-empty">Revisions you complete show up here for 2 days.</p>
      : <ul className="rev-reminders">
        {items.map((i) => <li key={`${i.qkey}#${i.rev}`} className="rev-reminder rev-done">
          <div className="rev-reminder-main">
            <strong>{i.title}</strong>
            <div className="chips"><span className="badge">{i.category || i.module}</span><span className="badge">{ORD[i.rev]} revision</span>{i.mode && <u className={`rev-mode m-${i.mode}`}>{MODE_LABEL[i.mode]}</u>}<span className="rev-when">Completed {when(i.doneAt)}</span></div>
          </div>
          <em className="rev-state rev-done">Done</em>
          <div className="rev-reminder-actions">
            <button type="button" className="notes-btn" onClick={() => c.open(i.qkey)}>Open <ArrowRight size={14} /></button>
            <button type="button" className="notes-btn" title="Move this revision back to pending" onClick={() => c.tick(i.qkey, i.rev, false)}>Undo</button>
          </div>
        </li>)}
      </ul>}
  </section>;
}
