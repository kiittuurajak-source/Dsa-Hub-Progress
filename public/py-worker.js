// DSA Progress Hub — Python runner (Pyodide = real CPython compiled to WebAssembly).
// Runs inside a Web Worker so an infinite loop can never freeze the page: the app terminates this worker
// after a timeout and simply starts a fresh one on the next run. Everything is served from /pyodide/ (no CDN).
import { loadPyodide } from '/pyodide/pyodide.mjs';

let py = null;
let ready = null;
const MAX_LINES = 2000;

async function init() {
  py = await loadPyodide({ indexURL: '/pyodide/' });
}

function lastLine(text) {
  const lines = String(text || '').trim().split('\n');
  return lines[lines.length - 1] || 'Error';
}

self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'init') {
    try { await (ready || (ready = init())); self.postMessage({ type: 'ready' }); }
    catch (err) { ready = null; self.postMessage({ type: 'init-error', error: String((err && err.message) || err) }); }
    return;
  }
  if (m.type !== 'run') return;
  const logs = [];
  const push = (s) => { if (logs.length < MAX_LINES) logs.push(s); };
  try {
    await (ready || (ready = init()));
    py.setStdout({ batched: (s) => push(s) });
    py.setStderr({ batched: (s) => push('ERR: ' + s) });
    // Custom input: one line per input() call (also sys.stdin.readline / read). When it is used up, input() raises EOFError.
    const inText = String(m.input || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
    const inLines = m.input ? inText.split('\n') : [];
    let inPos = 0;
    py.setStdin({ stdin: () => (inPos < inLines.length ? inLines[inPos++] : undefined) });
    const ns = py.globals.get('dict')();               // fresh namespace for every run
    ns.set('__name__', '__main__');
    try {
      await py.runPythonAsync(String(m.code || ''), { globals: ns });
      py.runPython('import sys\nsys.stdout.flush()\nsys.stderr.flush()');
      self.postMessage({ type: 'result', id: m.id, ok: true, logs });
    } finally { try { ns.destroy(); } catch (_) {} }
  } catch (err) {
    try { py.runPython('import sys\nsys.stdout.flush()\nsys.stderr.flush()'); } catch (_) {}
    const tb = String((err && err.message) || err);
    // Line number inside the user's code: the last 'File "<exec>", line N' frame of the traceback.
    const frames = [...tb.matchAll(/File "<exec>", line (\d+)/g)];
    const line = frames.length ? parseInt(frames[frames.length - 1][1], 10) : null;
    const start = tb.indexOf('File "<exec>"');
    const trace = (start >= 0 ? tb.slice(start) : tb).trim().split('\n');
    const msg = lastLine(tb);
    trace.pop();                                       // the last line is shown as the error headline
    if (trace.length) { push('Traceback:'); trace.forEach((t) => push(t)); }
    self.postMessage({ type: 'result', id: m.id, ok: false, logs, error: msg, line });
  }
};
