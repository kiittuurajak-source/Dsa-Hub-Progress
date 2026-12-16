// Java Notes — the "Core Java Notes (English + Hinglish)" JSON, flattened into categories / topics for the Notes view.
import raw from './data/core_java_notes.json';

export type NoteTopic = {
  id: string; title: string; pages: number[]; coverage: string; english: string; hinglish: string; why?: string;
  points: string[]; mistakes: string[]; extra?: string; syntax?: string; code?: string; output?: string; dryRun: string[]; search: string;
};
export type NoteCategory = { id: string; no: number; group: 'main' | 'supp'; title: string; overview: string; pages: number[]; topics: NoteTopic[] };

const R: any = raw;
const arr = (v: any): string[] => (Array.isArray(v) ? v.map(String) : []);
const topic = (t: any): NoteTopic => {
  const n: NoteTopic = {
    id: String(t.id), title: String(t.title), pages: Array.isArray(t.source_pdf_pages) ? t.source_pdf_pages : [], coverage: String(t.source_coverage || ''),
    english: String(t.simple_english_explanation || ''), hinglish: String(t.hinglish_explanation || ''), why: t.why_it_matters || undefined,
    points: arr(t.important_points), mistakes: arr(t.common_mistakes), extra: t.extra_learning_note || undefined, syntax: t.syntax || undefined,
    code: t.example?.java_code || undefined, output: t.example?.expected_output || undefined, dryRun: arr(t.dry_run), search: '',
  };
  n.search = [n.title, n.english, n.hinglish, n.why, n.points.join(' '), n.mistakes.join(' '), n.extra, n.syntax, n.code, n.dryRun.join(' ')].join(' ').toLowerCase();
  return n;
};
const cat = (c: any, no: number, group: 'main' | 'supp'): NoteCategory => ({ id: String(c.id), no, group, title: String(c.title), overview: String(c.category_overview || ''), pages: Array.isArray(c.source_pdf_pages) ? c.source_pdf_pages : [], topics: (c.topics || []).map(topic) });

export const NOTES_CATEGORIES: NoteCategory[] = [
  ...(R.categories || []).map((c: any, i: number) => cat(c, i + 1, 'main')),
  ...(R.supplementary_categories || []).map((c: any, i: number) => cat(c, i + 1, 'supp')),
];
export const NOTES_INFO = R.document_info || {};
export const NOTES_READING = R.reading_guide || {};
export const NOTES_ROADMAP: { number: number; title: string; subtopics: string[] }[] = R.original_roadmap || [];
export const NOTES_TABLES: { id: string; title: string; rows: Record<string, string>[] }[] = R.quick_revision_tables || [];
export const NOTES_COVERAGE: { topic: string; status: string }[] = R.source_coverage_notes || [];
export const NOTES_ACCURACY: string[] = arr(R.accuracy_and_version_notes);
export const NOTES_CHECKLIST: string[] = arr(R.final_revision_checklist);
export const notesKey = (topicId: string) => `notes:${topicId}`;
export const notesKeys = () => NOTES_CATEGORIES.flatMap((c) => c.topics.map((t) => notesKey(t.id)));
export const CHECKLIST_KEY = 'notes:checklist';
