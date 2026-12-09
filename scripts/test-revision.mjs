// Tests for lib/revision.ts using simulated dates.   Run:  node scripts/test-revision.mjs   (Node 22+)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as R from '../lib/revision.ts';

const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h, 0, 0);       // local time
const META = { module: 'dsa', title: 'Two Sum', category: 'Arrays' };

test('first activity creates the Day 5 / 10 / 15 schedule', () => {
  const r = R.newTrackerRow('dsa:1', META, at(2026, 12, 9));
  assert.equal(r.rev1_due, '2026-12-14'); assert.equal(r.rev2_due, '2026-12-19'); assert.equal(r.rev3_due, '2026-12-24');
  assert.equal(R.doneCount(r), 0);
});
test('schedule crosses month / year / leap-day boundaries', () => {
  assert.deepEqual([R.addDays('2026-12-28', 5), R.addDays('2026-12-28', 10), R.addDays('2026-12-28', 15)], ['2027-01-02', '2027-01-07', '2027-01-12']);
  assert.equal(R.addDays('2028-02-25', 5), '2028-03-01');
  assert.equal(R.addDays('2026-03-25', 10), '2026-04-04');   // across a daylight-saving change in many zones
});
test('due state follows simulated dates (Upcoming → Due Today → Overdue)', () => {
  const r = R.newTrackerRow('dsa:1', META, at(2026, 12, 9));
  assert.equal(R.revState(r, 1, '2026-12-13'), 'upcoming');
  assert.equal(R.revState(r, 1, '2026-12-14'), 'due');
  assert.equal(R.revState(r, 1, '2026-12-15'), 'overdue');
  assert.equal(R.revState(r, 2, '2026-12-19'), 'due');
  assert.equal(R.revState(r, 3, '2026-12-25'), 'overdue');
});
test('ticks are independent and the schedule never moves', () => {
  let r = R.newTrackerRow('dsa:1', META, at(2026, 12, 9));
  const sched = [r.first_seen_at, r.rev1_due, r.rev2_due, r.rev3_due];
  r = R.withTick(r, 2, true, at(2026, 12, 20));           // 2nd without the 1st
  assert.deepEqual([!!r.rev1_done_at, !!r.rev2_done_at, !!r.rev3_done_at], [false, true, false]);
  r = R.withTick(r, 1, true, at(2026, 12, 21));
  r = R.withTick(r, 2, false, at(2026, 12, 22));          // un-tick
  assert.deepEqual([!!r.rev1_done_at, !!r.rev2_done_at, !!r.rev3_done_at], [true, false, false]);
  assert.deepEqual([r.first_seen_at, r.rev1_due, r.rev2_due, r.rev3_due], sched);
  const again = R.withTick(r, 1, true, at(2027, 1, 1));   // ticking an already-done tick keeps its original time
  assert.equal(again.rev1_done_at, r.rev1_done_at);
});
test('status colours: red → yellow → green → purple, solved kept separate from revisions', () => {
  const none = R.questionStatus(undefined, undefined); assert.equal(none, 'none');
  let r = R.newTrackerRow('dsa:1', META, at(2026, 12, 9));
  assert.equal(R.questionStatus(r, undefined), 'seen');
  assert.equal(R.questionStatus(r, { hint_used: true }), 'hint');
  assert.equal(R.questionStatus(r, { solution_seen: true }), 'hint');
  assert.equal(R.questionStatus(r, { hint_used: true, solved: false }), 'hint');   // a hint / solution view is never "solved"
  assert.equal(R.questionStatus(r, { solved: true }), 'solved');
  r = R.withTick(r, 1, true, at(2026, 12, 14)); r = R.withTick(r, 2, true, at(2026, 12, 19));
  assert.equal(R.questionStatus(r, { solved: true }), 'solved');          // 2/3 is still green
  assert.equal(R.questionStatus(r, undefined), 'seen');                   // revisions alone never mean "solved"
  r = R.withTick(r, 3, true, at(2026, 12, 24));
  assert.equal(R.questionStatus(r, { solved: true }), 'mastered');        // only 3/3 turns purple
  assert.equal(R.questionStatus(r, undefined), 'mastered');
  assert.equal(R.questionStatus(R.withTick(r, 3, false, at(2026, 12, 25)), { solved: true }), 'solved');
});
test('legacy Technical Round revisions are carried into a new row', () => {
  const r = R.newTrackerRow('tech:oops:3', { module: 'tech', title: 'q', category: 'c' }, at(2026, 12, 9), 2);
  assert.deepEqual([!!r.rev1_done_at, !!r.rev2_done_at, !!r.rev3_done_at], [true, true, false]);
});
test('reminders: ordering, completed revisions removed, next upcoming only', () => {
  const a = R.newTrackerRow('dsa:1', { module: 'dsa', title: 'A', category: 'Arrays' }, at(2026, 12, 1));   // due 6 / 11 / 16
  const b = R.newTrackerRow('dsa:2', { module: 'dsa', title: 'B', category: 'Arrays' }, at(2026, 12, 4));   // due 9 / 14 / 19
  const c = R.newTrackerRow('placement:3', { module: 'placement', title: 'C', category: 'Trees' }, at(2026, 12, 8)); // due 13 / 18 / 23
  const today = '2026-12-09';
  let rem = R.buildReminders([a, b, c], today);
  assert.deepEqual(rem.map((x) => `${x.title}${x.rev}:${x.state}`), ['A1:overdue', 'B1:due', 'A2:upcoming', 'C1:upcoming', 'B2:upcoming']);   // overdue → due today → upcoming by date
  assert.equal(rem[0].days, -3);
  // completing A's 1st revision removes it from pending reminders
  const a2 = R.withTick(a, 1, true, at(2026, 12, 9));
  rem = R.buildReminders([a2, b, c], today);
  assert.ok(!rem.some((x) => x.title === 'A' && x.rev === 1));
  // 2 simulated days later B1 is overdue and ranks first; Day 10 reminders appear
  rem = R.buildReminders([a2, b, c], '2026-12-11');
  assert.deepEqual(rem.slice(0, 2).map((x) => `${x.title}${x.rev}:${x.state}`), ['B1:overdue', 'A2:due']);
  // a fully completed question has no reminders at all
  let d = a; for (const n of [1, 2, 3]) d = R.withTick(d, n, true, at(2026, 12, 9));
  assert.equal(R.buildReminders([d], '2027-02-01').length, 0);
  // a deleted question (resolver returns null) is skipped
  assert.equal(R.buildReminders([a], today, () => null).length, 0);
});
test('qkeys are shared by every screen and parse back', () => {
  assert.equal(R.qkeyFor('custom', 'abc-1'), 'custom:abc-1');           // My Questions and Covered Questions use the same key family
  assert.deepEqual(R.parseQKey('tech:dsa_theory:12'), { kind: 'tech', subject: 'dsa_theory', id: 12 });
  assert.deepEqual(R.parseQKey('dsa:5'), { kind: 'dsa', id: '5' });
  assert.equal(R.parseQKey('bogus'), null);
});

