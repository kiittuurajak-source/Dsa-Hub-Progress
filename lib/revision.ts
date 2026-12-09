// Smart Revision & Question Tracking — pure logic (no React, no database), so it can be tested with simulated dates.
//
// One tracker row per user + question (qkey):
//   'dsa:<id>' · 'placement:<id>' · 'custom:<uuid>' (My Questions AND Covered Questions) · 'tech:<subject>:<id>'
// The row is created on the FIRST activity (open / attempt / hint / solution / solve) and holds the first-activity time, the fixed
// Day 5 / Day 10 / Day 15 schedule and three independent revision ticks.
// Solved / hint / solution state is NOT stored here: it stays in the existing progress tables, so every screen reads the same record.
// A hint or a solution view can therefore never count as an independent solve.

export type TrackerRow = {
  qkey: string; module: string; title: string; category: string;
  first_seen_at: string;                         // ISO time of the first activity — never changes
  rev1_due: string; rev2_due: string; rev3_due: string;   // 'YYYY-MM-DD' (first activity day + 5 / 10 / 15) — never change
  rev1_done_at: string | null; rev2_done_at: string | null; rev3_done_at: string | null;
  updated_at: string;
};
export type TrackerMap = Record<string, TrackerRow>;
export type QType = 'dsa' | 'placement' | 'custom';
export const REVISION_DAYS = [5, 10, 15] as const;
export type RevNo = 1 | 2 | 3;
export const REV_NUMBERS: RevNo[] = [1, 2, 3];
export const REV_LABEL: Record<RevNo, string> = { 1: '1st revision', 2: '2nd revision', 3: '3rd revision' };

export const qkeyFor = (type: QType, id: string | number) => `${type}:${id}`;
export const techQKey = (subject: string, id: string | number) => `tech:${subject}:${id}`;
export type ParsedQKey = { kind: 'dsa'; id: string } | { kind: 'placement'; id: string } | { kind: 'custom'; id: string } | { kind: 'tech'; subject: string; id: number };
export function parseQKey(qkey: string): ParsedQKey | null {
  const [kind, ...rest] = qkey.split(':');
  if (kind === 'dsa' || kind === 'placement' || kind === 'custom') return rest.length === 1 && rest[0] ? ({ kind, id: rest[0] } as ParsedQKey) : null;
  if (kind === 'tech' && rest.length >= 2) { const id = Number(rest[rest.length - 1]); const subject = rest.slice(0, -1).join(':'); return subject && Number.isFinite(id) ? { kind, subject, id } : null; }
  return null;
}

// ---- calendar days (local calendar of the user; arithmetic done in UTC so daylight-saving never shifts a due date) ----
const pad = (n: number) => String(n).padStart(2, '0');
export const localDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utcOf = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (s: string, n: number) => new Date(utcOf(s) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utcOf(to) - utcOf(from)) / 86400000);   // to - from

// ---- creating a row (only ever on first activity) ----
export type RowMeta = { module: string; title: string; category: string };
export function newTrackerRow(qkey: string, meta: RowMeta, now: Date, legacyDone = 0): TrackerRow {
  const today = localDateStr(now); const iso = now.toISOString();
  const done = (n: number) => (legacyDone >= n ? iso : null);   // Technical Round questions revised before the tracker existed keep their ticks
  return {
    qkey, module: meta.module, title: meta.title, category: meta.category, first_seen_at: iso,
    rev1_due: addDays(today, REVISION_DAYS[0]), rev2_due: addDays(today, REVISION_DAYS[1]), rev3_due: addDays(today, REVISION_DAYS[2]),
    rev1_done_at: done(1), rev2_done_at: done(2), rev3_done_at: done(3), updated_at: iso,
  };
}

export const dueOf = (r: TrackerRow, n: RevNo) => (n === 1 ? r.rev1_due : n === 2 ? r.rev2_due : r.rev3_due);
export const doneAtOf = (r: TrackerRow, n: RevNo) => (n === 1 ? r.rev1_done_at : n === 2 ? r.rev2_done_at : r.rev3_done_at);
export const doneCount = (r: TrackerRow | undefined | null) => (r ? REV_NUMBERS.filter((n) => !!doneAtOf(r, n)).length : 0);
export const allRevisionsDone = (r: TrackerRow | undefined | null) => doneCount(r) === 3;

// Turn one tick on / off. The schedule (first_seen_at and the due dates) is copied untouched.
export function withTick(r: TrackerRow, n: RevNo, done: boolean, now: Date): TrackerRow {
  const iso = now.toISOString();
  const key = (n === 1 ? 'rev1_done_at' : n === 2 ? 'rev2_done_at' : 'rev3_done_at') as 'rev1_done_at' | 'rev2_done_at' | 'rev3_done_at';
  return { ...r, [key]: done ? (r[key] || iso) : null, updated_at: iso };
}

