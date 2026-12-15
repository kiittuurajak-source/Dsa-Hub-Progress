// Java DSA Lab — every statistic is calculated from the saved rows (nothing is hard-coded).
import type { ActivityRow, ComplexityRow, ItemRow, TopicRow } from './sync';
import type { LabBank, LabPhase, LabQuestion, TcQuestion } from './data';

export type Count = { total: number; solved: number; attempted: number; pending: number; pct: number };
const statusOf = (items: Record<string, ItemRow>, qkey: string) => items[qkey]?.status || 'todo';
export function countQuestions(questions: LabQuestion[], items: Record<string, ItemRow>): Count {
  let solved = 0, attempted = 0;
  for (const q of questions) { const s = statusOf(items, q.qkey); if (s === 'solved') solved++; else if (s === 'attempted') attempted++; }
  const total = questions.length;
  return { total, solved, attempted, pending: total - solved, pct: total ? Math.round((solved / total) * 100) : 0 };
}
export type PhaseStat = { phase: LabPhase; count: Count; groups: { id: string; title: string; count: Count; tasks: { total: number; done: number } }[]; tasks: { total: number; done: number } };
export function bankStats(bank: LabBank, items: Record<string, ItemRow>, topics: Record<string, TopicRow> = {}): { overall: Count; phases: PhaseStat[]; tasks: { total: number; done: number } } {
  const taskDone = (ts: LabQuestion[]) => ts.filter((t) => items[t.qkey]?.status === 'solved' || topics[t.qkey]?.learned).length;
  const phases: PhaseStat[] = bank.phases.map((p) => ({
    phase: p, count: countQuestions(p.questions, items), tasks: { total: p.tasks.length, done: taskDone(p.tasks) },
    groups: p.groups.map((g) => ({ id: g.id, title: g.title, count: countQuestions(g.questions, items), tasks: { total: g.tasks.length, done: taskDone(g.tasks) } })),
  }));
  const all = bank.phases.flatMap((p) => p.tasks);
  return { overall: countQuestions(bank.questions, items), phases, tasks: { total: all.length, done: taskDone(all) } };
}
export type ComplexityStat = { total: number; answered: number; correct: number; wrong: number; unanswered: number; accuracy: number; firstTry: number; byDifficulty: Record<string, { answered: number; correct: number }> };
export function complexityStats(qs: TcQuestion[], rows: Record<string, ComplexityRow>): ComplexityStat {
  let answered = 0, correct = 0, firstTry = 0; const byDifficulty: ComplexityStat['byDifficulty'] = {};
  for (const q of qs) {
    const r = rows[q.id]; const d = (byDifficulty[q.difficulty] ||= { answered: 0, correct: 0 });
    if (!r) continue;
    answered++; d.answered++; if (r.correct) { correct++; d.correct++; } if (r.first_try_correct) firstTry++;
  }
  return { total: qs.length, answered, correct, wrong: answered - correct, unanswered: qs.length - answered, accuracy: answered ? Math.round((correct / answered) * 100) : 0, firstTry: answered ? Math.round((firstTry / answered) * 100) : 0, byDifficulty };
}
export function topicStats(keys: string[], topics: Record<string, TopicRow>): { total: number; learned: number; revised: number; pct: number } {
  const learned = keys.filter((k) => topics[k]?.learned).length, revised = keys.filter((k) => topics[k]?.revised).length;
  return { total: keys.length, learned, revised, pct: keys.length ? Math.round((learned / keys.length) * 100) : 0 };
}
const addDays = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export function activitySeries(activity: Record<string, ActivityRow>, days: number, today: string): { day: string; count: number }[] {
  return Array.from({ length: days }, (_, i) => { const day = addDays(today, i - (days - 1)); return { day, count: activity[day]?.count || 0 }; });
}
export function activityStreak(activity: Record<string, ActivityRow>, today: string): number {
  let n = 0, day = (activity[today]?.count || 0) > 0 ? today : addDays(today, -1);
  while ((activity[day]?.count || 0) > 0) { n++; day = addDays(day, -1); }
  return n;
}
// answers a student gave per question for the bookmark / notes overview
export const hasNotes = (r?: ItemRow) => !!r && r.notes.trim() !== '';
