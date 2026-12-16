'use client';
// Rough Practice Editor — a free Java scratch pad inside the Java DSA Lab.
// Write any Java, Run it (same runner + Monaco as the question editor), and Save it under a name of your own.
// Saved snippets are listed on the left; open one to edit it, rename it, save it again, copy it or delete it.
// Storage: the existing `java_lab_content` table (type 'snippet', bank 'rough') — synced to Supabase, offline-safe, PC ↔ phone.
// An unsaved scratch is also kept on this device, so a refresh never loses what you were typing.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, FilePlus2, PanelLeftClose, PanelLeftOpen, Play, Save, Search, Trash2 } from 'lucide-react';
import { useFlag } from '@/lib/useFlag';
import { newContentId } from '@/lib/javalab/content';
import type { ContentRow } from '@/lib/javalab/sync';
import type { JavaLabStore } from './useJavaLabStore';
import { JAVA_EDITOR_OPTIONS, registerJavaCompletions } from './javaCompletions';
import type { MonacoKit, RunOut } from './JavaEditor';
import { AskDialog, Empty } from './ui';
import { EditorTools } from './EditorTools';

// Every new / empty editor opens with this Java boilerplate, always.
const STARTER = `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        \n    }\n}\n`;
const orStarter = (c: string | undefined | null) => (c && c.trim() ? c : STARTER);   // a blank code is never shown — the boilerplate takes its place
type Snip = { id: string; title: string; code: string; stdin: string; updated_at: string };
const toSnip = (r: ContentRow): Snip => ({ id: r.id, title: r.title, code: orStarter(String(r.body?.code ?? '')), stdin: String(r.body?.stdin ?? ''), updated_at: r.updated_at });
const draftKey = (uid?: string) => `dph_rough_draft_${uid || 'anon'}`;
const when = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

