// End-to-end test of the Java DSA Lab store hook with a tiny React-hooks runtime and an in-memory Supabase:
// saving, offline queue, two devices (PC + mobile), missing tables, revision schedule.  Run: node scripts/test-javalab-store.cjs
const assert = require('node:assert/strict'); const { test } = require('node:test'); const path = require('path');
const { load } = require('./_loadts.cjs');

// ---- minimal React hooks runtime ----
function makeReact() {
  let cur = null;
  const R = {
    useState(init) { const h = cur; const i = h.i++; if (!(i in h.s)) h.s[i] = typeof init === 'function' ? init() : init; return [h.s[i], (v) => { const nv = typeof v === 'function' ? v(h.s[i]) : v; if (nv !== h.s[i]) { h.s[i] = nv; h.rerender(); } }]; },
    useRef(init) { const h = cur; const i = h.i++; if (!(i in h.s)) h.s[i] = { current: init }; return h.s[i]; },
    useMemo(fn, deps) { const h = cur; const i = h.i++; const p = h.s[i]; if (p && deps && p.deps.length === deps.length && p.deps.every((d, k) => Object.is(d, deps[k]))) return p.v; const v = fn(); h.s[i] = { v, deps: deps || [] }; return v; },
    useCallback(fn, deps) { return R.useMemo(() => fn, deps); },
    useEffect(fn, deps) { const h = cur; const i = h.i++; const p = h.s[i]; if (p && deps && p.deps.length === deps.length && p.deps.every((d, k) => Object.is(d, deps[k]))) return; h.effects.push(() => { if (p && p.cleanup) p.cleanup(); const c = fn(); h.s[i] = { deps: deps || [], cleanup: typeof c === 'function' ? c : null }; }); },
  };
  R.renderHook = (fn) => {
    const h = { s: {}, i: 0, effects: [], out: { current: null }, rerender: null };
    h.rerender = () => { cur = h; h.i = 0; h.effects = []; h.out.current = fn(); const e = h.effects; h.effects = []; e.forEach((x) => x()); cur = null; };
    h.rerender(); h.unmount = () => Object.values(h.s).forEach((x) => x && x.cleanup && x.cleanup()); return h;
  };
  return R;
}
// ---- in-memory Supabase ----
function makeSupa() {
  const db = { offline: false, missing: false, tables: {}, upserts: 0 };
  const keyCols = { java_lab_items: ['user_id', 'qkey'], java_lab_tracker: ['user_id', 'qkey'], java_lab_complexity: ['user_id', 'question_id'], java_lab_topics: ['user_id', 'key'], java_lab_activity: ['user_id', 'day'] };
  const fail = () => (db.offline ? { data: null, error: new TypeError('Failed to fetch') } : db.missing ? { data: null, error: { code: '42P01', message: 'relation "x" does not exist' } } : null);
  db.client = { from: (t) => ({
    select: () => ({ eq: (c, v) => Promise.resolve(fail() || { data: (db.tables[t] || []).filter((r) => r[c] === v).map((r) => JSON.parse(JSON.stringify(r))), error: null }) }),
    upsert: (rows, opt) => { const f = fail(); if (f) return Promise.resolve({ error: f.error }); db.upserts++;
      for (const r0 of rows) { const r = JSON.parse(JSON.stringify(r0)); const list = (db.tables[t] ||= []); const kc = keyCols[t]; const i = list.findIndex((x) => kc.every((c) => x[c] === r[c]));
        if (i < 0) list.push(r); else { if (t === 'java_lab_tracker') { r.first_seen_at = list[i].first_seen_at; r.rev1_due = list[i].rev1_due; r.rev2_due = list[i].rev2_due; r.rev3_due = list[i].rev3_due; } list[i] = r; } }   // the DB trigger keeps the schedule
      return Promise.resolve({ error: null }); },
    delete: () => ({ eq: (c, v) => ({ in: (c2, vals) => { db.tables[t] = (db.tables[t] || []).filter((r) => !(r[c] === v && vals.includes(r[c2]))); return Promise.resolve({ error: null }); } }) }),
  }) };
  return db;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function device(db, uid) {
  const ls = {}; const R = makeReact();
  const globals = { localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } }, window: { addEventListener() {}, removeEventListener() {} }, document: { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' } };
  load.clear();   // every device gets its own copy of the module (own React runtime, own localStorage)
  const mod = load(path.join(__dirname, '../components/javalab/useJavaLabStore.ts'), { react: R }, globals);
  const h = R.renderHook(() => mod.useJavaLabStore(db.client, uid));
  return { h, get s() { return h.out.current; }, ls, db };
}
const wait = async (cond, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return true; await sleep(25); } return false; };
const QL = 'logic:P1-L1-Q01';
const Q = (await_ => null);
const QK = load(path.join(__dirname, '../lib/javalab/data.ts')).LOGIC.questions[0].qkey;
const firstLogic = () => QK;

