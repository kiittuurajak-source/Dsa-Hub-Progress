// Java Notes — the "Core Java Notes (English + Hinglish)" JSON, flattened into categories / topics for the Notes view.
import raw from './data/core_java_notes.json';
import type { ContentRow } from './sync';

export type NoteTopic = {
  id: string; title: string; pages: number[]; coverage: string; english: string; hinglish: string; why?: string;
  points: string[]; mistakes: string[]; extra?: string; syntax?: string; code?: string; output?: string; dryRun: string[]; search: string;
  cat: string; custom?: boolean; edited?: boolean; rowId?: string; order?: number;   // set by buildNotes: the student's own topics / edits
};
export type NoteCategory = { id: string; no: number; group: 'main' | 'supp' | 'mine'; custom?: boolean; rowId?: string; title: string; overview: string; pages: number[]; topics: NoteTopic[] };

const R: any = raw;
const arr = (v: any): string[] => (Array.isArray(v) ? v.map(String) : []);
const topic = (t: any): NoteTopic => {
  const n: NoteTopic = {
    id: String(t.id), title: String(t.title), pages: Array.isArray(t.source_pdf_pages) ? t.source_pdf_pages : [], coverage: String(t.source_coverage || ''),
    english: String(t.simple_english_explanation || ''), hinglish: String(t.hinglish_explanation || ''), why: t.why_it_matters || undefined,
    points: arr(t.important_points), mistakes: arr(t.common_mistakes), extra: t.extra_learning_note || undefined, syntax: t.syntax || undefined,
    code: t.example?.java_code || undefined, output: t.example?.expected_output || undefined, dryRun: arr(t.dry_run), search: '', cat: '',
  };
  n.search = [n.title, n.english, n.hinglish, n.why, n.points.join(' '), n.mistakes.join(' '), n.extra, n.syntax, n.code, n.dryRun.join(' ')].join(' ').toLowerCase();
  return n;
};
const cat = (c: any, no: number, group: 'main' | 'supp'): NoteCategory => ({ id: String(c.id), no, group, title: String(c.title), overview: String(c.category_overview || ''), pages: Array.isArray(c.source_pdf_pages) ? c.source_pdf_pages : [], topics: (c.topics || []).map((t: any) => ({ ...topic(t), cat: String(c.id) })) });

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

// ---------------------------------------------------------------------------------------------------------------------
// Student edits: change any built-in topic, add your own topics / categories. Stored in java_lab_content (bank 'notes').
//   note-edit:<topicId>  (phase 'edit')      → your edited version of a built-in topic
//   note-new:<random>    (phase 'topic')     → your own topic, group_id = the category it lives in
//   note-cat:<random>    (phase 'category')  → your own category
// ---------------------------------------------------------------------------------------------------------------------
export type NoteFields = { english: string; hinglish: string; why: string; syntax: string; code: string; output: string; dryRun: string[]; points: string[]; mistakes: string[]; extra: string };
export const emptyNoteFields = (): NoteFields => ({ english: '', hinglish: '', why: '', syntax: '', code: '', output: '', dryRun: [], points: [], mistakes: [], extra: '' });
export const topicFields = (t: NoteTopic): NoteFields => ({ english: t.english, hinglish: t.hinglish, why: t.why || '', syntax: t.syntax || '', code: t.code || '', output: t.output || '', dryRun: t.dryRun, points: t.points, mistakes: t.mistakes, extra: t.extra || '' });
const strArr = (v: any): string[] => (Array.isArray(v) ? v.map(String).filter((x) => x.trim() !== '') : []);
const searchOf = (n: NoteTopic) => [n.title, n.english, n.hinglish, n.why, n.points.join(' '), n.mistakes.join(' '), n.extra, n.syntax, n.code, n.dryRun.join(' ')].join(' ').toLowerCase();
const applyBody = (n: NoteTopic, title: string, b: Record<string, any>): NoteTopic => {
  const m = { ...n, title: title.trim() || n.title, english: String(b.english ?? ''), hinglish: String(b.hinglish ?? ''), why: b.why ? String(b.why) : undefined, syntax: b.syntax ? String(b.syntax) : undefined, code: b.code ? String(b.code) : undefined, output: b.output ? String(b.output) : undefined,
    dryRun: strArr(b.dryRun), points: strArr(b.points), mistakes: strArr(b.mistakes), extra: b.extra ? String(b.extra) : undefined, order: typeof b.n === 'number' ? b.n : n.order };
  m.search = searchOf(m); return m;
};
/** The built-in notes + everything the student edited or added. */
export function buildNotes(rows: ContentRow[]): NoteCategory[] {
  const live = rows.filter((r) => r.bank === 'notes' && r.type === 'note' && !r.deleted);
  const edits = new Map<string, ContentRow>(); live.filter((r) => r.phase_id === 'edit').forEach((r) => edits.set(r.id.replace(/^note-edit:/, ''), r));
  const cats: NoteCategory[] = NOTES_CATEGORIES.map((c) => ({ ...c, topics: c.topics.map((t) => { const e = edits.get(t.id); return e ? { ...applyBody(t, e.title, e.body || {}), edited: true, rowId: e.id } : t; }) }));
  live.filter((r) => r.phase_id === 'category').sort((a, b) => (a.body?.n || 0) - (b.body?.n || 0)).forEach((r, i) => cats.push({ id: r.id, no: i + 1, group: 'mine', custom: true, rowId: r.id, title: r.title || 'My category', overview: String(r.body?.overview || ''), pages: [], topics: [] }));
  const mine = live.filter((r) => r.phase_id === 'topic').sort((a, b) => (a.body?.n || 0) - (b.body?.n || 0));
  for (const r of mine) {
    const home = cats.find((c) => c.id === r.group_id) || cats.find((c) => c.group === 'mine') || cats[0]; if (!home) continue;
    const base: NoteTopic = { id: r.id, title: r.title, pages: [], coverage: '', english: '', hinglish: '', points: [], mistakes: [], dryRun: [], search: '', cat: home.id, custom: true, rowId: r.id };
    home.topics = [...home.topics, applyBody(base, r.title, r.body || {})];
  }
  return cats;
}