export function RoughEditor({ store, kit, runJava, userId }: { store: JavaLabStore; kit: MonacoKit; runJava: (code: string, input: string) => Promise<RunOut>; userId?: string }) {
  const snippets = useMemo(() => (Object.values(store.state.content) as ContentRow[]).filter((r) => r.type === 'snippet' && r.bank === 'rough' && !r.deleted).map(toSnip).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)), [store.state.content]);

  // what is open: curId = a saved snippet (null = a new, not yet saved scratch)
  const initial = useMemo(() => { try { const d = JSON.parse(localStorage.getItem(draftKey(userId)) || 'null'); if (d && typeof d.code === 'string' && d.code.trim()) return d as { title: string; code: string; stdin: string }; } catch { /* no draft */ } return null; }, [userId]);
  const [curId, setCurId] = useState<string | null>(null);
  const [title, setTitle] = useState(initial?.title || '');
  const [code, setCode] = useState(initial?.code || STARTER);
  const [stdin, setStdin] = useState(initial?.stdin || '');
  const [base, setBase] = useState({ title: '', code: STARTER, stdin: '' });   // the last saved (or fresh) version, to know what changed
  const [nonce, setNonce] = useState(0);                                      // remounts Monaco when another snippet is opened
  const [out, setOut] = useState<RunOut | null>(null);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [hideList, setHideList] = useFlag('dph_rough_list_hidden', () => typeof window !== 'undefined' && window.innerWidth < 1200);   // small screens: list starts hidden
  const [ask, setAsk] = useState<{ title: string; text?: string; yes: string; danger?: boolean; run: () => void } | null>(null);
  const titleEl = useRef<HTMLInputElement | null>(null); const ed = useRef<any>(null); const mon = useRef<any>(null);
  const live = useRef({ title, code, stdin, curId }); live.current = { title, code, stdin, curId };

  const dirty = title !== base.title || code !== base.code || stdin !== base.stdin;
  // keep an unsaved NEW scratch on this device
  useEffect(() => {
    if (curId) return;
    const t = setTimeout(() => { try { if (dirty) localStorage.setItem(draftKey(userId), JSON.stringify({ title, code, stdin })); else localStorage.removeItem(draftKey(userId)); } catch { /* storage full / blocked */ } }, 500);
    return () => clearTimeout(t);
  }, [curId, dirty, title, code, stdin, userId]);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg((x) => (x === m ? '' : x)), 2200); };
  const setMarkers = (res: RunOut | null) => {
    const m = mon.current, e = ed.current; if (!m || !e) return; const model = e.getModel(); if (!model) return;
    m.editor.setModelMarkers(model, 'rough', res && !res.ok && res.error && res.line ? [{ startLineNumber: res.line, endLineNumber: res.line, startColumn: 1, endColumn: 400, message: res.error, severity: m.MarkerSeverity.Error }] : []);
  };
  const load = (s: Snip | null) => {
    setCurId(s ? s.id : null); setTitle(s ? s.title : ''); setCode(s ? orStarter(s.code) : STARTER); setStdin(s ? s.stdin : '');
    setBase(s ? { title: s.title, code: orStarter(s.code), stdin: s.stdin } : { title: '', code: STARTER, stdin: '' });
    setOut(null); setMsg(''); setNonce((n) => n + 1);
    if (!s) { try { localStorage.removeItem(draftKey(userId)); } catch { /* ignore */ } }
  };
  const guard = (go: () => void) => { if (!dirty) { go(); return; } setAsk({ title: 'Discard unsaved changes?', text: 'What you changed in the editor has not been saved yet.', yes: 'Yes, discard', danger: true, run: go }); };

  const save = (asNew = false) => {
    const L = live.current; const name = L.title.trim();
    if (!name) { flash('Give it a name first'); titleEl.current?.focus(); return; }
    const id = !asNew && L.curId ? L.curId : `rough-${newContentId()}`;
    store.saveContent({ id, type: 'snippet', bank: 'rough', phase_id: '', group_id: '', title: name.slice(0, 120), body: { code: L.code, stdin: L.stdin } });
    setCurId(id); setTitle(name); setBase({ title: name, code: L.code, stdin: L.stdin });
    try { localStorage.removeItem(draftKey(userId)); } catch { /* ignore */ }
    flash(asNew ? 'Saved as a new snippet ✓' : 'Saved ✓');
  };
  const saveRef = useRef(save); saveRef.current = save;
  const run = async () => {
    if (running) return; setMsg(''); setRunning(true); setOut(null); setMarkers(null);
    let res: RunOut;
    try { res = await runJava(live.current.code, live.current.stdin); } catch (e: any) { res = { ok: false, logs: [], error: String(e?.message || e), infra: true }; }
    setOut(res); setRunning(false); setMarkers(res);
  };
  const runRef = useRef(run); runRef.current = run;
  const del = () => { const id = curId; if (!id) return; setAsk({ title: 'Delete this snippet?', text: `“${base.title}” will be removed from your Rough Practice.`, yes: 'Yes, delete', danger: true, run: () => { store.removeContent(id); load(null); store.say('Deleted'); } }); };

  const list = snippets.filter((s) => !q.trim() || s.title.toLowerCase().includes(q.trim().toLowerCase()));
  const Editor = kit.Editor;
  return <div className={`jl-rough${hideList ? ' collapsed' : ''}`}>
    {hideList
      ? <aside className="jl-rough-list mini" aria-label="Saved snippets (hidden)">
          <button type="button" className="jl-rough-iconbtn" onClick={() => setHideList(false)} title="Show saved snippets" aria-label="Show saved snippets"><PanelLeftOpen size={17} /></button>
          <button type="button" className="jl-rough-iconbtn primary" onClick={() => guard(() => load(null))} title="New snippet" aria-label="New snippet"><FilePlus2 size={17} /></button>
          <span className="jl-rough-total" title="Saved snippets">{snippets.length}</span>
        </aside>
      : <aside className="jl-rough-list" aria-label="Saved snippets">
          <div className="jl-rough-head"><b>Snippets</b><button type="button" className="jl-rough-iconbtn" onClick={() => setHideList(true)} title="Hide the list — bigger editor" aria-label="Hide saved snippets"><PanelLeftClose size={17} /></button></div>
          <button type="button" className="jl-btn primary" onClick={() => guard(() => load(null))}><FilePlus2 size={15} /> New snippet</button>
          <label className="jl-rough-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search saved snippets" aria-label="Search saved snippets" /></label>
          <div className="jl-rough-count">{snippets.length} saved snippet{snippets.length === 1 ? '' : 's'}</div>
          {snippets.length === 0 ? <Empty>Nothing saved yet — write some Java, give it a name and press Save.</Empty>
            : list.length === 0 ? <Empty>No snippet matches “{q}”.</Empty>
            : <ul>{list.map((s) => <li key={s.id}><button type="button" className={s.id === curId ? 'on' : ''} onClick={() => s.id !== curId && guard(() => load(s))}><strong>{s.title}</strong><span>{when(s.updated_at)} · {s.code.split('\n').length} lines</span></button></li>)}</ul>}
        </aside>}
    <section className="jl-rough-main">
      <div className="jl-rough-bar">
        <input ref={titleEl} className="jl-rough-name" value={title} maxLength={120} placeholder="Snippet name (e.g. Reverse a string)" aria-label="Snippet name" onChange={(e) => setTitle(e.target.value)} />
        <div className="jl-editor-actions">
          <button type="button" className="jl-btn" onClick={run} disabled={running}><Play size={15} /> {running ? 'Running…' : 'Run'}</button>
          <button type="button" className="jl-btn primary" onClick={() => save(false)}><Save size={15} /> {curId ? 'Save changes' : 'Save'}</button>
          {curId && <button type="button" className="jl-btn" onClick={() => save(true)} title="Keep the original and save this as a new snippet"><Copy size={15} /> Save as new</button>}
          {curId && <button type="button" className="jl-btn danger" onClick={del}><Trash2 size={15} /> Delete</button>}
        </div>
      </div>
      <EditorTools editorRef={ed} />
      <div className="jl-rough-monaco">
        <Editor key={`${curId || 'new'}-${nonce}`} height="100%" language="java" theme={kit.themeName} path={`javalab-rough-${curId || 'new'}-${nonce}.java`} value={code} beforeMount={kit.beforeMount} options={JAVA_EDITOR_OPTIONS}
          onChange={(v: string | undefined) => { setCode(v ?? ''); if (out) setMarkers(null); }}
          onMount={(editor: any, monaco: any) => {
            ed.current = editor; mon.current = monaco; registerJavaCompletions(monaco);
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveRef.current(false));
          }} />
      </div>
      <div className="jl-status-line"><span>{dirty ? 'Unsaved changes' : <><Check size={12} /> {curId ? 'Saved' : 'Fresh scratch'}</>}</span>{msg && <b role="status">{msg}</b>}<span className="jl-muted">Ctrl+Enter runs · Ctrl+S saves</span></div>
      <div className="jl-panels">
        <div className="jl-panel"><div className="jl-panel-label">CUSTOM INPUT (STDIN) · Scanner(System.in)</div>
          <textarea className="jl-textarea mono" value={stdin} spellCheck={false} maxLength={20000} aria-label="Custom input" placeholder={'Type the input here, e.g.\n5\n10 20'} onChange={(e) => setStdin(e.target.value)} /></div>
        <div className="jl-panel"><div className="jl-panel-label">OUTPUT</div>
          <pre className="jl-output" aria-live="polite">{running ? 'Running…' : out ? (out.logs.length ? out.logs.join('\n') : out.ok ? '(no output)' : '') : 'Run your code to see the output here.'}</pre></div>
        <div className={`jl-panel err${out && !out.ok ? ' has' : ''}`}><div className="jl-panel-label">ERRORS</div>
          <pre className="jl-output" aria-live="polite">{out && !out.ok ? `${out.line ? `Line ${out.line}: ` : ''}${out.error || 'The program failed.'}` : 'No errors.'}</pre></div>
      </div>
    </section>
    {ask && <AskDialog title={ask.title} text={ask.text} yes={ask.yes} danger={ask.danger} onYes={() => { const a = ask; setAsk(null); a.run(); }} onNo={() => setAsk(null)} />}
  </div>;
}
export default RoughEditor;