test('first load, saving a question and activity reach Supabase', async () => {
  const db = makeSupa(); const A = device(db, 'u1'); assert.ok(await wait(() => !A.s.loading)); assert.equal(A.s.sync, 'saved');
  const qk = firstLogic();
  A.s.setCode(qk, 'public class Main {}'); A.s.setNotes(qk, 'use a loop'); A.s.toggleBookmark(qk); A.s.setStatus(qk, 'solved');
  assert.equal(A.s.state.items[qk].status, 'solved');
  assert.ok(await wait(() => A.s.sync === 'saved' && db.tables.java_lab_items && db.tables.java_lab_items.length === 1));
  const row = db.tables.java_lab_items[0]; assert.equal(row.user_id, 'u1'); assert.equal(row.status, 'solved'); assert.equal(row.notes, 'use a loop'); assert.equal(row.bookmarked, true); assert.equal(row.code, 'public class Main {}'); assert.ok(row.solved_at);
  assert.ok(db.tables.java_lab_activity && db.tables.java_lab_activity[0].count >= 1);
  A.h.unmount();
});
test('a saved draft does not un-solve; un-ticking Solved works', async () => {
  const db = makeSupa(); const A = device(db, 'u1'); await wait(() => !A.s.loading); const qk = firstLogic();
  A.s.setStatus(qk, 'solved'); A.s.setCode(qk, 'x'); assert.equal(A.s.state.items[qk].status, 'solved');
  A.s.setStatus(qk, 'todo'); assert.equal(A.s.state.items[qk].status, 'todo'); assert.equal(A.s.state.items[qk].solved_at, null); A.h.unmount();
});
test('offline: changes stay queued in the local cache and upload when the connection returns', async () => {
  const db = makeSupa(); const A = device(db, 'u1'); await wait(() => !A.s.loading); const qk = firstLogic();
  db.offline = true; A.s.setNotes(qk, 'written offline');
  assert.ok(await wait(() => A.s.sync === 'offline'));
  assert.equal(A.s.state.items[qk].notes, 'written offline');
  const cached = JSON.parse(A.ls['javalab_v1_u1']); assert.equal(cached.state.items[qk].notes, 'written offline'); assert.ok(cached.pending.items[qk]);
  assert.equal((db.tables.java_lab_items || []).length, 0);
  db.offline = false; await A.s.flushNow();
  assert.ok(await wait(() => A.s.sync === 'saved')); assert.equal(db.tables.java_lab_items[0].notes, 'written offline'); A.h.unmount();
});
test('refresh / logout-login / second device: everything comes back from Supabase', async () => {
  const db = makeSupa(); const A = device(db, 'u1'); await wait(() => !A.s.loading); const qk = firstLogic();
  A.s.setCode(qk, 'int a = 5;'); A.s.setNotes(qk, 'note'); A.s.setStatus(qk, 'solved'); A.s.toggleBookmark(qk);
  A.s.answerComplexity('TC-01', 'O(n)', true); A.s.answerComplexity('TC-02', 'O(1)', false); A.s.answerComplexity('TC-02', 'O(n²)', true);
  A.s.setTopic('roadmap:arrays', { learned: true }); A.s.setTopic('pattern:3', { learned: true, revised: true, checks: { 'ex-1': true } });
  assert.ok(await wait(() => A.s.sync === 'saved' && db.tables.java_lab_complexity && db.tables.java_lab_topics.length === 2));
  A.h.unmount();
  const B = device(db, 'u1');   // a different device: empty local cache
  assert.ok(await wait(() => !B.s.loading && B.s.state.items[qk])); const st = B.s.state;
  assert.equal(st.items[qk].code, 'int a = 5;'); assert.equal(st.items[qk].notes, 'note'); assert.equal(st.items[qk].status, 'solved'); assert.equal(st.items[qk].bookmarked, true);
  assert.equal(st.complexity['TC-02'].attempts, 2); assert.equal(st.complexity['TC-02'].first_try_correct, false); assert.equal(st.complexity['TC-01'].first_try_correct, true);
  assert.equal(st.topics['roadmap:arrays'].learned, true); assert.equal(st.topics['pattern:3'].checks['ex-1'], true);
  assert.ok(Object.values(st.activity).reduce((n, a) => n + a.count, 0) >= 4);
  const C = device(db, 'someone-else'); await wait(() => !C.s.loading); assert.equal(Object.keys(C.s.state.items).length, 0);   // user-specific rows
  B.h.unmount(); C.h.unmount();
});
test('two devices: a newer edit on the phone reaches the PC after reload', async () => {
  const db = makeSupa(); const pc = device(db, 'u1'); await wait(() => !pc.s.loading); const qk = firstLogic();
  pc.s.setNotes(qk, 'pc'); await wait(() => pc.s.sync === 'saved');
  const phone = device(db, 'u1'); await wait(() => phone.s.state.items[qk]); await sleep(5);
  phone.s.setNotes(qk, 'phone (newer)'); await wait(() => phone.s.sync === 'saved');
  await pc.s.reload(); assert.ok(await wait(() => pc.s.state.items[qk].notes === 'phone (newer)')); pc.h.unmount(); phone.h.unmount();
});
test('revision tracker: schedule on first open, ordered ticks with modes, saved and restored', async () => {
  const db = makeSupa(); const A = device(db, 'u1'); await wait(() => !A.s.loading); const qk = firstLogic();
  const row = A.s.touch(qk); assert.ok(row); assert.equal(row.module, 'Logic Mastery');
  const again = A.s.touch(qk); assert.equal(again.first_seen_at, row.first_seen_at);   // never a second schedule
  A.s.tick(qk, 2, true, 'solved'); assert.equal(A.s.state.tracker[qk].rev2_done_at, null); assert.ok(A.s.notice.includes('1st'));   // order rule
  A.s.tick(qk, 1, true, 'hint'); A.s.tick(qk, 2, true, 'solved');
  assert.equal(A.s.state.tracker[qk].rev1_mode, 'hint'); assert.ok(A.s.state.tracker[qk].rev2_done_at);
  A.s.tick(qk, 1, false); assert.ok(A.s.state.tracker[qk].rev1_done_at);   // cannot take back the 1st while the 2nd is done
  assert.ok(await wait(() => A.s.sync === 'saved' && db.tables.java_lab_tracker && db.tables.java_lab_tracker[0].rev2_done_at));
  const saved = db.tables.java_lab_tracker[0]; assert.equal(saved.rev1_mode, 'hint'); assert.equal(saved.rev1_due, row.rev1_due);
  A.s.archive([qk], true); assert.ok(A.s.state.tracker[qk].archived_at); await wait(() => A.s.sync === 'saved' && db.tables.java_lab_tracker[0].archived_at);
  A.s.clearTracker([qk]); assert.equal(Object.keys(A.s.state.tracker).length, 0); assert.ok(await wait(() => (db.tables.java_lab_tracker || []).length === 0)); A.h.unmount();
});
test('the original schedule survives another device creating the same row later', async () => {
  const db = makeSupa(); const pc = device(db, 'u1'); await wait(() => !pc.s.loading); const qk = firstLogic();
  const r1 = pc.s.touch(qk); await wait(() => pc.s.sync === 'saved' && db.tables.java_lab_tracker);
  const phone = device(db, 'u1'); await wait(() => phone.s.state.tracker[qk]);
  assert.equal(phone.s.state.tracker[qk].rev1_due, r1.rev1_due); assert.equal(Object.keys(phone.s.state.tracker).length, 1); pc.h.unmount(); phone.h.unmount();
});
test('missing tables: the lab keeps working locally and says that the SQL has to be run', async () => {
  const db = makeSupa(); db.missing = true; const A = device(db, 'u1'); assert.ok(await wait(() => A.s.sync === 'setup')); const qk = firstLogic();
  A.s.setNotes(qk, 'still works'); assert.equal(A.s.state.items[qk].notes, 'still works'); await sleep(700); assert.equal(A.s.sync, 'setup'); A.h.unmount();
});
