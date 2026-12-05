// Technical Round — types and pure helpers (no question data in here, so this file is light and can be bundled with the page).
// The question data itself lives in technicalRound.ts and is loaded on demand.
export type TechSubjectKey = 'computer_networks' | 'oops' | 'operating_system' | 'dbms' | 'hr';
export type TechCode = { language: string; snippet: string };
export type TechQuestion = {
  subject: TechSubjectKey; id: number; category: string; subcategory: string | null;
  question: string; english: string; hinglish: string; code: TechCode | null;
};
export type TechCategory = { name: string; questions: TechQuestion[] };
export type TechExtras = {
  fullForms?: { title: string; headA: string; headB: string; rows: [string, string][] };
  lists: { title: string; items: string[] }[];
  notes: { title: string; text: string }[];
};
export type TechSubject = { key: TechSubjectKey; name: string; fileTitle: string; categories: TechCategory[]; total: number; extras: TechExtras };

// One row of saved progress per (user, subject, question). Mirrors the technical_progress table.
export type TechRow = {
  subject: TechSubjectKey; question_id: number;
  revision_count: number; completed: boolean; bookmarked: boolean; notes: string;
  revised_at?: string | null; updated_at?: string | null;
};
export type TechProgress = Record<string, TechRow>;
export const techKey = (subject: string, id: number | string) => `${subject}:${id}`;
export const EMPTY_TECH_ROW = (subject: TechSubjectKey, id: number): TechRow => ({ subject, question_id: id, revision_count: 0, completed: false, bookmarked: false, notes: '' });
export const MAX_REVISIONS = 3;

export const allTechQuestions = (s: TechSubject): TechQuestion[] => s.categories.flatMap((c) => c.questions);

// ---------- Statistics: always computed from the real data + the user's saved rows ----------
export type CountStats = { total: number; completed: number; remaining: number; once: number; twice: number; bookmarked: number; pct: number };
export type CategoryStats = CountStats & { name: string };
export type SubjectStats = CountStats & { key: TechSubjectKey; name: string; categories: CategoryStats[] };
const pctOf = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
export function statsFor(questions: TechQuestion[], progress: TechProgress): CountStats {
  let completed = 0, once = 0, twice = 0, bookmarked = 0;
  for (const q of questions) {
    const r = progress[techKey(q.subject, q.id)]; if (!r) continue;
    if (r.revision_count >= MAX_REVISIONS) completed++; else if (r.revision_count === 2) twice++; else if (r.revision_count === 1) once++;
    if (r.bookmarked) bookmarked++;
  }
  return { total: questions.length, completed, remaining: questions.length - completed, once, twice, bookmarked, pct: pctOf(completed, questions.length) };
}
export function subjectStats(s: TechSubject, progress: TechProgress): SubjectStats {
  return { key: s.key, name: s.name, ...statsFor(allTechQuestions(s), progress), categories: s.categories.map((c) => ({ name: c.name, ...statsFor(c.questions, progress) })) };
}
export function overallStats(subjects: TechSubject[], progress: TechProgress): CountStats {
  return statsFor(subjects.flatMap(allTechQuestions), progress);
}