test('refresh / logout-login: a saved row round-trips and keeps its schedule', () => {
  const r = R.withTick(R.newTrackerRow('custom:abc', { module: 'My Questions', title: 'T', category: 'Arrays' }, at(2026, 12, 9)), 1, true, at(2026, 12, 14));
  const dbRow = JSON.parse(JSON.stringify({ ...r, user_id: 'u1', rev1_due: r.rev1_due + 'T00:00:00' }));   // as returned by the database
  const back = R.toTrackerRow(dbRow);
  assert.deepEqual(back, r);
  assert.equal(R.doneCount(back), 1);
});
test('two devices: the earliest first activity owns the schedule, no duplicate rows, ticks are not lost', () => {
  const phone = R.newTrackerRow('dsa:7', META, at(2026, 12, 9, 8));
  const laptop = R.newTrackerRow('dsa:7', META, at(2026, 12, 12, 8));          // opened later on another device before syncing
  const laptopTicked = R.withTick(laptop, 1, true, at(2026, 12, 14));
  const merged = R.mergeTracker({ 'dsa:7': phone }, { 'dsa:7': laptopTicked });
  assert.equal(Object.keys(merged).length, 1);                                   // never a duplicate record
  assert.equal(merged['dsa:7'].first_seen_at, phone.first_seen_at);              // schedule from the earliest first activity
  assert.equal(merged['dsa:7'].rev1_due, '2026-12-14');
  assert.ok(merged['dsa:7'].rev1_done_at);                                       // the newer tick survives
  const onlyLocal = R.mergeTracker({}, { 'dsa:7': phone });                      // offline-created row is kept until it syncs
  assert.equal(onlyLocal['dsa:7'].first_seen_at, phone.first_seen_at);
});
test('all 11 themes define every token the tracker uses, and the tracker CSS hardcodes no colours', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  const themes = ['light', 'mist', 'sepia', 'coffee', 'dark', 'space', 'universe', 'linear', 'cyberpunk', 'brutalism', 'apple'];
  const need = ['--danger', '--hint', '--good', '--soft', '--accent', '--border', '--panel2', '--muted', '--text', '--purple'];
  for (const th of themes) {
    const blocks = [...css.matchAll(new RegExp('(?:html\\[data-theme=' + th + '\\]|:root,html\\[data-theme=light\\])\\{([^}]*)\\}', 'g'))].filter((m) => th !== 'light' || m[0].startsWith(':root')).map((m) => m[1]).join(';');
    const declared = th === 'light' ? blocks : blocks;
    const all = css.split('\n').filter((l) => (th === 'light' ? /^:root,html\[data-theme=light\]/.test(l) : l.startsWith('html[data-theme=' + th + ']{'))).join(';');
    for (const v of need) assert.ok(new RegExp(v + ':').test(all) || (v === '--purple' && new RegExp('--purple:').test(declared)), th + ' is missing ' + v);
  }
  const mark = css.indexOf('Smart Revision & Question Tracking');
  const block = css.slice(mark).split('\n').filter((l) => !l.includes('--purple:') && !l.includes('data-theme=brutalism'));   // per-theme purple values and brutalism's black / white outlines are the only literals
  const literal = block.filter((l) => /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(l));
  assert.deepEqual(literal, [], 'hard-coded colours in the tracker CSS');
});
