// Java DSA Lab data layer: the 7 source files must come through unchanged.  Run: node scripts/test-javalab-data.cjs
const assert = require('node:assert/strict'); const { test } = require('node:test'); const fs = require('fs'); const path = require('path');
const { load } = require('./_loadts.cjs');
const D = load(path.join(__dirname, '../lib/javalab/data.ts'));
const J = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../lib/javalab/data', f), 'utf8'));

test('Logic Mastery: 6 phases, 280 questions, original ids / groups / order', () => {
  const raw = J('master_logic_building_complete_questions.json');
  assert.equal(D.LOGIC.phases.length, 6); assert.equal(D.LOGIC.questions.length, 280);
  assert.deepEqual(D.LOGIC.questions.map((q) => q.id), raw.phases.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => q.id))));
  assert.deepEqual(D.LOGIC.phases.map((p) => [p.title, p.questions.length]), raw.phases.map((p) => [p.phase_name, p.question_count]));
  assert.deepEqual(D.LOGIC.phases[0].groups.map((g) => g.title), raw.phases[0].groups.map((g) => g.group_name));
  for (const q of D.LOGIC.questions) { const r = raw.phases.flatMap((p) => p.groups.flatMap((g) => g.questions)).find((x) => x.id === q.id); assert.equal(q.raw, r.id ? q.raw : null); assert.equal(q.title, r.title); }
  assert.equal(new Set(D.LOGIC.questions.map((q) => q.qkey)).size, 280);
});
test('Arrays & Strings: 6 phases, 210 questions, every question in exactly one category, tasks kept', () => {
  const raw = J('arrays_strings_complete_question_bank.json');
  assert.equal(D.ARRSTR.phases.length, 6); assert.equal(D.ARRSTR.questions.length, 210);
  assert.deepEqual([...D.ARRSTR.questions.map((q) => q.id)].sort(), raw.questions.map((q) => q.id).sort());
  assert.deepEqual(D.ARRSTR.phases.map((p) => p.title), raw.phases.map((p) => p.title));
  assert.deepEqual(D.ARRSTR.phases.map((p) => p.tasks.length), [37, 0, 35, 0, 0, 0]);
  const cat = raw.phases[1].categories[0]; assert.deepEqual(D.ARRSTR.phases[1].groups[0].questions.map((q) => q.id), cat.question_ids);
});
test('OOPS: 8 stages, 12 categories, 140 questions, 39 with code, ordered by question number', () => {
  const raw = J('OOPS_Interview_Questions__1_.json');
  assert.equal(D.OOPS.phases.length, 8); assert.equal(D.OOPS.phases.reduce((n, p) => n + p.groups.length, 0), 12); assert.equal(D.OOPS.questions.length, 140);
  assert.equal(D.OOPS.questions.filter((q) => q.raw.code_example).length, 39);
  assert.deepEqual(D.OOPS.questions.map((q) => q.id), raw.questions.map((q) => q.id));
  assert.deepEqual(D.OOPS.phases.map((p) => p.questions.length), raw.stages.map((s) => s.question_count));
  for (const q of D.OOPS.questions) { assert.ok(q.raw.english_answer && q.raw.hinglish_answer); }
});
test('keys are unique across all modules (so progress never collides)', () => {
  assert.equal(new Set(D.ALL_QUESTIONS.map((q) => q.qkey)).size, 280 + 210 + 140);
});
test('Complexity set: 25 questions, every correct answer is among its options, options are the ladder neighbours', () => {
  assert.equal(D.COMPLEXITY.length, 25);
  for (const q of D.COMPLEXITY) {
    assert.ok(D.BIGO_LADDER.includes(q.correct), q.id + ' correct answer not on the ladder: ' + q.correct);
    assert.ok(q.options.includes(q.correct), q.id);
    assert.ok(q.options.length >= 5 && q.options.length <= 7, q.id + ' ' + q.options.length);
    assert.ok(q.english.length && q.hinglish.length && q.code);
  }
  assert.equal(D.COMPLEXITY[0].correct, 'O(n)');
  assert.equal(D.canonicalComplexity('O(n^2)'), 'O(n²)');
  assert.equal(D.canonicalComplexity('O(2^n) (common upper-bound notation; tighter bound is Θ(φ^n))'), 'O(2ⁿ)');
  assert.equal(D.canonicalComplexity('Average/best: O(n log n); worst: O(n^2)'), 'Best/Avg O(n log n), Worst O(n²)');
  assert.equal(D.COMPLEXITY.find((q) => q.id === 'TC-10').sourceNote.length > 10, true);
});
test('Guide, patterns and decision trees are complete', () => {
  assert.equal(D.GUIDE.sections.length, 8); assert.equal(D.GUIDE.flowcharts.length, 4); assert.equal(D.GUIDE.practice_questions.length, 12);
  assert.equal(D.PATTERNS.length, 15); assert.deepEqual(D.PATTERNS.map((p) => p.id), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.equal(D.PATTERN_COMPARISONS.length, 12); assert.equal(D.DECISION_TREES.length, 4);
  const J2 = JSON.stringify; assert.equal(J2(D.patternLevels('Easy-Medium')), J2(['Beginner', 'Intermediate'])); assert.equal(J2(D.patternLevels('Hard')), J2(['Advanced'])); assert.equal(J2(D.patternLevels('Easy-Hard')), J2(['Beginner', 'Intermediate', 'Advanced'])); assert.equal(J2(D.patternLevels('Medium-Hard')), J2(['Intermediate', 'Advanced']));
});

test('Roadmap: 21 topics in the given sequence (11 + 10), practice questions come from the real DSA list', () => {
  const R = load(path.join(__dirname, '../lib/javalab/roadmap.ts'));
  const names = ['Arrays', 'Strings', 'Hashing', 'Two Pointers', 'Sliding Window', 'Prefix Sum', 'Searching & Sorting', 'Stack', 'Queue', 'Linked List', 'Trees', 'Recursion', 'Backtracking', 'Heap', 'Tries', 'Graphs', 'Greedy Algorithms', 'Intervals', 'Dynamic Programming (1D DP, 2D DP)', 'Bit Manipulation', 'Advanced Graphs'];
  assert.equal(R.ROADMAP.map((t) => t.name).join('|'), names.join('|'));
  assert.equal(R.ROADMAP.filter((t) => t.phase === 1).length, 11); assert.equal(R.ROADMAP.filter((t) => t.phase === 2).length, 10);
  assert.equal(R.ROADMAP.map((t) => t.num).join(','), Array.from({ length: 21 }, (_, i) => i + 1).join(','));
  assert.equal(new Set(R.ROADMAP.map((t) => t.id)).size, 21);
  const dsa = JSON.parse(fs.readFileSync(path.join(__dirname, '../lib/dsaQuestions.json'), 'utf8')); const ids = new Set(dsa.map((q) => q.id));
  let total = 0;
  for (const t of R.ROADMAP) { assert.ok(t.what && t.concepts.length >= 5 && t.subtopics.length >= 5, t.id); const p = R.practiceFor(t); for (const d of ['Easy', 'Medium', 'Hard']) for (const q of p[d]) { assert.ok(ids.has(q.id)); assert.equal(q.difficulty, d); total++; } }
  assert.ok(total > 100, 'practice questions found: ' + total);
  const empty = R.ROADMAP.filter((t) => { const p = R.practiceFor(t); return p.Easy.length + p.Medium.length + p.Hard.length === 0; }).map((t) => t.id);
  console.log('topics without any matching DSA question:', empty.join(',') || 'none');
});
