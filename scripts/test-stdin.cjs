// Tests the JavaScript stdin runner (lib/jsRunner.ts) exactly as the Web Worker runs it. Run: node scripts/test-stdin.cjs
const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript'), fs = require('fs'), vm = require('vm');
const mod = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(__dirname + '/../lib/jsRunner.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { module: mod, exports: mod.exports });
const { buildWorkerSource, WORKER_PREAMBLE_LINES } = mod.exports;
function runJs(code, input = '') {
  return new Promise((resolve) => {
    const self = { postMessage: resolve };
    const src = buildWorkerSource(code, input);
    const ctx = vm.createContext({ self, setTimeout, clearTimeout, Promise, JSON, Date, Math, Symbol, Error, String, Number, BigInt, Array, Object, RegExp, Map, Set });
    ctx.globalThis = ctx;
    try { vm.runInContext('(function(self){with(self){' + src.replace(/^/, '') + '}}).call(this,self)', ctx); } catch (e) { resolve({ ok: false, logs: [], error: 'HARNESS: ' + e.message }); }
    setTimeout(() => resolve({ ok: false, logs: [], error: 'TIMEOUT' }), 2000);
  });
}
let fails = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? 'PASS' : 'FAIL', m, ok ? '' : '\n   got ' + JSON.stringify(a) + '\n   exp ' + JSON.stringify(b)); if (!ok) fails++; };
(async () => {
  const pre = buildWorkerSource('X', '').split('\n'); eq(pre.findIndex((l) => l === 'X'), WORKER_PREAMBLE_LINES, 'user code starts on line 5 (error line numbers unchanged)');
  let r = await runJs(`console.log("hi");console.log({a:1})`); eq([r.ok, r.logs], [true, ['hi', '{"a":1}']], 'no input: console.log works as before');
  r = await runJs(`const t=require('fs').readFileSync(0,'utf8').trim().split('\\n');console.log(Number(t[0])+Number(t[1]))`, '3\n4\n'); eq(r.logs, ['7'], 'fs.readFileSync(0)');
  r = await runJs(`const d=require('fs').readFileSync('/dev/stdin').toString();console.log(d.split(' ').map(Number).reduce((a,b)=>a+b))`, '1 2 3'); eq(r.logs, ['6'], 'fs.readFileSync("/dev/stdin")');
  r = await runJs(`const rl=require('readline').createInterface({input:process.stdin});const L=[];rl.on('line',l=>L.push(l));rl.on('close',()=>{console.log(L.length+':'+L.join('|'))})`, 'a\nb\nc'); eq(r.logs, ['3:a|b|c'], 'readline on(line) + on(close)');
  r = await runJs(`const rl=require('readline').createInterface({input:process.stdin,output:process.stdout});rl.question('Name? ',n=>{rl.question('Age? ',a=>{console.log('Hi '+n+' '+a);rl.close()})})`, 'Ana\n21'); eq(r.logs, ['Name? Age? Hi Ana 21'], 'rl.question chain (prompt printed like Node)');
  r = await runJs(`(async()=>{const rl=require('readline').createInterface({input:process.stdin});let s=0;for await(const line of rl){s+=Number(line)}console.log('sum='+s)})()`, '5\n6\n7'); eq(r.logs, ['sum=18'], 'for await (const line of rl)');
  r = await runJs(`const rl=require('node:readline/promises').createInterface({input:process.stdin});(async()=>{const a=await rl.question('');const b=await rl.question('');console.log(Number(a)*Number(b));rl.close()})()`, '6\n7'); eq(r.logs, ['42'], 'readline/promises await rl.question');
  r = await runJs(`let d='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>console.log(d.trim().split(/\\s+/).length))`, 'a b c d'); eq(r.logs, ['4'], 'process.stdin data/end');
  r = await runJs(`(async()=>{let d='';for await(const c of process.stdin)d+=c;console.log(d.length)})()`, 'hello'); eq(r.logs, ['5'], 'for await (const chunk of process.stdin)');
  r = await runJs(`const a=prompt();const b=prompt();console.log(a+b);console.log(prompt())`, 'x\ny'); eq(r.logs, ['xy', 'null'], 'prompt() lines, null when used up');
  r = await runJs(`process.stdout.write('a');process.stdout.write('b\\nc');console.log('d')`, ''); eq(r.logs, ['ab', 'cd'], 'process.stdout.write joins with the next console.log');
  r = await runJs(`const rl=require('readline').createInterface({input:process.stdin});rl.on('line',l=>{if(l==='bad')throw new Error('boom')})`, 'ok\nbad'); eq([r.ok, r.error], [false, 'boom'], 'an error inside an input handler is reported');
  r = await runJs(`const x=1;\nconst y=2;\nnull.f()`, ''); eq([r.ok, /f/.test(r.error)], [false, true], 'a normal runtime error is still reported');
  r = await runJs(`const rl=require('readline').createInterface({input:process.stdin});rl.on('line',l=>console.log('got '+l));rl.on('close',()=>console.log('closed'))`, ''); eq(r.logs, ['closed'], 'empty input: no lines, close fires');
  r = await runJs(`console.log(require('fs').readFileSync(0,'utf8').split('\\n').length)`, 'l1\r\nl2\r\nl3'); eq(r.logs, ['3'], 'input text is passed as typed');
  r = await runJs(`require('nope')`, ''); eq([r.ok, /Cannot find module/.test(r.error)], [false, true], 'unknown module -> clear error');
  process.exit(fails ? 1 : 0);
})();
