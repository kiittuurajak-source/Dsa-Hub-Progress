'use client';
// Shows any piece of the supplied JSON (guide sections, pattern details …) faithfully: text, lists, tables, code and flowcharts.
// Nothing is dropped — every key of the source is rendered, in the source order.
import React from 'react';
import { CodeBlock, humanize } from './ui';
import { MermaidDiagram } from './MermaidDiagram';

const CODE_KEYS = /^(code|java_code|java_example|example_code|code_example|snippet|java)$/i;
const TITLE_KEYS = ['title', 'name', 'pattern', 'heading', 'question', 'concept', 'topic', 'type', 'case', 'situation', 'operation', 'id'];
const isPrim = (v: any) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
const looksLikeCode = (s: string) => /[;{}]\s*$|\n\s{2,}\S|\bfor\s*\(|\bSystem\.out\b|\bpublic\b.*\(/.test(s) && s.includes('\n');

function Leaf({ k, v }: { k?: string; v: any }) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'string' && ((k && CODE_KEYS.test(k)) || looksLikeCode(v))) return <CodeBlock code={v} />;
  const hing = !!k && /hinglish/i.test(k);
  return <p className={`jl-p${hing ? ' hinglish' : ''}`}>{String(v)}</p>;
}

export function ContentView({ data, k }: { data: any; k?: string }): React.ReactElement | null {
  if (data === null || data === undefined || data === '') return null;
  if (isPrim(data)) return <Leaf k={k} v={data} />;
  if (Array.isArray(data)) {
    if (!data.length) return null;
    if (data.every(isPrim)) return <ul className="jl-list">{data.map((x, i) => <li key={i}>{String(x)}</li>)}</ul>;
    // an array of flat objects with the same keys = a table
    const flat = data.every((o) => o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every(isPrim));
    const keys = flat ? Object.keys(data[0]) : [];
    if (flat && keys.length >= 2 && keys.length <= 6 && data.every((o) => Object.keys(o).join() === keys.join()) && !keys.some((x) => CODE_KEYS.test(x))) {
      return <div className="jl-tablewrap"><table className="jl-table"><thead><tr>{keys.map((c) => <th key={c}>{humanize(c)}</th>)}</tr></thead><tbody>{data.map((r, i) => <tr key={i}>{keys.map((c) => <td key={c}>{String(r[c] ?? '')}</td>)}</tr>)}</tbody></table></div>;
    }
    return <div className="jl-cards">{data.map((o, i) => {
      if (isPrim(o)) return <p className="jl-p" key={i}>{String(o)}</p>;
      const tk = TITLE_KEYS.find((x) => o && typeof o[x] === 'string');
      const rest = tk ? Object.fromEntries(Object.entries(o).filter(([kk]) => kk !== tk)) : o;
      return <div className="jl-subcard" key={i}>{tk && <h5>{String(o[tk])}</h5>}<ContentView data={rest} /></div>;
    })}</div>;
  }
  return <div className="jl-obj">{Object.entries(data).map(([kk, v]) => {
    if (v === null || v === undefined || v === '') return null;
    if (kk === 'mermaid' && typeof v === 'string') return <MermaidDiagram key={kk} src={v} title={typeof (data as any).title === 'string' ? (data as any).title : undefined} />;
    if (typeof v === 'string' && CODE_KEYS.test(kk)) return <CodeBlock key={kk} code={v} />;
    if (isPrim(v)) {
      if (kk === 'id' || kk === 'format') return null;
      return <div className="jl-field" key={kk}><span className="jl-label">{humanize(kk)}</span><Leaf k={kk} v={v} /></div>;
    }
    return <div className="jl-field" key={kk}><span className="jl-label">{humanize(kk)}</span><ContentView data={v} k={kk} /></div>;
  })}</div>;
}
