// Copies the Pyodide runtime (Python compiled to WebAssembly) into public/pyodide so the Python editor
// runs from this app (not a CDN) and the service worker can cache it for offline use.
// Runs automatically on npm install / dev / build. Safe to run repeatedly.
import fs from 'node:fs';
import path from 'node:path';

try {
  const root = process.cwd();
  const pkgDir = path.join(root, 'node_modules', 'pyodide');
  const outDir = path.join(root, 'public', 'pyodide');
  const stamp = path.join(outDir, '.version');
  if (!fs.existsSync(pkgDir)) {
    console.warn('[pyodide] node_modules/pyodide not found - Python code execution will not work until you run npm install.');
    process.exit(0);
  }
  const ver = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')).version;
  const files = ['pyodide.mjs', 'pyodide.js', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
  const have = files.every((f) => fs.existsSync(path.join(outDir, f)));
  if (have && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === ver) process.exit(0);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of files) {
    const from = path.join(pkgDir, f);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(outDir, f));
    else console.warn('[pyodide] missing file in package: ' + f);
  }
  fs.writeFileSync(stamp, ver);
  console.log('[pyodide] copied runtime (' + ver + ') to public/pyodide');
} catch (e) {
  console.warn('[pyodide] copy skipped:', e && e.message);
}
