// Java DSA Lab — the 7 source files, exactly as supplied, normalised into one navigable structure.
// IDs, wording, phases, categories, levels and ordering are preserved; nothing is added, removed or renamed.
import logicRaw from './data/master_logic_building_complete_questions.json';
import arrRaw from './data/arrays_strings_complete_question_bank.json';
import tcRaw from './data/Time_Complexity_Problem_Set_Hinglish_Analysis.json';
import guideRaw from './data/time_complexity_complete_hinglish_guide.json';
import patternRaw from './data/pattern.json';
import oopsRaw from './data/OOPS_Interview_Questions__1_.json';
import treesRaw from './data/roadmap_decision_trees.json';

export type LabKind = 'logic' | 'arr' | 'oops';
export type LabQuestion = { qkey: string; kind: LabKind; id: string; title: string; module: string; phaseId: string; groupId: string; groupTitle: string; order: number; raw: any; isTask?: boolean; custom?: boolean; edited?: boolean };
export type LabGroup = { id: string; title: string; note?: string; questions: LabQuestion[]; tasks: LabQuestion[]; custom?: boolean };
export type LabPhase = { id: string; label: string; title: string; subtitle?: string; goal?: string; color?: string; groups: LabGroup[]; questions: LabQuestion[]; tasks: LabQuestion[] };
export type LabBank = { kind: LabKind; module: string; phases: LabPhase[]; questions: LabQuestion[]; byKey: Record<string, LabQuestion> };

export const qkeyOf = (kind: LabKind, id: string) => `${kind}:${id}`;

function finish(kind: LabKind, module: string, phases: LabPhase[]): LabBank {
  const questions = phases.flatMap((p) => p.questions);
  return { kind, module, phases, questions, byKey: Object.fromEntries(questions.map((q) => [q.qkey, q])) };
}

// ---- 1. Logic Mastery (6 phases · 280 questions) ----
export const LOGIC_MODULE = 'Logic Mastery';
function buildLogic(): LabBank {
  const raw: any = logicRaw; let order = 0;
  const phases: LabPhase[] = raw.phases.map((p: any) => {
    const pid = `P${p.phase_number}`;
    const groups: LabGroup[] = p.groups.map((g: any, gi: number) => {
      const gid = `${pid}-G${gi + 1}`;
      const questions: LabQuestion[] = g.questions.map((q: any) => ({ qkey: qkeyOf('logic', q.id), kind: 'logic' as const, id: q.id, title: q.title, module: LOGIC_MODULE, phaseId: pid, groupId: gid, groupTitle: g.group_name, order: ++order, raw: q }));
      return { id: gid, title: g.group_name, note: g.section_note, questions, tasks: [] };
    });
    return { id: pid, label: `Phase ${p.phase_number}`, title: p.phase_name, subtitle: p.subtitle, goal: p.goal, groups, questions: groups.flatMap((g) => g.questions), tasks: [] };
  });
  return finish('logic', LOGIC_MODULE, phases);
}

// ---- 2. Arrays & Strings Practice Hub (6 phases · 210 questions; phases 1 and 3 are operation checklists) ----
export const ARR_MODULE = 'Arrays & Strings';
function buildArr(): LabBank {
  const raw: any = arrRaw; const byId: Record<string, any> = Object.fromEntries(raw.questions.map((q: any) => [q.id, q])); let order = 0;
  const phases: LabPhase[] = raw.phases.map((p: any, pi: number) => {
    const groups: LabGroup[] = p.categories.map((c: any) => {
      const questions: LabQuestion[] = (c.question_ids || []).map((id: string) => { const q = byId[id]; return { qkey: qkeyOf('arr', id), kind: 'arr' as const, id, title: q.title, module: ARR_MODULE, phaseId: p.phase_id, groupId: c.category_id, groupTitle: c.name, order: ++order, raw: q }; });
      // the operation checklists of phases 1 and 3 are practice tasks: each one opens the Java editor, has notes, a bookmark and revisions like a question
      const tasks: LabQuestion[] = (c.tasks || []).map((t: string, i: number) => ({ qkey: `arrtask:${c.category_id}:${i + 1}`, kind: 'arr' as const, id: `${c.category_id}:${i + 1}`, title: t, module: ARR_MODULE, phaseId: p.phase_id, groupId: c.category_id, groupTitle: c.name, order: i + 1, isTask: true, raw: { task: true, description: `Practice task from “${c.name}”. Write a Java program (or method) that does this, then run it with your own input in the Custom input box.` } }));
      return { id: c.category_id, title: c.name, questions, tasks };
    });
    return { id: p.phase_id, label: `Phase ${pi + 1}`, title: p.title, groups, questions: groups.flatMap((g) => g.questions), tasks: groups.flatMap((g) => g.tasks) };
  });
  return finish('arr', ARR_MODULE, phases);
}

// ---- 7. Java OOPS – Interview Preparation Hub (8 stages · 12 categories · 140 questions) ----
export const OOPS_MODULE = 'Java OOPS';
function buildOops(): LabBank {
  const raw: any = oopsRaw;
  const phases: LabPhase[] = raw.stages.map((s: any) => {
    const groups: LabGroup[] = raw.categories.filter((c: any) => c.stage_id === s.id).map((c: any) => {
      const questions: LabQuestion[] = raw.questions.filter((q: any) => q.category_id === c.id).sort((a: any, b: any) => a.question_number - b.question_number)
        .map((q: any) => ({ qkey: qkeyOf('oops', q.id), kind: 'oops' as const, id: q.id, title: q.question, module: OOPS_MODULE, phaseId: s.id, groupId: c.id, groupTitle: c.title, order: q.question_number, raw: q }));
      return { id: c.id, title: c.title, questions, tasks: [] };
    });
    return { id: s.id, label: `Stage ${s.stage_number}`, title: s.title, color: s.color, groups, questions: groups.flatMap((g) => g.questions), tasks: [] };
  });
  return finish('oops', OOPS_MODULE, phases);
}

