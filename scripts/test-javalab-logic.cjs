// Java DSA Lab: progress statistics and merge logic.  Run: node scripts/test-javalab-logic.cjs
const assert = require('node:assert/strict'); const { test } = require('node:test'); const path = require('path');
const { load } = require('./_loadts.cjs');
const S = load(path.join(__dirname, '../lib/javalab/stats.ts')); const Y = load(path.join(__dirname, '../lib/javalab/sync.ts')); const D = load(path.join(__dirname, '../lib/javalab/data.ts'));
const item = (qkey, status, extra = {}) => ({ ...Y.emptyItem(qkey), status, updated_at: '2026-12-01T10:00:00Z', ...extra });
test('question counts: total / solved / attempted / pending / percentage come from the saved rows', () => {
  const qs = D.LOGIC.questions.slice(0, 10);
  const items = { [qs[0].qkey]: item(qs[0].qkey, 'solved'), [qs[1].qkey]: item(qs[1].qkey, 'solved'), [qs[2].qkey]: item(qs[2].qkey, 'attempted'), [qs[3].qkey]: item(qs[3].qkey, 'todo') };
  const c = S.countQuestions(qs, items); assert.equal(JSON.stringify(c), JSON.stringify({ total: 10, solved: 2, attempted: 1, pending: 8, pct: 20 }));
  assert.equal(S.countQuestions([], {}).pct, 0);
  assert.equal(S.countQuestions(D.LOGIC.questions, {}).pending, 280);
});
test('phase-wise and category-wise progress add up to the bank total', () => {
  const items = {}; D.ARRSTR.questions.slice(0, 25).forEach((q) => (items[q.qkey] = item(q.qkey, 'solved')));
  const st = S.bankStats(D.ARRSTR, items, { 'arrtask:ARR-OPS-01:1': { key: 'arrtask:ARR-OPS-01:1', learned: true, revised: false, checks: {}, updated_at: 'x' } });
  assert.equal(st.overall.solved, 25); assert.equal(st.phases.reduce((n, p) => n + p.count.solved, 0), 25);
  assert.equal(st.phases.reduce((n, p) => n + p.groups.reduce((m, g) => m + g.count.total, 0), 0), 210);
  assert.equal(st.tasks.total, 72); assert.equal(st.tasks.done, 1);
});
test('complexity accuracy = correct answers / answered questions (first-try accuracy kept separately)', () => {
  const qs = D.COMPLEXITY; const rows = {
    'TC-01': { question_id: 'TC-01', selected: 'O(n)', correct: true, attempts: 1, first_try_correct: true, updated_at: 'x' },
    'TC-02': { question_id: 'TC-02', selected: 'O(n²)', correct: true, attempts: 2, first_try_correct: false, updated_at: 'x' },
    'TC-03': { question_id: 'TC-03', selected: 'O(1)', correct: false, attempts: 1, first_try_correct: false, updated_at: 'x' } };
  const s = S.complexityStats(qs, rows);
  assert.equal(JSON.stringify([s.total, s.answered, s.correct, s.wrong, s.unanswered, s.accuracy, s.firstTry]), JSON.stringify([25, 3, 2, 1, 22, 67, 33]));
  assert.equal(S.complexityStats(qs, {}).accuracy, 0);
});
test('topic completion and activity streak', () => {
  const t = (k, l, r) => ({ key: k, learned: l, revised: r, checks: {}, updated_at: 'x' });
  const ts = S.topicStats(['a:1', 'a:2', 'a:3', 'a:4'], { 'a:1': t('a:1', true, true), 'a:2': t('a:2', true, false), 'a:3': t('a:3', false, false) });
  assert.equal(JSON.stringify(ts), JSON.stringify({ total: 4, learned: 2, revised: 1, pct: 50 }));
  const act = { '2026-12-09': { day: '2026-12-09', count: 2 }, '2026-12-10': { day: '2026-12-10', count: 1 }, '2026-12-11': { day: '2026-12-11', count: 4 }, '2026-12-07': { day: '2026-12-07', count: 5 } };
  assert.equal(S.activityStreak(act, '2026-12-11'), 3);
  assert.equal(S.activityStreak(act, '2026-12-12'), 3);                   // today not studied yet: yesterday's streak still counts
  assert.equal(S.activityStreak(act, '2026-12-14'), 0);
  const ser = S.activitySeries(act, 5, '2026-12-11'); assert.equal(ser.map((x) => x.count).join(','), '5,0,2,1,4'.replace('5,0,2,1,4', '5,0,2,1,4'));
  assert.equal(ser[0].day, '2026-12-07');
});
test('device merge: pending local edit wins, otherwise the newer row; nothing is lost', () => {
  const a = (qkey, status, t) => item(qkey, status, { updated_at: t });
  const server = { x: a('x', 'solved', '2026-12-10T10:00:00Z'), y: a('y', 'todo', '2026-12-10T10:00:00Z'), only_server: a('only_server', 'solved', '2026-12-01T00:00:00Z') };
  const local = { x: a('x', 'attempted', '2026-12-09T10:00:00Z'), y: a('y', 'attempted', '2026-12-11T10:00:00Z'), only_local: a('only_local', 'attempted', '2026-12-11T10:00:00Z') };
  const m = Y.mergeRows(server, local, {});
  assert.equal(m.x.status, 'solved'); assert.equal(m.y.status, 'attempted'); assert.ok(m.only_server && m.only_local);
  const m2 = Y.mergeRows(server, local, { x: '2026-12-09T10:00:00Z' });   // x was edited offline and not uploaded yet
  assert.equal(m2.x.status, 'attempted');
  const act = Y.mergeActivity({ d: { day: 'd', count: 3, updated_at: '' } }, { d: { day: 'd', count: 5, updated_at: '' }, e: { day: 'e', count: 1, updated_at: '' } });
  assert.equal(act.d.count, 5); assert.equal(act.e.count, 1);
});
test('a saved draft never un-solves a question', () => {
  assert.equal(Y.statusAfterSave('solved', true), 'solved'); assert.equal(Y.statusAfterSave('todo', true), 'attempted'); assert.equal(Y.statusAfterSave('todo', false), 'todo');
});
test('error classification', () => {
  assert.ok(Y.isMissingTable({ code: '42P01' })); assert.ok(Y.isMissingTable({ message: 'Could not find the table public.java_lab_items in the schema cache' }));
  assert.ok(Y.isOfflineError(new TypeError('Failed to fetch'))); assert.ok(!Y.isMissingTable({ message: 'permission denied' }));
});
