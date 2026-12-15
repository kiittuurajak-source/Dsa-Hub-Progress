'use client';
// Java DSA Lab store: every change is applied on screen immediately, mirrored in a local cache, and uploaded to Supabase
// (own java_lab_* tables, row level security per user). Changes made offline stay queued and are uploaded when the connection is back.
// The data is re-read from Supabase on open, on focus and when the device comes back online, so PC and mobile stay in step.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as REV from '@/lib/revision';
import type { RevisionCtx } from '@/components/RevisionTracker';
import { QUESTION_BY_KEY, type LabQuestion } from '@/lib/javalab/data';
import {
  CONFLICT, TABLE_KEY, TABLE_NAME, emptyItem, emptyPending, isMissingTable, isOfflineError, mergeActivity, mergeRows, statusAfterSave,
  type ActivityRow, type ComplexityRow, type ContentRow, type ItemRow, type ItemStatus, type LabTable, type Pending, type SolveMode, type TopicRow,
} from '@/lib/javalab/sync';

export type LabState = { items: Record<string, ItemRow>; tracker: REV.TrackerMap; complexity: Record<string, ComplexityRow>; topics: Record<string, TopicRow>; activity: Record<string, ActivityRow>; content: Record<string, ContentRow> };
export type SyncState = 'saved' | 'saving' | 'offline' | 'setup' | 'error';
const EMPTY: LabState = { items: {}, tracker: {}, complexity: {}, topics: {}, activity: {}, content: {} };
const TABLES: LabTable[] = ['items', 'tracker', 'complexity', 'topics', 'activity', 'content'];
const nowIso = () => new Date().toISOString();

const fromServer = {
  items: (r: any): ItemRow => ({ qkey: r.qkey, status: r.status, solve_mode: r.solve_mode === 'solved' || r.solve_mode === 'hint' || r.solve_mode === 'seen' ? r.solve_mode : null, bookmarked: !!r.bookmarked, notes: r.notes || '', code: r.code || '', stdin: r.stdin || '', solved_at: r.solved_at || null, last_opened_at: r.last_opened_at || null, updated_at: r.updated_at }),
  tracker: (r: any): REV.TrackerRow => REV.toTrackerRow(r),
  complexity: (r: any): ComplexityRow => ({ question_id: r.question_id, selected: r.selected, correct: !!r.correct, attempts: r.attempts || 1, first_try_correct: !!r.first_try_correct, updated_at: r.updated_at }),
  topics: (r: any): TopicRow => ({ key: r.key, learned: !!r.learned, revised: !!r.revised, checks: r.checks && typeof r.checks === 'object' ? r.checks : {}, updated_at: r.updated_at }),
  activity: (r: any): ActivityRow => ({ day: String(r.day).slice(0, 10), count: r.count || 0, updated_at: r.updated_at }),
  content: (r: any): ContentRow => ({ id: r.id, type: r.type, bank: r.bank, phase_id: r.phase_id || '', group_id: r.group_id || '', title: r.title || '', body: r.body && typeof r.body === 'object' ? r.body : {}, deleted: !!r.deleted, updated_at: r.updated_at }),
};
function rowFor(t: LabTable, key: string, s: LabState): any | null {
  const src: Record<string, any> = s[t];
  return src[key] || null;
}

