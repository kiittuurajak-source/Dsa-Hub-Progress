// Checks how public/py-worker.js feeds the custom input to Pyodide's stdin handler (Pyodide itself is stubbed here).  Run: node scripts/test-py-input.cjs
const fs = require('fs'), vm = require('vm');
let src = fs.readFileSync(__dirname + '/../public/py-worker.js', 'utf8').replace(/^import .*$/m, '');
let stdinFn = null; const posted = [];
const py = { setStdout() {}, setStderr() {}, setStdin(o) { stdinFn = o.stdin; }, globals: { get: () => () => ({ set() {}, destroy() {} }) }, runPythonAsync: async () => {}, runPython() {} };
const self = { postMessage: (m) => posted.push(m) };
vm.runInNewContext(src, { self, loadPyodide: async () => py, String, Number, Error, console });
const feed = async (input) => { posted.length = 0; stdinFn = null; await self.onmessage({ data: { type: 'run', id: 1, code: 'pass', input } }); const out = []; for (let i = 0; i < 12; i++) { const v = stdinFn(); out.push(v); if (v === undefined) break; } return { out, ok: posted.find((m) => m.type === 'result')?.ok }; };
let fails = 0; const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? 'PASS' : 'FAIL', m, ok ? '' : '\n   got ' + JSON.stringify(a)); if (!ok) fails++; };
(async () => {
  eq((await feed('5\nAda')).out, ['5', 'Ada', undefined], 'two lines, then EOF (input() would raise EOFError)');
  eq((await feed('x\n')).out, ['x', undefined], 'a trailing newline does not add an empty extra line');
  eq((await feed('')).out, [undefined], 'empty custom input: immediate EOF (same as before this feature)');
  eq((await feed(undefined)).out, [undefined], 'no custom input sent: immediate EOF');
  eq((await feed('a\r\n\r\nb')).out, ['a', '', 'b', undefined], 'Windows line endings and an empty middle line are kept');
  eq((await feed('1 2 3')).out, ['1 2 3', undefined], 'space separated values arrive as one line');
  eq((await feed('1')).ok, true, 'the run result is still reported');
  process.exit(fails ? 1 : 0);
})();
