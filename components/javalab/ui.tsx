'use client';
// Small shared building blocks for the Java DSA Lab (all colours come from the site's theme variables).
import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

export type Tone = 'accent' | 'good' | 'hint' | 'info' | 'purple' | 'danger';
export function Bar({ pct, tone = 'accent', label }: { pct: number; tone?: Tone; label?: string }) {
  const p = Math.max(0, Math.min(100, pct));
  return <div className={`jl-bar t-${tone}`} role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={label || 'progress'}><i style={{ width: `${p}%` }} /></div>;
}
export function Ring({ pct, size = 78, label }: { pct: number; size?: number; label?: string }) {
  const r = (size - 10) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return <svg className="jl-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label || 'progress'} ${p}%`}>
    <circle cx={size / 2} cy={size / 2} r={r} className="jl-ring-bg" strokeWidth="8" fill="none" />
    <circle cx={size / 2} cy={size / 2} r={r} className="jl-ring-fg" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * p) / 100} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="jl-ring-text">{p}%</text>
  </svg>;
}
export function BarChart({ data, height = 120, tone = 'accent' }: { data: { label: string; value: number; sub?: string }[]; height?: number; tone?: Tone }) {
  const max = Math.max(1, ...data.map((d) => d.value)); const w = 100 / data.length;
  return <div className="jl-chart" style={{ height }}>
    <svg viewBox={`0 0 100 ${height / 2}`} preserveAspectRatio="none" className={`t-${tone}`} aria-hidden="true">
      {data.map((d, i) => { const h = (d.value / max) * (height / 2 - 6); return <rect key={i} x={i * w + w * 0.18} y={height / 2 - h} width={w * 0.64} height={Math.max(h, d.value ? 1 : 0)} rx="1" className="jl-chart-bar"><title>{`${d.label}: ${d.value}`}</title></rect>; })}
      <line x1="0" x2="100" y1={height / 2} y2={height / 2} className="jl-chart-axis" />
    </svg>
    <div className="jl-chart-labels">{data.map((d, i) => <span key={i} title={`${d.label}: ${d.value}`}>{d.sub ?? d.label}</span>)}</div>
  </div>;
}
export function Chip({ children, tone }: { children: React.ReactNode; tone?: Tone }) { return <span className={`jl-chip${tone ? ` t-${tone}` : ''}`}>{children}</span>; }
export function Empty({ children }: { children: React.ReactNode }) { return <div className="jl-empty">{children}</div>; }

// ---- Java syntax colouring for code shown on the page (the editor itself uses Monaco) ----
const KW = 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch synchronized this throw throws try var void volatile while true false record';
const RX = new RegExp('(//[^\\n]*|/\\*[\\s\\S]*?\\*/|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|\\b\\d+(?:\\.\\d+)?[LlFfDd]?\\b|\\b(?:' + KW.split(' ').join('|') + ')\\b|\\b[A-Z][A-Za-z0-9_]*\\b)', 'g');
export function highlightJava(code: string): React.ReactNode[] {
  const out: React.ReactNode[] = []; let last = 0, m: RegExpExecArray | null; let k = 0; RX.lastIndex = 0;
  while ((m = RX.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const t = m[0]; const cls = t.startsWith('//') || t.startsWith('/*') ? 'c' : t[0] === '"' || t[0] === "'" ? 's' : /^\d/.test(t) ? 'n' : /^[A-Z]/.test(t) && !KW.split(' ').includes(t) ? 't' : 'k';
    out.push(<span key={k++} className={`jl-tok-${cls}`}>{t}</span>); last = m.index + t.length;
    if (t.length === 0) RX.lastIndex++;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
export function CodeBlock({ code, lang = 'java', title }: { code: string; lang?: string; title?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(code); setDone(true); setTimeout(() => setDone(false), 1400); } catch { /* clipboard blocked */ } };
  return <div className="jl-codeblock">
    <div className="jl-codeblock-head"><span>{title || lang.toUpperCase()}</span><button type="button" className="jl-ghost" onClick={copy} aria-label="Copy code">{done ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}</button></div>
    <pre className="jl-code"><code>{lang === 'java' || lang === 'Java' ? highlightJava(code) : code}</code></pre>
  </div>;
}
export const humanize = (k: string) => k.replace(/_/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
export const asList = (v: any): string[] => (Array.isArray(v) ? v.map(String) : v == null || v === '' ? [] : [String(v)]);

export function ContentLines({ v, hinglish }: { v: string[] | string; hinglish?: boolean }) {
  const a = asList(v);
  return a.length <= 1 ? <p className={`jl-p${hinglish ? ' hinglish' : ''}`}>{a[0]}</p> : <ul className="jl-list">{a.map((x, i) => <li key={i} className={hinglish ? 'hinglish' : ''}>{x}</li>)}</ul>;
}

// A problem in one Java DSA Lab screen must never take the rest of the website down.
export class LabBoundary extends React.Component<{ children: React.ReactNode; onReset?: () => void }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: any) { return { err: String(e?.message || e) }; }
  render() {
    if (!this.state.err) return this.props.children;
    return <div className="jl-empty" role="alert"><b>This screen could not be shown.</b><p className="jl-muted">{this.state.err}</p><button type="button" className="jl-btn" onClick={() => { this.setState({ err: null }); this.props.onReset?.(); }}>Try again</button></div>;
  }
}

// Esc closes the topmost panel wherever the keyboard focus is.
export function useEscape(onEscape: () => void) {
  const ref = useRef(onEscape); ref.current = onEscape;
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') ref.current(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);
}
