// Java DSA Lab: one question can hold up to 9 separate solutions — 3 languages (Java, JavaScript, Python) × 3 methods.
// They are all stored inside the existing `code` column of java_lab_items (no database change). Old rows that hold plain
// Java code keep working: plain text is read as "Java · Method 1".
export type Lang = 'java' | 'javascript' | 'python';
export type Method = 1 | 2 | 3;
export const LANGS: { id: Lang; label: string; monaco: string; ext: string; input: string }[] = [
  { id: 'java', label: 'Java', monaco: 'java', ext: 'java', input: 'Scanner(System.in)' },
  { id: 'javascript', label: 'JavaScript', monaco: 'javascript', ext: 'js', input: 'readline / process.stdin' },
  { id: 'python', label: 'Python', monaco: 'python', ext: 'py', input: 'input()' },
];
export const METHODS: Method[] = [1, 2, 3];
export type Slots = { s: Record<Lang, Partial<Record<Method, string>>>; d: Record<Lang, Partial<Record<Method, boolean>>> };
const MARK = '{"__dph":2';
export const emptySlots = (): Slots => ({ s: { java: {}, javascript: {}, python: {} }, d: { java: {}, javascript: {}, python: {} } });

export function parseSlots(raw?: string | null): Slots {
  const sl = emptySlots(); if (!raw) return sl;
  if (raw.startsWith(MARK)) {
    try { const o = JSON.parse(raw); for (const l of LANGS) for (const m of METHODS) { const v = o?.s?.[l.id]?.[m]; if (typeof v === 'string') sl.s[l.id][m] = v; if (o?.d?.[l.id]?.[m] === true) sl.d[l.id][m] = true; } } catch { /* damaged text → start empty */ }
    return sl;
  }
  sl.s.java[1] = raw; return sl;
}
/** Drops blank slots and slots equal to their starter, then writes the compact text that goes into the database. */
export function serializeSlots(sl: Slots, starter: (l: Lang, m: Method) => string): string {
  const out = emptySlots(); let extra = false;
  for (const l of LANGS) for (const m of METHODS) {
    const c = sl.s[l.id][m]; if (c && c.trim() !== '' && c.trim() !== starter(l.id, m).trim()) { out.s[l.id][m] = c; if (!(l.id === 'java' && m === 1)) extra = true; }
    if (sl.d[l.id][m]) { out.d[l.id][m] = true; extra = true; }
  }
  return extra ? JSON.stringify({ __dph: 2, s: out.s, d: out.d }) : (out.s.java[1] || '');
}
