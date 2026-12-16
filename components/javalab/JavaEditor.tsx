'use client';
// Java editor (Monaco, VS Code style) used by every coding question in the Java DSA Lab.
// It reuses the site's Java runner (`runJava` → /api/run → OnlineCompiler / sandbox) and Monaco setup (themes, offline copy).
// Code and custom input are autosaved per question in Supabase (java_lab_items) and restored when the question is opened again.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, PanelLeftClose, PanelLeftOpen, Play, RotateCcw, Save, Send, X } from 'lucide-react';
import { useFlag } from '@/lib/useFlag';
import type { LabQuestion } from '@/lib/javalab/data';
import type { JavaLabStore } from './useJavaLabStore';
import { JAVA_EDITOR_OPTIONS, registerJavaCompletions } from './javaCompletions';
import { QuestionBody } from './QuestionBody';
import { RevisionPanel } from '@/components/RevisionTracker';
import { ModeMenu } from './ui';
import { EditorTools } from './EditorTools';

export type MonacoKit = { Editor: any; themeName: string; beforeMount: (monaco: any) => void };
export type RunOut = { ok: boolean; logs: string[]; error?: string; line?: number | null; infra?: boolean };

export function starterFor(q: LabQuestion): string {
  if (q.kind === 'oops' && q.raw.code_example?.code) {
    const c: string = q.raw.code_example.code;
    return /static\s+void\s+main/.test(c) ? c : `${c}\n\npublic class Main {\n    public static void main(String[] args) {\n        // try the example above here\n    }\n}\n`;
  }
  return `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // ${q.title.replace(/\s+/g, ' ').slice(0, 90)}\n        // Write your solution here\n    }\n}\n`;
}

