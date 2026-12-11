// Tests the Java route with custom input: (a) real local JDK (ALLOW_LOCAL_EXEC) and (b) the OnlineCompiler request.  Run: node scripts/test-java-input.cjs
const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript'), fs = require('fs'), vm = require('vm');
const js = ts.transpileModule(fs.readFileSync(__dirname + '/../app/api/run/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
function load(env, fetchMock) {
  const m = { exports: {} };
  const stubs = { 'next/server': { NextRequest: class {}, NextResponse: { json: (b, i) => ({ body: b, status: i && i.status }) } }, '@supabase/ssr': { createServerClient: () => ({}) }, 'node:child_process': require('child_process'), 'node:fs/promises': require('fs/promises'), 'node:os': require('os'), 'node:path': require('path') };
  vm.runInNewContext(js, { module: m, exports: m.exports, require: (r) => stubs[r], process: { env: { PATH: process.env.PATH, RUNNER_REQUIRE_AUTH: 'false', ...env }, platform: process.platform, kill: process.kill.bind(process) }, fetch: fetchMock, AbortController, setTimeout, clearTimeout, Date, Map, Number, String, JSON, Promise, Buffer, console, Object, Array, RegExp, Error, Math, Set }, {});
  return m.exports;
}
let n = 0, fails = 0; const eq = (a, b, msg) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? 'PASS' : 'FAIL', msg, ok ? '' : '\n   got ' + JSON.stringify(a) + '\n   exp ' + JSON.stringify(b)); if (!ok) fails++; };
const post = async (mod, code, input) => { await new Promise((r) => setTimeout(r, 450)); return mod.POST({ json: async () => ({ language: 'java', code, ...(input === undefined ? {} : { input }) }), cookies: { getAll: () => [] } }); };
(async () => {
  const local = load({ ALLOW_LOCAL_EXEC: 'true' }, async () => { throw new Error('no network expected'); });
  const SUM = 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int a = sc.nextInt(), b = sc.nextInt();\n    System.out.println(a + b);\n  }\n}';
  let r = await post(local, SUM, '3 4\n'); eq([r.body.ok, r.body.logs], [true, ['7']], 'local JDK: Scanner.nextInt() reads the custom input');
  const LINES = 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = Integer.parseInt(sc.nextLine().trim());\n    String name = sc.nextLine();\n    System.out.println("n=" + n + " name=" + name);\n    while (sc.hasNextLine()) { String l = sc.nextLine(); if (!l.isEmpty()) System.out.println("extra:" + l); }\n  }\n}';
  r = await post(local, LINES, '5\nAda Lovelace\nfoo\nbar'); eq([r.body.ok, r.body.logs], [true, ['n=5 name=Ada Lovelace', 'extra:foo', 'extra:bar']], 'local JDK: nextLine / hasNextLine, multi-line input');
  r = await post(local, SUM, ''); eq([r.body.ok, r.body.error, r.body.line], [false, 'java.util.NoSuchElementException', 5], 'local JDK: no input -> NoSuchElementException with the right line');
  r = await post(local, SUM); eq([r.body.ok, r.body.error], [false, 'java.util.NoSuchElementException'], 'local JDK: request without an input field still works (empty input)');
  r = await post(local, 'public class Main { public static void main(String[] a){ System.out.println("plain"); } }', ''); eq([r.body.ok, r.body.logs], [true, ['plain']], 'local JDK: a program that reads nothing is unchanged');
  r = await post(local, 'public class Main { public static void main(String[] a){ int x = 5 } }', '1'); eq([r.body.ok, /^Compilation error/.test(r.body.error), r.body.line], [false, true, 1], 'local JDK: compile errors unchanged');
  r = await post(local, 'public class Main { public static void main(String[] a){ while(true){} } }', '1'); eq(r.body.error, 'Execution timed out (possible infinite loop).', 'local JDK: timeout unchanged');
  r = await post(local, SUM, 'x'.repeat(20001)); eq([r.status, /too long/.test(r.body.error)], [413, true], 'input over 20000 characters is refused');
  const calls = [];
  const remote = load({ EXEC_API_KEY: 'k' }, async (url, opt) => { calls.push(JSON.parse(opt.body)); return { status: 200, ok: true, text: async () => JSON.stringify({ output: '7\n', error: '', status: 'success', exit_code: 0 }) }; });
  r = await post(remote, SUM, '3 4\n'); eq([r.body.ok, r.body.logs, calls[0].input, calls[0].compiler], [true, ['7'], '3 4\n', 'openjdk-25'], 'OnlineCompiler request carries the custom input');
  r = await post(remote, SUM); eq(calls[1].input, '', 'OnlineCompiler request without input sends an empty string');
  process.exit(fails ? 1 : 0);
})();
