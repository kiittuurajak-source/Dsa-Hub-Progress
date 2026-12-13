// Tiny loader for the tests: runs a TypeScript file (and its relative .ts / .json imports) without a build step.
const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript'), fs = require('fs'), vm = require('vm'), path = require('path');
const cache = {};
function load(file, extra = {}, globals = {}) {
  file = path.resolve(file); if (cache[file]) return cache[file].exports;
  const m = { exports: {} }; cache[file] = m;
  const src = fs.readFileSync(file, 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.React } }).outputText;
  const req = (r) => {
    if (r.startsWith('@/')) r = path.relative(path.dirname(file), path.resolve(__dirname, '..', r.slice(2)));
    if (!r.startsWith('.')) { if (extra[r]) return extra[r]; throw new Error('test loader: unsupported import ' + r + ' from ' + file); }
    const p = path.resolve(path.dirname(file), r);
    if (p.endsWith('.json')) return JSON.parse(fs.readFileSync(p, 'utf8'));
    return load(fs.existsSync(p + '.ts') ? p + '.ts' : p + '.tsx', extra, globals);
  };
  vm.runInNewContext(js, { module: m, exports: m.exports, require: req, console, Object, Array, String, Number, Math, JSON, Set, Map, RegExp, Date, Error, Promise, Symbol, parseInt, parseFloat, isNaN, setTimeout, clearTimeout, setInterval, clearInterval, ...globals }, { filename: file });
  return m.exports;
}
load.clear = () => { for (const k of Object.keys(cache)) delete cache[k]; };
module.exports = { load };
