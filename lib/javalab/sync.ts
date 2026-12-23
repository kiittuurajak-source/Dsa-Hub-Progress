// Java DSA Lab — row types and the pure merge logic used when this device and Supabase are brought together (PC ↔ mobile).
export type ItemStatus = 'todo' | 'attempted' | 'solved';
export type SolveMode = 'solved' | 'hint' | 'seen';   // solved on my own · needed a hint · looked at the solution
export type ItemRow = { qkey: string; status: ItemStatus; solve_mode: SolveMode | null; bookmarked: boolean; notes: string; code: string; stdin: string; solved_at: string | null; last_opened_at: string | null; updated_at: string };
export type ComplexityRow = { question_id: string; selected: string; correct: boolean; attempts: number; first_try_correct: boolean; updated_at: string };
export type TopicRow = { key: string; learned: boolean; revised: boolean; checks: Record<string, boolean>; updated_at: string };
export type ActivityRow = { day: string; count: number; updated_at: string };
export type ContentRow = { id: string; type: 'question' | 'group' | 'override' | 'snippet' | 'note'; bank: 'logic' | 'arr' | 'oops' | 'rough' | 'notes'; phase_id: string; group_id: string; title: string; body: Record<string, any>; deleted: boolean; updated_at: string };
export type LabTable = 'items' | 'tracker' | 'complexity' | 'topics' | 'activity' | 'content';
export const TABLE_NAME: Record<LabTable, string> = { items: 'java_lab_items', tracker: 'java_lab_tracker', complexity: 'java_lab_complexity', topics: 'java_lab_topics', activity: 'java_lab_activity', content: 'java_lab_content' };
export const TABLE_KEY: Record<LabTable, string> = { items: 'qkey', tracker: 'qkey', complexity: 'question_id', topics: 'key', activity: 'day', content: 'id' };
export const CONFLICT: Record<LabTable, string> = { items: 'user_id,qkey', tracker: 'user_id,qkey', complexity: 'user_id,question_id', topics: 'user_id,key', activity: 'user_id,day', content: 'user_id,id' };
// pending[table][key] = the updated_at the row had when it was queued; a key stays queued until the server confirms that same version
export type Pending = Record<LabTable, Record<string, string>>;
export const emptyPending = (): Pending => ({ items: {}, tracker: {}, complexity: {}, topics: {}, activity: {}, content: {} });

export const emptyItem = (qkey: string): ItemRow => ({ qkey, status: 'todo', solve_mode: null, bookmarked: false, notes: '', code: '', stdin: '', solved_at: null, last_opened_at: null, updated_at: '' });

// Server rows + local rows. A row that still waits to be uploaded wins (it is the newest thing the student did on this device);
// otherwise the row changed most recently wins. Rows that exist on only one side are kept.
export function mergeRows<T extends { updated_at: string }>(server: Record<string, T>, local: Record<string, T>, pendingKeys: Record<string, string>): Record<string, T> {
  const out: Record<string, T> = { ...server };
  for (const [k, l] of Object.entries(local || {})) {
    const s = server[k];
    if (!s) { out[k] = l; continue; }
    if (pendingKeys[k] !== undefined) { out[k] = l; continue; }
    out[k] = (l.updated_at || '') > (s.updated_at || '') ? l : s;
  }
  return out;
}
// Activity counts only ever grow during a day, so the larger number wins (two devices can both have studied).
export function mergeActivity(server: Record<string, ActivityRow>, local: Record<string, ActivityRow>): Record<string, ActivityRow> {
  const out: Record<string, ActivityRow> = { ...server };
  for (const [k, l] of Object.entries(local || {})) out[k] = !out[k] || l.count > out[k].count ? l : out[k];
  return out;
}
// What statuses may follow what: solving is never undone by a later "attempted" save, only by the student un-ticking Solved.
export function statusAfterSave(prev: ItemStatus, codeNotEmpty: boolean): ItemStatus {
  if (prev === 'solved') return 'solved';
  return codeNotEmpty ? 'attempted' : prev === 'attempted' ? 'attempted' : 'todo';
}
export const isMissingTable = (err: any) => !!err && (err.code === '42P01' || err.code === 'PGRST205' || /does not exist|schema cache|Could not find the table/i.test(String(err.message || '')));
export const isOfflineError = (err: any) => !!err && (/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(String(err.message || err)) || err.name === 'TypeError');
