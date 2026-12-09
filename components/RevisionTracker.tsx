'use client';
// Smart Revision UI. All colours come from the theme variables (--danger / --hint / --good / --purple / --accent / --border ...),
// so every one of the 11 themes restyles these controls automatically. The data lives in Home (page.tsx) and is passed through context,
// so a question shows the same status and ticks on every screen.
import React, { createContext, useContext, useMemo, useState } from 'react';
import { ArrowRight, Check, CalendarClock } from 'lucide-react';
import {
  REV_LABEL, REV_NUMBERS, REV_STATE_LABEL, STATUS_LABEL, buildReminders, doneAtOf, doneCount, dueOf, questionStatus, revState,
  type ProgressLike, type Resolver, type RevNo, type TrackerMap, type TrackerRow,
} from '@/lib/revision';

export type RevisionCtx = {
  rows: TrackerMap;
  today: string;                                          // 'YYYY-MM-DD' (local calendar day)
  rowFor: (qkey: string) => TrackerRow | undefined;       // the saved row (Technical Round: also a display-only row for revisions made before the tracker existed)
  progressOf: (qkey: string) => ProgressLike;             // solved / hint / solution state from the existing progress tables
  tick: (qkey: string, n: RevNo, done: boolean) => void;  // creates the row on first use, then saves the tick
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
  if (st === 'none') return compact ? null : <span className="qs-pill qs-none">{STATUS_LABEL.none}</span>;
  return <span className={`qs-pill qs-${st}`} title={STATUS_LABEL[st]}><i />{compact ? (st === 'hint' ? 'Hint' : st === 'mastered' ? '3/3' : STATUS_LABEL[st]) : STATUS_LABEL[st]}</span>;
}

// ---- three independent ticks ----
function Tick({ qkey, n, small }: { qkey: string; n: RevNo; small?: boolean }) {
  const c = useRevision()!; const row = c.rowFor(qkey);
  const st = row ? revState(row, n, c.today) : 'upcoming';
  const done = st === 'done';
  const title = `${REV_LABEL[n]} (day ${n * 5}) — ${dueText(row, n, c.today)}${done ? ' · click to undo' : ' · click to mark done'}`;
  return <button type="button" className={`rev-tick rev-${st}${small ? ' small' : ''}`} title={title} aria-pressed={done} aria-label={`${REV_LABEL[n]}: ${done ? 'completed' : REV_STATE_LABEL[st]}`}
    onClick={(e) => { e.stopPropagation(); c.tick(qkey, n, !done); }}>{done ? <Check size={small ? 11 : 14} strokeWidth={3} /> : <span>{n}</span>}</button>;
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
export function RevisionPanel({ qkey, className }: { qkey: string; className?: string }) {
  const c = useRevision(); if (!c) return null;
  const row = c.rowFor(qkey); const n = doneCount(row);
  return <section className={`rev-panel ${className || ''}`} aria-label="Revision tracker">
    <div className="rev-panel-head">
      <div><strong>Revision tracker</strong><span>{row?.first_seen_at ? `Tracking since ${fmtWhen(row.first_seen_at)} · ${n} of 3 revisions done` : 'Tracking starts the moment you open this question'}</span></div>
      <StatusPill qkey={qkey} />
    </div>
    <ul className="rev-list">
      {REV_NUMBERS.map((k) => {
        const st = row ? revState(row, k, c.today) : 'upcoming';
        return <li key={k} className={`rev-item rev-${st}`}>
          <Tick qkey={qkey} n={k} />
          <div><b>{ORD[k]} revision</b><span>Day {k * 5} · {dueText(row, k, c.today)}</span></div>
          {row && dueOf(row, k) && st !== 'upcoming' && <em className={`rev-state rev-${st}`}>{REV_STATE_LABEL[st]}</em>}
        </li>;
      })}
    </ul>
  </section>;
}

// ---- Dashboard: Upcoming Revisions (shown directly below the Activity heatmap) ----
export function UpcomingRevisions() {
  const c = useRevision(); const [all, setAll] = useState(false);
  const items = useMemo(() => (c ? buildReminders(Object.values(c.rows), c.today, c.resolve) : []), [c?.rows, c?.today, c?.resolve]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null;
  const late = items.filter((i) => i.state === 'overdue').length, due = items.filter((i) => i.state === 'due').length;
  const shown = all ? items : items.slice(0, 6);
  return <section className="panel rev-upcoming" aria-label="Upcoming revisions">
    <div className="panel-head">
      <div><div className="eyebrow">SMART REVISION</div><h2><CalendarClock size={18} /> Upcoming Revisions</h2></div>
      <div className="chips">{late > 0 && <span className="rev-state rev-overdue">{late} overdue</span>}{due > 0 && <span className="rev-state rev-due">{due} due today</span>}</div>
    </div>
    {items.length === 0
      ? <p className="rev-empty">No revisions are pending. When you open, attempt or solve a question it is scheduled for revision on day 5, 10 and 15 — those reminders show up here.</p>
      : <ul className="rev-reminders">
        {shown.map((i) => <li key={`${i.qkey}#${i.rev}`} className={`rev-reminder rev-${i.state}`}>
          <div className="rev-reminder-main">
            <strong>{i.title}</strong>
            <div className="chips"><span className="badge">{i.category || i.module}</span><span className="badge">{ORD[i.rev]} revision</span><span className="rev-when">Due {fmtDay(i.due)}{i.state === 'overdue' ? ` · ${-i.days} day${-i.days === 1 ? '' : 's'} late` : i.state === 'upcoming' ? ` · in ${i.days} day${i.days === 1 ? '' : 's'}` : ''}</span></div>
          </div>
          <em className={`rev-state rev-${i.state}`}>{REV_STATE_LABEL[i.state]}</em>
          <div className="rev-reminder-actions">
            <button type="button" className="notes-btn" onClick={() => c.open(i.qkey)}>Open <ArrowRight size={14} /></button>
            <button type="button" className="primary rev-complete" onClick={() => c.tick(i.qkey, i.rev, true)}><Check size={14} /> Complete</button>
          </div>
        </li>)}
      </ul>}
    {items.length > 6 && <button type="button" className="notes-btn rev-more" onClick={() => setAll((v) => !v)}>{all ? 'Show less' : `Show all ${items.length}`}</button>}
  </section>;
}
