'use client';
// The content of one question, laid out like a coding-interview platform. Works for Logic, Arrays & Strings and OOPS questions.
import React, { useState } from 'react';
import type { LabQuestion } from '@/lib/javalab/data';
import { CodeBlock, asList } from './ui';

// like a hint: hidden until the student asks for it
function Reveal({ label, tone, children }: { label: string; tone?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <section className={`jl-qblock jl-reveal${tone ? ` ${tone}` : ''}`}><div className="jl-reveal-head"><h4>{label}</h4><button type="button" className="jl-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Hide' : `Show ${label.toLowerCase()}`}</button></div>{open && children}</section>;
}
function Block({ label, children, tone }: { label: string; children: React.ReactNode; tone?: string }) { return <section className={`jl-qblock${tone ? ` ${tone}` : ''}`}><h4>{label}</h4>{children}</section>; }
const Lines = ({ v }: { v: any }) => { const a = asList(v); if (!a.length) return null; return a.length === 1 ? <p className="jl-p">{a[0]}</p> : <ul className="jl-list">{a.map((x, i) => <li key={i}>{x}</li>)}</ul>; };

export function QuestionBody({ q, onUseInput }: { q: LabQuestion; onUseInput?: (text: string) => void }) {
  const r = q.raw;
  if (q.kind === 'oops') {
    return <div className="jl-qbody">
      <Block label="English answer"><p className="jl-p">{r.english_answer}</p></Block>
      <Block label="Hinglish answer" tone="hinglish"><p className="jl-p hinglish">{r.hinglish_answer}</p></Block>
      {r.code_example?.code && <Block label="Java code example"><CodeBlock code={r.code_example.code} lang={r.code_example.language || 'java'} /></Block>}
      {r.source_page ? <p className="jl-muted">Source: PDF page {r.source_page}</p> : null}
    </div>;
  }
  if (r.task) return <div className="jl-qbody"><Block label="Practice task"><p className="jl-p"><b>{q.title}</b></p><p className="jl-p">{r.description}</p></Block></div>;
  const statement = q.kind === 'logic' ? r.problem_statement : r.description;
  const examples: { input: string; output: string; example_id?: number }[] = r.examples || [];
  return <div className="jl-qbody">
    <Block label="Problem statement"><p className="jl-p">{statement}</p></Block>
    <div className="jl-io">
      {r.input_format && <Block label="Input"><p className="jl-p">{r.input_format}</p></Block>}
      {r.output_format && <Block label="Output"><p className="jl-p">{r.output_format}</p></Block>}
    </div>
    {asList(r.assumptions_and_constraints).length > 0 && <Block label="Assumptions & constraints"><Lines v={r.assumptions_and_constraints} /></Block>}
    {examples.length > 0 && <Block label="Examples">{examples.map((ex, i) => <div className="jl-example" key={i}>
      <div className="jl-example-head"><b>Example {ex.example_id ?? i + 1}</b>{onUseInput && <button type="button" className="jl-ghost" onClick={() => onUseInput(String(ex.input))}>Use input</button>}</div>
      <div><span className="jl-label">Input</span><pre className="jl-pre">{ex.input}</pre></div>
      <div><span className="jl-label">Output</span><pre className="jl-pre">{ex.output}</pre></div>
    </div>)}</Block>}
    {asList(r.what_to_do).length > 0 && <Reveal label="What to do" tone="do"><Lines v={r.what_to_do} /></Reveal>}
    {asList(r.what_not_to_do).length > 0 && <Reveal label="What not to do" tone="dont"><Lines v={r.what_not_to_do} /></Reveal>}
  </div>;
}
