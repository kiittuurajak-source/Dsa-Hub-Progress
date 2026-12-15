// Java DSA Lab — the student's own categories and questions, and edits of the built-in ones.
// The built-in data (lib/javalab/data) is never modified. `applyContent` lays the student's rows over it:
//   · type 'override' + id = qkey of a built-in question / task → its title and fields are replaced (until "reset to original")
//   · type 'override' + id = `group:<group id>`                  → a built-in category is renamed
//   · type 'group'                                               → a new category inside a phase / stage
//   · type 'question'                                            → a new question inside any category
import type { ContentRow } from './sync';
import type { LabBank, LabGroup, LabKind, LabPhase, LabQuestion } from './data';

export const customQKey = (id: string) => `lab:${id}`;
export const newContentId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export type ExampleForm = { input: string; output: string };
export type QForm = { title: string; statement: string; input: string; output: string; constraints: string; examples: ExampleForm[]; whatToDo: string; whatNotToDo: string; english: string; hinglish: string; code: string };
export const emptyForm = (): QForm => ({ title: '', statement: '', input: '', output: '', constraints: '', examples: [{ input: '', output: '' }], whatToDo: '', whatNotToDo: '', english: '', hinglish: '', code: '' });
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const list = (v: any): string[] => (Array.isArray(v) ? v.map(String) : v == null || v === '' ? [] : [String(v)]);

// form -> the same field names the built-in questions use (so every screen shows custom and built-in questions the same way)
export function formToBody(kind: LabKind, f: QForm): Record<string, any> {
  if (kind === 'oops') return { english_answer: f.english.trim(), hinglish_answer: f.hinglish.trim(), code_example: f.code.trim() ? { language: 'java', code: f.code.replace(/\s+$/, '') } : null };
  return {
    [kind === 'logic' ? 'problem_statement' : 'description']: f.statement.trim(),
    input_format: f.input.trim(), output_format: f.output.trim(),
    assumptions_and_constraints: lines(f.constraints),
    examples: f.examples.filter((e) => e.input.trim() || e.output.trim()).map((e, i) => ({ example_id: i + 1, input: e.input.trim(), output: e.output.trim() })),
    what_to_do: lines(f.whatToDo), what_not_to_do: lines(f.whatNotToDo),
  };
}
export function questionToForm(q: LabQuestion): QForm {
  const r = q.raw || {};
  if (q.kind === 'oops') return { ...emptyForm(), title: q.title, english: r.english_answer || '', hinglish: r.hinglish_answer || '', code: r.code_example?.code || '' };
  const ex = (r.examples || []).map((e: any) => ({ input: String(e.input ?? ''), output: String(e.output ?? '') }));
  return { ...emptyForm(), title: q.title, statement: (q.kind === 'logic' ? r.problem_statement : r.description) || '', input: r.input_format || '', output: r.output_format || '', constraints: list(r.assumptions_and_constraints).join('\n'), examples: ex.length ? ex : [{ input: '', output: '' }], whatToDo: list(r.what_to_do).join('\n'), whatNotToDo: list(r.what_not_to_do).join('\n') };
}

function finish(bank: LabBank, phases: LabPhase[]): LabBank {
  const questions = phases.flatMap((p) => p.questions);
  return { ...bank, phases, questions, byKey: Object.fromEntries(questions.map((q) => [q.qkey, q])) };
}
export function applyContent(bank: LabBank, rows: ContentRow[]): LabBank {
  const mine = rows.filter((r) => r.bank === bank.kind);
  if (!mine.length) return bank;
  const ov = new Map(mine.filter((r) => r.type === 'override' && !r.deleted).map((r) => [r.id, r] as const));
  const cq = mine.filter((r) => r.type === 'question' && !r.deleted).sort((a, b) => (a.id < b.id ? -1 : 1));
  const cg = mine.filter((r) => r.type === 'group' && !r.deleted).sort((a, b) => (a.id < b.id ? -1 : 1));
  let order = Math.max(0, ...bank.questions.map((q) => q.order));
  const mk = (r: ContentRow, phaseId: string, groupId: string, groupTitle: string): LabQuestion => ({ qkey: customQKey(r.id), kind: bank.kind, id: r.id, title: r.title, module: bank.module, phaseId, groupId, groupTitle, order: ++order, custom: true, raw: r.body || {} });
  const patch = (q: LabQuestion, groupTitle: string): LabQuestion => { const o = ov.get(q.qkey); return o ? { ...q, groupTitle, title: o.title || q.title, raw: { ...q.raw, ...o.body }, edited: true } : q.groupTitle === groupTitle ? q : { ...q, groupTitle }; };
  const phases: LabPhase[] = bank.phases.map((p) => {
    const groups: LabGroup[] = p.groups.map((g) => {
      const title = ov.get(`group:${g.id}`)?.title || g.title;
      return { ...g, title, questions: [...g.questions.map((q) => patch(q, title)), ...cq.filter((r) => r.group_id === g.id).map((r) => mk(r, p.id, g.id, title))], tasks: g.tasks.map((t) => patch(t, title)) };
    });
    for (const r of cg.filter((x) => x.phase_id === p.id)) groups.push({ id: r.id, title: r.title, custom: true, questions: cq.filter((x) => x.group_id === r.id).map((x) => mk(x, p.id, r.id, r.title)), tasks: [] });
    return { ...p, groups, questions: groups.flatMap((g) => g.questions), tasks: groups.flatMap((g) => g.tasks) };
  });
  return finish(bank, phases);
}
// one lookup for every screen: built-in (with edits) + custom questions + tasks
export function questionIndex(banks: LabBank[]): Record<string, LabQuestion> {
  const out: Record<string, LabQuestion> = {};
  for (const b of banks) for (const p of b.phases) { for (const q of p.questions) out[q.qkey] = q; for (const t of p.tasks) out[t.qkey] = t; }
  return out;
}
