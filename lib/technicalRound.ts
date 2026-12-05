// Technical Round data. The five JSON files in lib/technical/ are the ONLY source of questions and answers —
// nothing is rewritten, shortened or generated here. This module only reads them into one shape:
//   subject -> categories (taken from the data, never hard-coded) -> questions.
// Question identity everywhere (database, state, UI) is  subject + question id.
import cnRaw from './technical/computer_networks_questions.json';
import oopsRaw from './technical/oops_interview_questions.json';
import osRaw from './technical/operating_system_questions.json';
import dbmsRaw from './technical/dbms_questions.json';
import hrRaw from './technical/hr_interview_questions.json';

export * from './technicalTypes';
import type { TechSubjectKey, TechCode, TechQuestion, TechCategory, TechExtras, TechSubject } from './technicalTypes';
import { allTechQuestions } from './technicalTypes';

function toCode(v: any): TechCode | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'string') return { language: '', snippet: v };
  if (typeof v === 'object' && typeof v.snippet === 'string' && v.snippet !== '') return { language: String(v.language || ''), snippet: v.snippet };
  return null;
}
function toQuestion(subject: TechSubjectKey, category: string, q: any): TechQuestion {
  return {
    subject, id: Number(q.id), category,
    subcategory: q.subcategory === undefined || q.subcategory === null || q.subcategory === '' ? null : String(q.subcategory),
    question: String(q.question), english: String(q.english), hinglish: String(q.hinglish), code: toCode(q.code),
  };
}
// Files shaped as { sections:[{section_title, questions[]}] } (Computer Networks, OS, DBMS)
function fromSections(subject: TechSubjectKey, raw: any): TechCategory[] {
  return (raw.sections as any[]).map((s) => ({ name: String(s.section_title), questions: (s.questions as any[]).map((q) => toQuestion(subject, String(s.section_title), q)) }));
}
// Files shaped as { questions:[{category, ...}] } (OOPS, HR): categories are the unique values, in order of appearance.
function fromFlat(subject: TechSubjectKey, raw: any): TechCategory[] {
  const cats: TechCategory[] = [];
  for (const q of raw.questions as any[]) {
    const name = String(q.category);
    let c = cats.find((x) => x.name === name);
    if (!c) { c = { name, questions: [] }; cats.push(c); }
    c.questions.push(toQuestion(subject, name, q));
  }
  return cats;
}
const strList = (v: any): string[] => (Array.isArray(v) ? v.map((x) => String(x)) : []);

function build(key: TechSubjectKey, name: string, raw: any, categories: TechCategory[], extras: TechExtras): TechSubject {
  return { key, name, fileTitle: String(raw.title || name), categories, total: categories.reduce((n, c) => n + c.questions.length, 0), extras };
}

const cn: any = cnRaw, oops: any = oopsRaw, os: any = osRaw, dbms: any = dbmsRaw, hr: any = hrRaw;
const fullForms = (raw: any) => ({ title: 'Quick revision — full forms', headA: 'Short form', headB: 'Full form', rows: (raw.quick_revision_full_forms as any[]).map((r) => [String(r.short_form), String(r.full_form)] as [string, string]) });

export const TECH_SUBJECTS: TechSubject[] = [
  build('computer_networks', 'Computer Networks', cn, fromSections('computer_networks', cn), {
    fullForms: fullForms(cn),
    lists: [{ title: 'Most important topics for interview revision', items: strList(cn.most_important_topics_for_interview_revision) }],
    notes: [{ title: 'Interview tip', text: String(cn.interview_tip || '') }],
  }),
  build('oops', 'OOPS', oops, fromFlat('oops', oops), {
    fullForms: { title: 'Quick revision — keywords', headA: 'Keyword', headB: 'Meaning', rows: (oops.quick_revision_keywords as any[]).map((r) => [String(r.keyword), String(r.meaning)] as [string, string]) },
    lists: [{ title: 'Most important topics for freshers', items: strList(oops.most_important_topics_for_freshers) }],
    notes: [{ title: 'Interview tip', text: String(oops.interview_tip || '') }],
  }),
  build('operating_system', 'Operating System', os, fromSections('operating_system', os), {
    fullForms: fullForms(os),
    lists: [{ title: 'Most important OS topics for fresher interviews', items: strList(os.most_important_os_topics_for_fresher_interviews) }],
    notes: [{ title: 'Interview tip', text: String(os.interview_tip || '') }],
  }),
  build('dbms', 'DBMS', dbms, fromSections('dbms', dbms), {
    fullForms: fullForms(dbms),
    lists: [{ title: 'Most important DBMS topics for fresher interviews', items: strList(dbms.most_important_dbms_topics_for_fresher_interviews) }],
    notes: [{ title: 'Interview tip', text: String(dbms.interview_tip || '') }],
  }),
  build('hr', 'HR Round', hr, fromFlat('hr', hr), {
    lists: [
      { title: 'Most important 15 questions', items: strList(hr.most_important_15_questions) },
      { title: 'Important interview tips', items: strList(hr.important_interview_tips) },
    ],
    notes: [{ title: 'Remember', text: String(hr.remember || '') }],
  }),
];

export const TECH_SUBJECT_BY_KEY: Record<string, TechSubject> = Object.fromEntries(TECH_SUBJECTS.map((s) => [s.key, s]));
export function findTechQuestion(subject: string, id: number): TechQuestion | null {
  const s = TECH_SUBJECT_BY_KEY[subject]; if (!s) return null;
  for (const c of s.categories) { const q = c.questions.find((x) => x.id === id); if (q) return q; }
  return null;
}