export const LOGIC = buildLogic();
export const ARRSTR = buildArr();
export const OOPS = buildOops();
export const BANKS: Record<LabKind, LabBank> = { logic: LOGIC, arr: ARRSTR, oops: OOPS };
export const ALL_QUESTIONS: LabQuestion[] = [...LOGIC.questions, ...ARRSTR.questions, ...OOPS.questions];
export const ALL_TASKS: LabQuestion[] = ARRSTR.phases.flatMap((p) => p.tasks);
export const QUESTION_BY_KEY: Record<string, LabQuestion> = Object.fromEntries([...ALL_QUESTIONS, ...ALL_TASKS].map((q) => [q.qkey, q]));
export const LOGIC_META = (logicRaw as any).metadata;
export const LOGIC_HOW_TO = (logicRaw as any).how_to_use_this_sheet as string[];
export const LOGIC_CONVENTIONS = (logicRaw as any).format_conventions as Record<string, string>;
export const ARR_META = (arrRaw as any).metadata;
export const OOPS_META = (oopsRaw as any).subject;

// ---- 3. Complexity Analysis – Practice Set (25 questions) ----
// Big-O answer ladder shown to the student. Each question offers the correct answer and its nearest neighbours on this ladder.
export const BIGO_LADDER = ['O(1)', 'O(log n)', 'O((log n)²)', 'O(√n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(n² log n)', 'O(n³)', 'O(n³ log n)', 'O(n⁴)', 'O(2ⁿ)', 'O(n!)', 'O(n · n!)', 'Best/Avg O(n log n), Worst O(n²)'] as const;
const SUPERSCRIPT: Record<string, string> = { '^2': '²', '^3': '³', '^4': '⁴', '^n': 'ⁿ' };
// The expected answers that carry extra wording in the source are mapped to the clean ladder entry; the full original text is always shown after answering.
export function canonicalComplexity(expected: string): string {
  const e = expected.trim();
  if (/^Average\/best/i.test(e)) return 'Best/Avg O(n log n), Worst O(n²)';
  const head = e.replace(/\s+(?:\(|for\b).*$/i, '').trim();
  let s = head; for (const k of Object.keys(SUPERSCRIPT)) s = s.split(k).join(SUPERSCRIPT[k]);
  return s;
}
export function complexityOptions(correct: string): string[] {
  const ladder = BIGO_LADDER.filter((x) => x === correct || x !== 'Best/Avg O(n log n), Worst O(n²)');
  const idx = ladder.indexOf(correct as any);
  const near = ladder.map((v, i) => ({ v, d: Math.abs(i - idx) * 2 + (i > idx ? 0 : 1) })).sort((a, b) => a.d - b.d).slice(0, 6).map((x) => x.v);
  return ladder.filter((v) => near.includes(v));
}
export type TcQuestion = { id: string; number: number; title: string; difficulty: string; pattern: string; code: string; language: string; expected: string; correct: string; options: string[]; english: string[]; hinglish: string[]; tip: string; note: string; page: number; sourceNote?: string };
export const COMPLEXITY_META = { title: (tcRaw as any).title, language: (tcRaw as any).language, purpose: (tcRaw as any).purpose, howTo: (tcRaw as any).how_to_use as string[], rules: (tcRaw as any).important_rules as { pattern: string; complexity: string; hinglish: string }[], final: (tcRaw as any).final_reminder as string };
export const COMPLEXITY: TcQuestion[] = ((tcRaw as any).questions as any[]).map((q) => {
  const correct = canonicalComplexity(q.expected_time_complexity);
  const sn = ((tcRaw as any).source_accuracy_notes as any[]).find((n) => n.question_id === q.id);
  return { id: q.id, number: q.question_number, title: q.title, difficulty: q.difficulty, pattern: q.pattern, code: q.code, language: q.code_language, expected: q.expected_time_complexity, correct, options: complexityOptions(correct), english: q.analysis_english, hinglish: q.analysis_hinglish, tip: q.recognition_tip, note: q.important_note, page: q.source_page, sourceNote: sn?.note };
});

// ---- 4. Time Complexity Master Guide ----
export const GUIDE: any = guideRaw;
// ---- 6. DSA Pattern Identification ----
export const PATTERNS: any[] = (patternRaw as any).learning_order;
export const PATTERN_COMPARISONS: { situation: string; pattern: string }[] = (patternRaw as any).special_learning_section.comparisons;
export const PATTERN_META = { heading: (patternRaw as any).main_page.heading, subtitle: (patternRaw as any).main_page.subtitle, description: (patternRaw as any).main_page.description, confusion: (patternRaw as any).special_learning_section, layout: (patternRaw as any).topic_detail_layout.sections_in_order as string[] };
export function patternLevels(difficulty: string): ('Beginner' | 'Intermediate' | 'Advanced')[] {
  const parts = difficulty.split('-').map((x) => x.trim().toLowerCase());
  const rank = (w: string) => (w.startsWith('easy') ? 0 : w.startsWith('medium') ? 1 : 2);
  const lo = rank(parts[0]), hi = rank(parts[parts.length - 1]);
  return (['Beginner', 'Intermediate', 'Advanced'] as const).filter((_, i) => i >= lo && i <= hi);
}
// ---- 5. DSA Learning Hub: the 4 visual decision trees from roadmap.json ----
export const DECISION_TREES: { id: number; title: string; diagram_type: string; mermaid: string; description: string }[] = (treesRaw as any).visual_decision_trees;
