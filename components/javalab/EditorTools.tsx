'use client';
// Select all / Copy / Cut / Paste for a Monaco editor — the same helper row the DSA / Placement editor has,
// so phones (where long-press selection inside Monaco is awkward) get the same tools in the Java Lab editors.
import React, { useRef, useState } from 'react';
import { Copy } from 'lucide-react';

export function EditorTools({ editorRef }: { editorRef: React.MutableRefObject<any> }) {
  const [msg, setMsg] = useState(''); const timer = useRef<any>(null);
  const say = (m: string) => { setMsg(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(''), 2600); };
  const ed = () => editorRef.current as any;
  const selectedText = () => { const e = ed(); const model = e?.getModel?.(); const sel = e?.getSelection?.(); return model && sel && !sel.isEmpty() ? model.getValueInRange(sel) : ''; };
  const selAll = () => { const e = ed(); const model = e?.getModel?.(); if (!e || !model) return; e.focus(); e.setSelection(model.getFullModelRange()); say('Selected all code'); };
  const doCopy = async () => {
    const e = ed(); const model = e?.getModel?.(); if (!e || !model) return;
    const sel = selectedText(); const text = sel || model.getValue();
    try { await navigator.clipboard.writeText(text); say(sel ? 'Copied selection' : 'Copied all code'); }
    catch { e.focus(); if (!sel) e.setSelection(model.getFullModelRange()); let ok = false; try { ok = document.execCommand('copy'); } catch { /* blocked */ } say(ok ? 'Copied' : 'Clipboard blocked — long-press the selection and choose Copy'); }
  };
  const doCut = async () => {
    const e = ed(); if (!e) return; const sel = selectedText(); if (!sel) { say('Select some code first, then tap Cut'); return; }
    try { await navigator.clipboard.writeText(sel); e.executeEdits('toolbar', [{ range: e.getSelection(), text: '', forceMoveMarkers: true }]); e.pushUndoStop(); e.focus(); say('Cut'); }
    catch { say('Clipboard blocked — nothing was cut'); }
  };
  const doPaste = async () => {
    const e = ed(); if (!e) return;
    try { const text = await navigator.clipboard.readText(); if (!text) { say('Clipboard is empty'); return; } e.executeEdits('toolbar', [{ range: e.getSelection(), text, forceMoveMarkers: true }]); e.pushUndoStop(); e.focus(); say('Pasted'); }
    catch { e.focus(); say('Browser blocked clipboard access — long-press in the editor and choose Paste'); }
  };
  return <div className="jl-tools" role="toolbar" aria-label="Editor tools">
    <button type="button" className="thought-btn" onClick={selAll}>Select all</button>
    <button type="button" className="thought-btn" onClick={doCopy}><Copy size={13} /> Copy</button>
    <button type="button" className="thought-btn" onClick={doCut}>Cut</button>
    <button type="button" className="thought-btn" onClick={doPaste}>Paste</button>
    {msg && <span className="jl-tools-msg" role="status">{msg}</span>}
  </div>;
}