export function JavaEditor({ q, store, kit, runJava, onClose }: { q: LabQuestion; store: JavaLabStore; kit: MonacoKit; runJava: (code: string, input: string) => Promise<RunOut>; onClose: () => void }) {
  const key = q.qkey; const item = store.state.items[key]; const starter = useMemo(() => starterFor(q), [q]);
  const [code, setCodeState] = useState(item?.code || starter);
  const [stdin, setStdinState] = useState(item?.stdin || '');
  const [out, setOut] = useState<RunOut | null>(null);
  const [running, setRunning] = useState(false);
  const [saved, setSaved] = useState<'saved' | 'dirty'>('saved');
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'problem' | 'code'>('code');
  const [wide, setWide] = useFlag('dph_editor_focus', false);   // hide the problem panel → editor gets the full width (laptop / small screens)
  const [solveMenu, setSolveMenu] = useState<DOMRect | null>(null); const submitBtn = useRef<HTMLButtonElement | null>(null);
  const edited = useRef(false); const codeRef = useRef(code); const stdinRef = useRef(stdin); const dirty = useRef(false);
  const timer = useRef<any>(null); const ed = useRef<any>(null); const mon = useRef<any>(null);
  codeRef.current = code; stdinRef.current = stdin;
  const storeRef = useRef(store); storeRef.current = store;   // a stable handle, so the autosave timer is not reset by every re-render

  // restore: if the saved code arrives after the editor opened (first load on a new device) and nothing was typed yet, show it
  useEffect(() => { if (!edited.current && item?.code && codeRef.current === starter) { setCodeState(item.code); } if (!edited.current && item?.stdin && !stdinRef.current) setStdinState(item.stdin); }, [item?.code, item?.stdin, starter]);

  const persist = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!dirty.current) return; dirty.current = false;
    const st = storeRef.current; const c = codeRef.current; const has = st.state.items[key];
    if (c.trim() !== '' && (c !== starter || has?.code)) st.setCode(key, c);
    if (stdinRef.current !== (has?.stdin || '')) st.setStdin(key, stdinRef.current);
    setSaved('saved');
  }, [key, starter]);
  const queueSave = () => { dirty.current = true; setSaved('dirty'); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(persist, 900); };
  useEffect(() => () => { persist(); }, [persist]);   // leaving the editor never loses what was typed
  useEffect(() => { store.markOpened(key); }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps   (opening or running never schedules a revision — marking the question solved does)

  const setMarkers = (res: RunOut | null) => {
    const m = mon.current, e = ed.current; if (!m || !e) return; const model = e.getModel(); if (!model) return;
    m.editor.setModelMarkers(model, 'javalab', res && !res.ok && res.error && res.line ? [{ startLineNumber: res.line, endLineNumber: res.line, startColumn: 1, endColumn: 400, message: res.error, severity: m.MarkerSeverity.Error }] : []);
  };
  const run = async (submit: boolean) => {
    if (running) return; persist(); setMsg(''); setRunning(true); setOut(null); setMarkers(null);
    if (submit && codeRef.current.trim() === starter.trim()) { setRunning(false); setMsg('Write your solution before submitting.'); return; }
    let res: RunOut;
    try { res = await runJava(codeRef.current, stdinRef.current); } catch (e: any) { res = { ok: false, logs: [], error: String(e?.message || e), infra: true }; }
    setOut(res); setRunning(false); setMarkers(res);
    if (submit) {
      if (res.ok) { setMsg('Clean run ✓ — choose how you solved it to mark it done.'); setSolveMenu(submitBtn.current ? submitBtn.current.getBoundingClientRect() : new DOMRect(window.innerWidth - 300, 60, 120, 36)); }
      else setMsg(res.infra ? 'Could not submit: the code runner is unavailable right now.' : 'Not submitted — fix the error first.');
    }
  };
  const runRef = useRef(run); runRef.current = run;
  const save = () => { dirty.current = true; persist(); setMsg('Saved ✓'); setTimeout(() => setMsg((m) => (m === 'Saved ✓' ? '' : m)), 1500); };
  const saveRef = useRef(save); saveRef.current = save;
  const doReset = () => { edited.current = true; setCodeState(starter); codeRef.current = starter; dirty.current = true; persist(); store.setCode(key, starter); setOut(null); setMarkers(null); setConfirmReset(false); setMsg('Code reset to the starter template'); };

  const Editor = kit.Editor;
  return <div className="jl-overlay" role="dialog" aria-modal="true" aria-label={`Java editor — ${q.title}`}>
    <div className="jl-editor">
      <header className="jl-editor-head">
        <div className="jl-editor-title"><span className="jl-eyebrow">{q.module} · {q.groupTitle}</span><h2>{q.title}</h2></div>
        <div className="jl-editor-actions">
          <button type="button" className="jl-btn jl-desk-only" onClick={() => setWide()} aria-pressed={wide} title={wide ? 'Show the problem again' : 'Hide the problem — editor full width'}>{wide ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />} {wide ? 'Show problem' : 'Full editor'}</button>
          <button type="button" className="jl-btn" onClick={() => run(false)} disabled={running}><Play size={15} /> {running ? 'Running…' : 'Run'}</button>
          <button type="button" className="jl-btn" onClick={save}><Save size={15} /> Save</button>
          {confirmReset
            ? <span className="jl-confirm">Reset to starter? <button type="button" className="jl-btn danger" onClick={doReset}>Yes, reset</button><button type="button" className="jl-btn" onClick={() => setConfirmReset(false)}>Keep</button></span>
            : <button type="button" className="jl-btn" onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Reset</button>}
          <button type="button" ref={submitBtn} className="jl-btn primary" onClick={() => run(true)} disabled={running}><Send size={15} /> Submit</button>
          <button type="button" className="jl-icon" onClick={() => { persist(); onClose(); }} aria-label="Close editor"><X size={18} /></button>
        </div>
      </header>
      <div className="jl-editor-tabs" role="tablist"><button type="button" role="tab" aria-selected={tab === 'problem'} className={tab === 'problem' ? 'on' : ''} onClick={() => setTab('problem')}>Problem</button><button type="button" role="tab" aria-selected={tab === 'code'} className={tab === 'code' ? 'on' : ''} onClick={() => setTab('code')}>Code</button></div>
      <div className={`jl-editor-body${wide ? ' wide' : ''}`}>
        <aside className={`jl-editor-problem${tab === 'problem' ? ' show' : ''}`}>
          <QuestionBody q={q} onUseInput={(t) => { setStdinState(t); stdinRef.current = t; edited.current = true; queueSave(); }} />
          <RevisionPanel qkey={key} idleText="Revisions (Day 5 · 10 · 15) start when you mark this question solved" />
        </aside>
        <section className={`jl-editor-main${tab === 'code' ? ' show' : ''}`}>
          <EditorTools editorRef={ed} />
          <div className="jl-monaco">
            <Editor height="100%" language="java" theme={kit.themeName} path={`javalab-${key}.java`} value={code} beforeMount={kit.beforeMount} options={JAVA_EDITOR_OPTIONS}
              onChange={(v: string | undefined) => { edited.current = true; setCodeState(v ?? ''); codeRef.current = v ?? ''; queueSave(); if (out) setMarkers(null); }}
              onMount={(editor: any, monaco: any) => {
                ed.current = editor; mon.current = monaco; registerJavaCompletions(monaco);
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current(false));
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveRef.current());
              }} />
          </div>
          <div className="jl-status-line"><span>{saved === 'saved' ? <><Check size={12} /> Saved</> : 'Saving…'}</span>{msg && <b role="status">{msg}</b>}<span className="jl-muted">Ctrl+Enter runs · Ctrl+S saves</span></div>
          <div className="jl-panels">
            <div className="jl-panel"><div className="jl-panel-label">CUSTOM INPUT (STDIN) · Scanner(System.in)</div>
              <textarea className="jl-textarea mono" value={stdin} spellCheck={false} maxLength={20000} aria-label="Custom input" placeholder={'Type the input here, e.g.\n5\n10 20'}
                onChange={(e) => { edited.current = true; setStdinState(e.target.value); stdinRef.current = e.target.value; queueSave(); }} /></div>
            <div className="jl-panel"><div className="jl-panel-label">OUTPUT</div>
              <pre className="jl-output" aria-live="polite">{running ? 'Running…' : out ? (out.logs.length ? out.logs.join('\n') : out.ok ? '(no output)' : '') : 'Run your code to see the output here.'}</pre></div>
            <div className={`jl-panel err${out && !out.ok ? ' has' : ''}`}><div className="jl-panel-label">ERRORS</div>
              <pre className="jl-output" aria-live="polite">{out && !out.ok ? `${out.line ? `Line ${out.line}: ` : ''}${out.error || 'The program failed.'}` : 'No errors.'}</pre></div>
          </div>
        </section>
      </div>
    </div>
    {solveMenu && <ModeMenu anchor={solveMenu} kind={q.kind === 'oops' ? 'learn' : 'coding'} current={item?.solve_mode} solved={item?.status === 'solved'} onPick={(m) => { store.markSolved(key, m); setSolveMenu(null); setMsg('Submitted — marked as solved ✓'); }} onClose={() => { setSolveMenu(null); setMsg('Not marked as solved yet.'); }} />}
  </div>;
}