// ---- revision state of one tick ----
export type RevState = 'done' | 'overdue' | 'due' | 'upcoming';
export function revState(r: TrackerRow, n: RevNo, today: string): RevState {
  if (doneAtOf(r, n)) return 'done';
  if (!dueOf(r, n)) return 'upcoming';              // display-only row without a schedule yet
  const d = daysBetween(today, dueOf(r, n));      // days until due (negative = late)
  return d < 0 ? 'overdue' : d === 0 ? 'due' : 'upcoming';
}
export const REV_STATE_LABEL: Record<RevState, string> = { done: 'Done', overdue: 'Overdue', due: 'Due Today', upcoming: 'Upcoming' };

// ---- overall question status (the colours) ----
//   red = seen · yellow = hint / solution viewed · green = independently solved once · purple = all 3 revisions done
// "Solved once" comes from the progress record and is independent of the revision ticks.
export type QStatus = 'none' | 'seen' | 'hint' | 'solved' | 'mastered';
export type ProgressLike = { solved?: boolean; hint_used?: boolean; solution_seen?: boolean; last_viewed_at?: string | null } | undefined | null;
export function questionStatus(r: TrackerRow | undefined | null, p: ProgressLike): QStatus {
  if (allRevisionsDone(r)) return 'mastered';
  if (p?.solved) return 'solved';
  if (p?.hint_used || p?.solution_seen) return 'hint';
  if (r || p?.last_viewed_at) return 'seen';
  return 'none';
}
export const STATUS_LABEL: Record<QStatus, string> = { none: 'Not started', seen: 'Seen', hint: 'Hint / solution viewed', solved: 'Solved', mastered: 'Mastered 3/3' };

// ---- dashboard reminders ----
export type Reminder = { qkey: string; rev: RevNo; due: string; state: Exclude<RevState, 'done'>; days: number; title: string; category: string; module: string };
export type Resolver = (qkey: string, row: TrackerRow) => { title: string; category: string } | null;
// Every unfinished revision that is due today or late, plus the next upcoming one of each question.
// Completed revisions never appear. Order: overdue (latest first) → due today → upcoming (soonest first).
export function buildReminders(rows: TrackerRow[], today: string, resolve?: Resolver): Reminder[] {
  const out: Reminder[] = [];
  for (const r of rows) {
    const info = resolve ? resolve(r.qkey, r) : { title: r.title, category: r.category };
    if (!info) continue;
    let upcomingAdded = false;
    for (const n of REV_NUMBERS) {
      const st = revState(r, n, today); if (st === 'done') continue;
      if (st === 'upcoming') { if (upcomingAdded) continue; upcomingAdded = true; }
      out.push({ qkey: r.qkey, rev: n, due: dueOf(r, n), state: st, days: daysBetween(today, dueOf(r, n)), title: info.title, category: info.category, module: r.module });
    }
  }
  const rank = { overdue: 0, due: 1, upcoming: 2 } as const;
  return out.sort((a, b) => rank[a.state] - rank[b.state] || a.days - b.days || a.rev - b.rev || a.title.localeCompare(b.title));
}

// ---- saving / loading ----
// A database row (dates may arrive as 'YYYY-MM-DD' or full timestamps) → TrackerRow
export function toTrackerRow(r: any): TrackerRow {
  const d = (v: any) => String(v || '').slice(0, 10);
  return { qkey: r.qkey, module: r.module || '', title: r.title || '', category: r.category || '', first_seen_at: r.first_seen_at, rev1_due: d(r.rev1_due), rev2_due: d(r.rev2_due), rev3_due: d(r.rev3_due), rev1_done_at: r.rev1_done_at || null, rev2_done_at: r.rev2_done_at || null, rev3_done_at: r.rev3_done_at || null, updated_at: r.updated_at || r.first_seen_at };
}
// Server rows + this device's rows. The earliest first activity owns the schedule (it can never move); the most recently changed row owns the ticks.
export function mergeTracker(server: TrackerMap, local: TrackerMap): TrackerMap {
  const out: TrackerMap = { ...server };
  for (const [k, l] of Object.entries(local || {})) {
    const sv = server[k]; if (!sv) { out[k] = l; continue; }
    const base = new Date(l.first_seen_at) < new Date(sv.first_seen_at) ? l : sv;
    const newer = (l.updated_at || '') > (sv.updated_at || '') ? l : sv;
    out[k] = { ...newer, first_seen_at: base.first_seen_at, rev1_due: base.rev1_due, rev2_due: base.rev2_due, rev3_due: base.rev3_due };
  }
  return out;
}
