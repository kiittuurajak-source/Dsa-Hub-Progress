// Java DSA Lab: the student's own categories / questions and edits layered over the built-in data.  Run: node scripts/test-javalab-content.cjs
const assert = require('node:assert/strict'); const { test } = require('node:test'); const path = require('path');
const { load } = require('./_loadts.cjs');
const D = load(path.join(__dirname, '../lib/javalab/data.ts')); const C = load(path.join(__dirname, '../lib/javalab/content.ts'));
const row = (o) => ({ id: 'x', type: 'question', bank: 'logic', phase_id: '', group_id: '', title: '', body: {}, deleted: false, updated_at: '2026-12-01T00:00:00Z', ...o });
test('no content rows: the built-in bank is returned untouched', () => { assert.equal(C.applyContent(D.LOGIC, []), D.LOGIC); assert.equal(C.applyContent(D.LOGIC, [row({ bank: 'oops', id: 'o1' })]), D.LOGIC); });
test('built-in question edit: title + fields replaced, everything else kept, original data not mutated', () => {
  const q0 = D.LOGIC.questions[0]; const before = JSON.stringify(q0.raw);
  const b = C.applyContent(D.LOGIC, [row({ id: q0.qkey, type: 'override', title: 'New title', body: { problem_statement: 'Edited statement', what_to_do: ['step one'] } })]);
  const q = b.questions[0]; assert.equal(q.title, 'New title'); assert.equal(q.raw.problem_statement, 'Edited statement'); assert.equal(q.raw.output_format, q0.raw.output_format); assert.equal(q.edited, true); assert.equal(q.qkey, q0.qkey);
  assert.equal(JSON.stringify(q0.raw), before); assert.equal(D.LOGIC.questions[0].title === 'New title', false); assert.equal(b.questions.length, 280);
  const reset = C.applyContent(D.LOGIC, [row({ id: q0.qkey, type: 'override', title: 'New title', deleted: true })]); assert.equal(reset.questions[0].title, q0.title);   // reset to original
});
test('built-in category renamed everywhere (group + its questions)', () => {
  const g0 = D.LOGIC.phases[0].groups[0]; const b = C.applyContent(D.LOGIC, [row({ id: 'group:' + g0.id, type: 'override', title: 'My renamed level' })]);
  assert.equal(b.phases[0].groups[0].title, 'My renamed level'); assert.ok(b.phases[0].groups[0].questions.every((q) => q.groupTitle === 'My renamed level'));
});
test('custom question inside a built-in category and a custom category with its own questions', () => {
  const p = D.LOGIC.phases[1], g = p.groups[0];
  const rows = [row({ id: 'g1', type: 'group', phase_id: p.id, title: 'My category' }), row({ id: 'q1', phase_id: p.id, group_id: g.id, title: 'Mine A', body: { problem_statement: 'S' } }), row({ id: 'q2', phase_id: p.id, group_id: 'g1', title: 'Mine B' }), row({ id: 'q3', phase_id: p.id, group_id: 'g1', title: 'Deleted', deleted: true })];
  const b = C.applyContent(D.LOGIC, rows); const phase = b.phases[1];
  assert.equal(b.questions.length, 282); assert.equal(phase.groups.length, p.groups.length + 1);
  assert.equal(phase.groups[0].questions.at(-1).title, 'Mine A'); assert.equal(phase.groups[0].questions.at(-1).custom, true);
  const mine = phase.groups.at(-1); assert.equal(mine.title, 'My category'); assert.equal(mine.questions.length, 1); assert.equal(mine.questions[0].qkey, 'lab:q2'); assert.equal(mine.questions[0].groupTitle, 'My category');
  assert.equal(b.byKey['lab:q1'].raw.problem_statement, 'S'); assert.ok(!b.byKey['lab:q3']);
  assert.equal(new Set(b.questions.map((q) => q.qkey)).size, 282);
});
test('operation tasks can be edited too; the index finds questions and tasks', () => {
  const t0 = D.ARRSTR.phases[0].tasks[0]; assert.equal(t0.isTask, true);
  const b = C.applyContent(D.ARRSTR, [row({ bank: 'arr', id: t0.qkey, type: 'override', title: 'Renamed task' })]);
  assert.equal(b.phases[0].tasks[0].title, 'Renamed task'); assert.equal(b.phases[0].groups[0].tasks[0].title, 'Renamed task');
  const idx = C.questionIndex([D.LOGIC, b, D.OOPS]); assert.equal(idx[t0.qkey].title, 'Renamed task'); assert.equal(Object.keys(idx).length, 280 + 210 + 140 + 72);
});
test('form <-> body round trip keeps the built-in field names', () => {
  const q = D.LOGIC.questions[3]; const f = C.questionToForm(q); const body = C.formToBody('logic', f);
  assert.equal(body.problem_statement, q.raw.problem_statement); assert.equal(body.examples.length, q.raw.examples.length); assert.equal(body.examples[0].input, q.raw.examples[0].input);
  const a = D.ARRSTR.questions[0]; assert.equal(C.formToBody('arr', C.questionToForm(a)).description, a.raw.description);
  const o = D.OOPS.questions.find((x) => x.raw.code_example); const ob = C.formToBody('oops', C.questionToForm(o)); assert.equal(ob.english_answer, o.raw.english_answer); assert.equal(ob.code_example.code.trim(), o.raw.code_example.code.trim());
  const f2 = C.emptyForm(); f2.examples = [{ input: '', output: '' }]; assert.equal(C.formToBody('logic', f2).examples.length, 0);   // empty example rows are dropped
  assert.equal(JSON.stringify(C.formToBody('logic', { ...C.emptyForm(), whatToDo: ' a \n\n b ' }).what_to_do), JSON.stringify(['a', 'b']));
});
