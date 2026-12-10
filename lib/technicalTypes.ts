// Technical Round — types and pure helpers (no question data in here, so this file is light and can be bundled with the page).
// The question data itself lives in technicalRound.ts and is loaded on demand.
// Built-in subjects use a fixed key (e.g. 'oops'); courses created on the website use their own generated id.
export type TechSubjectKey = string;
export type TechCode = { language: string; snippet: string };
export type TechQuestion = {
  subject: TechSubjectKey; id: number; category: string; subcategory: string | null;
  question: string; english: string; hinglish: string; code: TechCode | null;
  categoryKey: string;          // identifies the category inside its subject ('b:<name>' = from JSON, 'c:<id>' = created on the website)
  custom?: boolean;             // true = a question written on the website (can be edited / deleted)
};
export type TechCategory = { key: string; name: string; questions: TechQuestion[]; custom?: boolean; id?: string };
export type TechExtras = {
  fullForms?: { title: string; headA: string; headB: string; rows: [string, string][] };
  lists: { title: string; items: string[] }[];
  notes: { title: string; text: string }[];
  practice?: { title: string; items: { title: string; description?: string; code?: string }[] };
};
export type TechSubject = { key: TechSubjectKey; name: string; fileTitle: string; categories: TechCategory[]; total: number; extras: TechExtras; custom?: boolean; description?: string; icon?: string };

// One row of saved progress per (user, subject, question). Mirrors the technical_progress table.
export type TechRow = {
  subject: TechSubjectKey; question_id: number;
  revision_count: number; completed: boolean; bookmarked: boolean; notes: string;
  revised_at?: string | null; updated_at?: string | null;
  rev_started_on?: string | null;   // day the question was added to Technical Revision (its Day 5 / 10 / 15 start)
  rev_archived?: boolean;           // cleared from the Technical Revision list into its Archive
};
export type TechProgress = Record<string, TechRow>;
export const techKey = (subject: string, id: number | string) => `${subject}:${id}`;
export const EMPTY_TECH_ROW = (subject: TechSubjectKey, id: number): TechRow => ({ subject, question_id: id, revision_count: 0, completed: false, bookmarked: false, notes: '' });
export const MAX_REVISIONS = 3;

export const allTechQuestions = (s: TechSubject): TechQuestion[] => s.categories.flatMap((c) => c.questions);

// ---------- Content created on the website (stored per user in Supabase) ----------
export type CustomCourse = { id: string; name: string; description: string; icon: string; sort_order?: number; created_at?: string };
export type CustomCategory = { id: string; subject: string; name: string; sort_order?: number; created_at?: string };
export type CustomQuestionRow = {
  subject: string; question_id: number; category_id: string | null; builtin_category: string | null; subcategory: string | null;
  question: string; english: string; hinglish: string; code_language: string | null; code_snippet: string | null; created_at?: string;
};
export type TechCustom = { courses: CustomCourse[]; categories: CustomCategory[]; questions: CustomQuestionRow[] };
export const EMPTY_TECH_CUSTOM: TechCustom = { courses: [], categories: [], questions: [] };
const byCreated = (a: { created_at?: string; sort_order?: number }, b: { created_at?: string; sort_order?: number }) =>
  (a.sort_order || 0) - (b.sort_order || 0) || String(a.created_at || '').localeCompare(String(b.created_at || ''));
// Built-in subjects (from the JSON files, never modified) + the user's own courses, categories and questions, as one list.
// Own categories / questions can also sit inside a built-in subject; they are appended after the JSON ones.
export function mergeTechnical(builtin: TechSubject[], custom: TechCustom): TechSubject[] {
  const subjects: TechSubject[] = builtin.map((s) => ({ ...s, categories: s.categories.map((c) => ({ ...c, questions: [...c.questions] })) }));
  for (const c of [...custom.courses].sort(byCreated)) {
    subjects.push({ key: c.id, name: c.name, fileTitle: c.name, categories: [], total: 0, extras: { lists: [], notes: [] }, custom: true, description: c.description, icon: c.icon });
  }
  const bySubject = new Map(subjects.map((s) => [s.key, s]));
  for (const cat of [...custom.categories].sort(byCreated)) {
    const s = bySubject.get(cat.subject); if (!s) continue;
    s.categories.push({ key: `c:${cat.id}`, id: cat.id, name: cat.name, questions: [], custom: true });
  }
  for (const q of [...custom.questions].sort((a, b) => a.question_id - b.question_id)) {
    const s = bySubject.get(q.subject); if (!s) continue;
    const target = q.category_id ? s.categories.find((c) => c.id === q.category_id) : s.categories.find((c) => !c.custom && c.name === q.builtin_category);
    if (!target) continue;
    target.questions.push({
      subject: q.subject, id: q.question_id, category: target.name, categoryKey: target.key, subcategory: q.subcategory ? q.subcategory : null,
      question: q.question, english: q.english, hinglish: q.hinglish, code: q.code_snippet ? { language: q.code_language || '', snippet: q.code_snippet } : null, custom: true,
    });
  }
  for (const s of subjects) s.total = s.categories.reduce((n, c) => n + c.questions.length, 0);
  return subjects;
}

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