export function useJavaLabStore(supa: any, userId: string | undefined) {
  const cacheKey = userId ? `javalab_v1_${userId}` : '';
  const [state, setState] = useState<LabState>(EMPTY);
  const ref = useRef<LabState>(EMPTY);
  const pendingRef = useRef<Pending>(emptyPending());
  const flushing = useRef(false);
  const timer = useRef<any>(null);
  const [loading, setLoading] = useState(true);
  const [sync, setSync] = useState<SyncState>('saved');
  const [syncError, setSyncError] = useState('');
  const [notice, setNoticeState] = useState('');
  const [today, setToday] = useState(() => REV.localDateStr(new Date()));
  const lastLoad = useRef(0);
  // JavaLab sets this to a lookup that knows the student's own questions and edits (the built-in lookup is the fallback)
  const resolverRef = useRef<((qkey: string) => LabQuestion | undefined) | null>(null);

  const persist = useCallback(() => {
    if (!cacheKey) return;
    try { localStorage.setItem(cacheKey, JSON.stringify({ state: ref.current, pending: pendingRef.current })); } catch { /* storage full: the server copy still has everything */ }
  }, [cacheKey]);
  const commit = useCallback((patch: Partial<LabState>) => { ref.current = { ...ref.current, ...patch }; setState(ref.current); persist(); }, [persist]);
  const say = useCallback((m: string) => { setNoticeState(m); setTimeout(() => setNoticeState((x) => (x === m ? '' : x)), 2400); }, []);

  const hasPending = () => TABLES.some((t) => Object.keys(pendingRef.current[t]).length > 0);
  const flush = useCallback(async () => {
    if (!supa || !userId || flushing.current) return;
    if (!hasPending()) { setSync((s) => (s === 'saving' ? 'saved' : s)); return; }
    flushing.current = true; setSync('saving');
    try {
      for (const t of TABLES) {
        const keys = Object.keys(pendingRef.current[t]); if (!keys.length) continue;
        const stamps = { ...pendingRef.current[t] };
        const rows = keys.map((k) => rowFor(t, k, ref.current)).filter(Boolean).map((r) => ({ user_id: userId, ...r }));
        for (let i = 0; i < rows.length; i += 40) {
          const { error } = await supa.from(TABLE_NAME[t]).upsert(rows.slice(i, i + 40), { onConflict: CONFLICT[t] });
          if (error) {
            if (isMissingTable(error)) { setSync('setup'); return; }
            if (isOfflineError(error)) { setSync('offline'); schedule(15000); return; }
            setSync('error'); setSyncError(error.message || 'Could not save'); schedule(30000); return;
          }
        }
        for (const k of keys) if (pendingRef.current[t][k] === stamps[k]) delete pendingRef.current[t][k];
      }
      setSync(hasPending() ? 'saving' : 'saved'); setSyncError(''); persist();
    } catch (e: any) { setSync(isOfflineError(e) ? 'offline' : 'error'); if (!isOfflineError(e)) setSyncError(String(e?.message || e)); schedule(15000); }
    finally { flushing.current = false; if (hasPending() && !timer.current) schedule(1500); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supa, userId, persist]);
  function schedule(ms = 500) { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => { timer.current = null; flush(); }, ms); }
  const enqueue = useCallback((t: LabTable, key: string, stamp: string) => { pendingRef.current[t][key] = stamp; setSync((s) => (s === 'offline' || s === 'setup' || s === 'error' ? s : 'saving')); persist(); schedule(); }, [persist]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---- load: local cache first (instant), then Supabase ----
  const load = useCallback(async () => {
    if (!supa || !userId) return;
    lastLoad.current = Date.now();
    const res = await Promise.all(TABLES.map((t) => supa.from(TABLE_NAME[t]).select('*').eq('user_id', userId).then((r: any) => r, (e: any) => ({ data: null, error: e }))));
    const miss = res.find((r: any) => r.error && isMissingTable(r.error)); if (miss) { setSync('setup'); setLoading(false); return; }
    const off = res.find((r: any) => r.error && isOfflineError(r.error)); if (off) { setSync('offline'); setLoading(false); schedule(15000); return; }
    const bad = res.find((r: any) => r.error); if (bad) { setSync('error'); setSyncError(bad.error.message || 'Could not load'); setLoading(false); return; }
    const server: any = {};
    TABLES.forEach((t, i) => { server[t] = Object.fromEntries((res[i].data || []).map((r: any) => { const row = (fromServer as any)[t](r); return [row[TABLE_KEY[t] === 'qkey' ? 'qkey' : TABLE_KEY[t]], row]; })); });
    const cur = ref.current; const p = pendingRef.current;
    commit({
      items: mergeRows(server.items, cur.items, p.items),
      tracker: REV.mergeTracker(server.tracker, cur.tracker),   // the earliest first activity keeps the schedule, the newest row keeps the ticks
      complexity: mergeRows(server.complexity, cur.complexity, p.complexity),
      topics: mergeRows(server.topics, cur.topics, p.topics),
      activity: mergeActivity(server.activity, cur.activity),
      content: mergeRows(server.content, cur.content, p.content),
    });
    setLoading(false); setSync(hasPending() ? 'saving' : 'saved'); setSyncError('');
    if (hasPending()) schedule(200);
  }, [supa, userId, commit]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!userId) return;
    try { const raw = localStorage.getItem(cacheKey); if (raw) { const c = JSON.parse(raw); ref.current = { ...EMPTY, ...c.state }; setState(ref.current); pendingRef.current = { ...emptyPending(), ...(c.pending || {}) }; setLoading(false); } } catch { /* ignore a broken cache */ }
    load();
    const onOnline = () => { load(); flush(); };
    const onVisible = () => { if (document.visibilityState === 'visible' && Date.now() - lastLoad.current > 20000) load(); };
    window.addEventListener('online', onOnline); document.addEventListener('visibilitychange', onVisible);
    const day = setInterval(() => setToday(REV.localDateStr(new Date())), 60000);
    return () => { window.removeEventListener('online', onOnline); document.removeEventListener('visibilitychange', onVisible); clearInterval(day); if (timer.current) clearTimeout(timer.current); };
  }, [userId, cacheKey]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---- activity ----
  const bump = useCallback(() => {
    const day = REV.localDateStr(new Date()); const prev = ref.current.activity[day]; const row = { day, count: (prev?.count || 0) + 1, updated_at: nowIso() };
    commit({ activity: { ...ref.current.activity, [day]: row } }); enqueue('activity', day, row.updated_at);
  }, [commit, enqueue]);

  // ---- questions ----
  const patchItem = useCallback((qkey: string, patch: Partial<ItemRow>) => {
    const prev = ref.current.items[qkey] || emptyItem(qkey); const next: ItemRow = { ...prev, ...patch, qkey, updated_at: nowIso() };
    commit({ items: { ...ref.current.items, [qkey]: next } }); enqueue('items', qkey, next.updated_at); return next;
  }, [commit, enqueue]);
  // "Mark solved / completed" always says HOW: on my own, with a hint, or after seeing the solution. The revision schedule (Day 5 / 10 / 15)
  // starts at this moment — merely opening or running a question never schedules anything.
  const markSolved = useCallback((qkey: string, mode: SolveMode = 'solved') => {
    const prev = ref.current.items[qkey]; const wasSolved = prev?.status === 'solved';
    patchItem(qkey, { status: 'solved', solve_mode: mode, solved_at: wasSolved && prev?.solved_at ? prev.solved_at : nowIso() });
    if (!wasSolved) bump();
    touch(qkey);
  }, [patchItem, bump]);   // eslint-disable-line react-hooks/exhaustive-deps
  const markUnsolved = useCallback((qkey: string) => {
    const prev = ref.current.items[qkey]; if (!prev || prev.status !== 'solved') return;
    patchItem(qkey, { status: prev.code.trim() ? 'attempted' : 'todo', solve_mode: null, solved_at: null });
  }, [patchItem]);
  const setStatus = useCallback((qkey: string, status: ItemStatus) => { if (status === 'solved') markSolved(qkey, 'solved'); else markUnsolved(qkey); }, [markSolved, markUnsolved]);
  const toggleBookmark = useCallback((qkey: string) => { patchItem(qkey, { bookmarked: !ref.current.items[qkey]?.bookmarked }); }, [patchItem]);
  const setNotes = useCallback((qkey: string, notes: string) => { patchItem(qkey, { notes: notes.slice(0, 20000) }); }, [patchItem]);
  const setStdin = useCallback((qkey: string, stdin: string) => { patchItem(qkey, { stdin: stdin.slice(0, 20000) }); }, [patchItem]);
  const setCode = useCallback((qkey: string, code: string) => {
    const prev = ref.current.items[qkey] || emptyItem(qkey);
    patchItem(qkey, { code: code.slice(0, 100000), status: statusAfterSave(prev.status, code.trim() !== '') });
  }, [patchItem]);
  const markOpened = useCallback((qkey: string) => {
    const prev = ref.current.items[qkey]; const last = prev?.last_opened_at ? new Date(prev.last_opened_at).getTime() : 0;
    if (Date.now() - last > 3600_000) patchItem(qkey, { last_opened_at: nowIso() });
  }, [patchItem]);

  // ---- complexity practice ----
  const answerComplexity = useCallback((id: string, selected: string, correct: boolean) => {
    const prev = ref.current.complexity[id];
    const row: ComplexityRow = { question_id: id, selected, correct, attempts: (prev?.attempts || 0) + 1, first_try_correct: prev ? prev.first_try_correct : correct, updated_at: nowIso() };
    commit({ complexity: { ...ref.current.complexity, [id]: row } }); enqueue('complexity', id, row.updated_at); bump();
  }, [commit, enqueue, bump]);

  // ---- topics (roadmap, patterns, guide, checklists) ----
  const setTopic = useCallback((key: string, patch: Partial<Pick<TopicRow, 'learned' | 'revised' | 'checks'>>) => {
    const prev = ref.current.topics[key] || { key, learned: false, revised: false, checks: {}, updated_at: '' };
    const next: TopicRow = { ...prev, ...patch, key, updated_at: nowIso() };
    commit({ topics: { ...ref.current.topics, [key]: next } }); enqueue('topics', key, next.updated_at);
    if ((patch.learned && !prev.learned) || (patch.revised && !prev.revised)) bump();
  }, [commit, enqueue, bump]);

  // ---- the student's own categories / questions and edits of built-in ones ----
  const saveContent = useCallback((r: Omit<ContentRow, 'updated_at' | 'deleted'> & { deleted?: boolean }) => {
    const row: ContentRow = { ...r, deleted: !!r.deleted, updated_at: nowIso() };
    commit({ content: { ...ref.current.content, [row.id]: row } }); enqueue('content', row.id, row.updated_at); return row;
  }, [commit, enqueue]);
  const removeContent = useCallback((id: string) => {   // soft delete: the row stays (hidden) so the deletion reaches your other devices
    const prev = ref.current.content[id]; if (!prev) return;
    const row = { ...prev, deleted: true, updated_at: nowIso() };
    commit({ content: { ...ref.current.content, [id]: row } }); enqueue('content', id, row.updated_at);
  }, [commit, enqueue]);

  // ---- Java revision tracker (Day 5 / 10 / 15, three independent ticks) ----
  const lookup = (qkey: string) => resolverRef.current?.(qkey) || QUESTION_BY_KEY[qkey];
  const metaOf = (qkey: string) => { const q = lookup(qkey); return q ? { module: q.module, title: q.title, category: `${q.groupTitle}` } : null; };
  const commitTracker = useCallback((row: REV.TrackerRow) => {
    commit({ tracker: { ...ref.current.tracker, [row.qkey]: row } }); enqueue('tracker', row.qkey, row.updated_at);
  }, [commit, enqueue]);
  const touch = useCallback((qkey: string): REV.TrackerRow | null => {
    const ex = ref.current.tracker[qkey]; if (ex) return ex;
    const meta = metaOf(qkey); if (!meta || !userId) return null;
    const row = REV.newTrackerRow(qkey, meta, new Date()); commitTracker(row); return row;
  }, [commitTracker, userId]);
  const markAttempted = useCallback((qkey: string) => {
    const row = ref.current.tracker[qkey] || touch(qkey); if (!row || row.attempted_at) return;
    const t = nowIso(); commitTracker({ ...row, attempted_at: t, updated_at: t });
  }, [touch, commitTracker]);
  const tick = useCallback((qkey: string, n: REV.RevNo, done: boolean, mode?: REV.RevMode | null) => {
    const row = ref.current.tracker[qkey] || touch(qkey); if (!row) return;
    let next = REV.withTick(row, n, done, new Date(), mode);
    if (next === row) { if (done !== !!REV.doneAtOf(row, n)) say(done ? `Complete the ${n === 2 ? '1st' : '2nd'} revision first` : `Take back the ${n === 1 ? '2nd' : '3rd'} revision first`); return; }
    if (done && row.archived_at) next = { ...next, archived_at: null };
    commitTracker(next); if (done) bump();
  }, [touch, commitTracker, say, bump]);
  const archive = useCallback((keys: string[], archived: boolean) => {
    const t = nowIso(); for (const k of keys) { const r = ref.current.tracker[k]; if (r) commitTracker({ ...r, archived_at: archived ? t : null, updated_at: t }); }
  }, [commitTracker]);
  const clearTracker = useCallback((keys: string[]) => {
    const gone = new Set(keys);
    commit({ tracker: Object.fromEntries(Object.entries(ref.current.tracker).filter(([k]) => !gone.has(k))) });
    for (const k of keys) delete pendingRef.current.tracker[k];
    persist();
    if (supa && userId) supa.from('java_lab_tracker').delete().eq('user_id', userId).in('qkey', keys).then(() => {}, () => {});
  }, [commit, persist, supa, userId]);

  const revBase = useMemo<Omit<RevisionCtx, 'open'>>(() => ({
    rows: state.tracker, today,
    rowFor: (qkey) => state.tracker[qkey],
    progressOf: (qkey) => { const it = state.items[qkey]; return it ? { solved: it.status === 'solved', last_viewed_at: it.last_opened_at } : undefined; },
    hasProgress: () => true,
    tick, archive, clear: clearTracker,
    resolve: (qkey, row) => { const m = metaOf(qkey); return m ? { title: m.title, category: `${m.module} · ${m.category}` } : row.title ? { title: row.title, category: row.category } : null; },
  }), [state.tracker, state.items, today, tick, archive, clearTracker]);   // eslint-disable-line react-hooks/exhaustive-deps

  return {
    state, loading, sync, syncError, notice, today, say,
    reload: load, flushNow: flush,
    patchItem, setStatus, markSolved, markUnsolved, toggleBookmark, setNotes, setStdin, setCode, markOpened,
    saveContent, removeContent, resolverRef,
    answerComplexity, setTopic, bump,
    touch, markAttempted, tick, archive, clearTracker, revBase,
  };
}
export type JavaLabStore = ReturnType<typeof useJavaLabStore>;
