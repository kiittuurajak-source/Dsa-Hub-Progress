// Java code runner.  POST /api/run  { language:'java', code:string }
//
// A browser cannot run a JVM, so Java is executed on the server side. Two modes (the first one that applies wins):
//   1. EXEC_API_URL set  -> forwards to a Piston-compatible sandbox (self-hosted Piston, etc.).  RECOMMENDED for production.
//        EXEC_API_URL=https://your-piston-host/api/v2/execute      EXEC_API_KEY=optional token (sent as Authorization)
//   2. ALLOW_LOCAL_EXEC=true, or `next dev` -> runs the machine's own JDK (javac + java) in a temp folder.
//        NOT a sandbox: only use it on your own computer (or a throw-away container).
// Otherwise it answers 501 "not configured". Requests need a signed-in user unless RUNNER_REQUIRE_AUTH=false (testing).
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_CODE_CHARS = 60_000;
const COMPILE_TIMEOUT_MS = 20_000;
const RUN_TIMEOUT_MS = 6_000;
const MAX_OUT_CHARS = 40_000;
const MAX_CONCURRENT = Number(process.env.RUNNER_MAX_CONCURRENT || 3);

type Out = { ok: boolean; logs: string[]; error?: string; line?: number | null; infra?: boolean };
let active = 0;
const lastCall = new Map<string, number>();

function json(body: Out, status = 200) { return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } }); }
function infra(error: string, status: number) { return json({ ok: false, logs: [], error, infra: true }, status); }

async function currentUserId(req: NextRequest): Promise<string | null> {
  if (process.env.RUNNER_REQUIRE_AUTH === 'false') return 'anonymous-test';
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const supabase = createServerClient(url, key, { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } });
    const { data } = await supabase.auth.getUser();
    return data?.user?.id || null;
  } catch { return null; }
}

// Which class holds main()?  Used for the file name (Main.java by default).
function detectClass(code: string): string {
  const pub = code.match(/public\s+(?:final\s+|abstract\s+)*class\s+([A-Za-z_$][\w$]*)/);
  if (pub) return pub[1];
  const withMain = code.match(/class\s+([A-Za-z_$][\w$]*)[^{]*\{[\s\S]*?static\s+void\s+main\s*\(/);
  return withMain ? withMain[1] : 'Main';
}

function lines(text: string): string[] {
  const t = (text || '').replace(/\r\n/g, '\n').replace(/\s+$/g, '');
  return t ? t.split('\n').slice(0, 400) : [];
}
function cap(text: string): string { return text.length > MAX_OUT_CHARS ? text.slice(0, MAX_OUT_CHARS) + '\n…(output truncated)' : text; }

type Raw = { compileCode: number | null; compileOut: string; runCode: number | null; stdout: string; stderr: string; timedOut: boolean; className: string };

// Turn raw compiler / program output into the shape the editor shows (same as the JavaScript runner).
function normalize(r: Raw): Out {
  if (r.compileCode !== null && r.compileCode !== 0) {
    const text = r.compileOut.replace(/\r\n/g, '\n');
    const m = text.match(/(?:^|\n)(?:[^\n:]*[\\/])?[\w$]+\.java:(\d+): error: ([^\n]*)/);
    const clean = text.replace(/(?:[^\s:]*[\\/])?([\w$]+\.java:)/g, '$1');
    return { ok: false, logs: lines(clean), error: 'Compilation error: ' + (m ? m[2] : 'your code did not compile'), line: m ? Number(m[1]) : null };
  }
  if (r.timedOut) return { ok: false, logs: lines(r.stdout), error: 'Execution timed out (possible infinite loop).' };
  const out = lines(cap(r.stdout));
  if (r.runCode === 0) {
    const err = lines(cap(r.stderr)).map((l) => 'ERR: ' + l);
    return { ok: true, logs: [...out, ...err] };
  }
  const se = cap(r.stderr).replace(/\r\n/g, '\n');
  const head = se.match(/Exception in thread "[^"]*" ([^\n]*)/) || se.match(/^([^\n]*(?:Error|Exception)[^\n]*)/m);
  const at = se.match(new RegExp('\\(' + r.className.replace(/\$/g, '\\$') + '\\.java:(\\d+)\\)'));
  const trace = lines(se).slice(0, 14);
  return { ok: false, logs: [...out, ...trace], error: head ? head[1] : 'Program exited with code ' + r.runCode, line: at ? Number(at[1]) : null };
}

function exec(cmd: string, args: string[], cwd: string, timeoutMs: number): Promise<{ code: number | null; stdout: string; stderr: string; timedOut: boolean; spawnError?: string }> {
  return new Promise((resolve) => {
    let stdout = '', stderr = '', timedOut = false, done = false;
    const env: Record<string, string | undefined> = { PATH: process.env.PATH, JAVA_HOME: process.env.JAVA_HOME, HOME: cwd, TMPDIR: cwd, LANG: 'C.UTF-8', SystemRoot: process.env.SystemRoot };
    let child: ReturnType<typeof spawn>;
    try { child = spawn(cmd, args, { cwd, env: env as NodeJS.ProcessEnv, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e: any) { resolve({ code: null, stdout: '', stderr: '', timedOut: false, spawnError: String(e?.message || e) }); return; }
    const kill = () => { try { if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGKILL'); else child.kill('SIGKILL'); } catch { /* already gone */ } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    child.stdout!.on('data', (d) => { if (stdout.length < MAX_OUT_CHARS * 2) stdout += d.toString('utf8'); else kill(); });
    child.stderr!.on('data', (d) => { if (stderr.length < MAX_OUT_CHARS * 2) stderr += d.toString('utf8'); });
    const finish = (code: number | null, spawnError?: string) => { if (done) return; done = true; clearTimeout(timer); resolve({ code, stdout, stderr, timedOut, spawnError }); };
    child.on('error', (e: any) => finish(null, e?.code === 'ENOENT' ? 'ENOENT' : String(e?.message || e)));
    child.on('close', (code) => finish(code));
  });
}

async function runLocal(code: string): Promise<Out> {
  const className = detectClass(code);
  if (!/static\s+void\s+main\s*\(/.test(code)) return { ok: false, logs: [], error: 'No main method found. Your class needs: public static void main(String[] args)' };
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dph-java-'));
  try {
    await fs.writeFile(path.join(dir, className + '.java'), code, 'utf8');
    const c = await exec('javac', ['-encoding', 'UTF-8', '-d', dir, className + '.java'], dir, COMPILE_TIMEOUT_MS);
    if (c.spawnError === 'ENOENT') return { ok: false, logs: [], infra: true, error: 'javac was not found on the server. Install a JDK (version 11 or newer) and make sure "javac" is on PATH.' };
    if (c.spawnError) return { ok: false, logs: [], infra: true, error: 'Could not start javac: ' + c.spawnError };
    if (c.timedOut) return { ok: false, logs: [], error: 'Compilation timed out.' };
    if (c.code !== 0) return normalize({ compileCode: c.code, compileOut: c.stderr + c.stdout, runCode: null, stdout: '', stderr: '', timedOut: false, className });
    const r = await exec('java', ['-Xmx256m', '-Xss16m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-Dfile.encoding=UTF-8', '-cp', dir, className], dir, RUN_TIMEOUT_MS);
    if (r.spawnError === 'ENOENT') return { ok: false, logs: [], infra: true, error: 'java was not found on the server. Install a JDK/JRE and make sure "java" is on PATH.' };
    return normalize({ compileCode: 0, compileOut: '', runCode: r.code, stdout: r.stdout, stderr: r.stderr, timedOut: r.timedOut, className });
  } finally { fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

// Piston-compatible sandbox:  POST {language,version,files[],stdin,...}  ->  { compile?:{code,stdout,stderr,output}, run:{code,signal,stdout,stderr,output} }
async function runRemote(url: string, code: string): Promise<Out> {
  const className = detectClass(code);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.EXEC_API_KEY) headers['Authorization'] = process.env.EXEC_API_KEY;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), COMPILE_TIMEOUT_MS + RUN_TIMEOUT_MS + 5000);
  try {
    const res = await fetch(url, { method: 'POST', headers, signal: ctrl.signal, body: JSON.stringify({
      language: 'java', version: '*', files: [{ name: className + '.java', content: code }], stdin: '',
      compile_timeout: COMPILE_TIMEOUT_MS, run_timeout: RUN_TIMEOUT_MS, compile_memory_limit: -1, run_memory_limit: 512 * 1024 * 1024 }) });
    const text = await res.text();
    let d: any = null; try { d = JSON.parse(text); } catch { /* not json */ }
    if (!res.ok || !d) return { ok: false, logs: [], infra: true, error: 'The code runner answered with an error (HTTP ' + res.status + '): ' + (d?.message || text.slice(0, 160)) };
    const comp = d.compile, run = d.run || {};
    return normalize({ compileCode: comp ? (comp.code ?? 0) : 0, compileOut: (comp?.stderr || '') + (comp?.stdout || ''), runCode: run.code ?? null,
      stdout: run.stdout || '', stderr: run.stderr || '', timedOut: run.signal === 'SIGKILL' && /timed out|time limit/i.test(run.message || run.stderr || '') || (run.signal === 'SIGKILL' && run.code === null), className });
  } catch (e: any) {
    return { ok: false, logs: [], infra: true, error: e?.name === 'AbortError' ? 'The code runner took too long to answer.' : 'Could not reach the code runner: ' + (e?.message || e) };
  } finally { clearTimeout(t); }
}

export async function POST(req: NextRequest) {
  const uid = await currentUserId(req);
  if (!uid) return infra('Please sign in to run Java code.', 401);
  let body: any; try { body = await req.json(); } catch { return infra('Invalid request.', 400); }
  const language = String(body?.language || ''), code = typeof body?.code === 'string' ? body.code : '';
  if (language !== 'java') return infra('Only Java is executed on the server (JavaScript and Python run in your browser).', 400);
  if (!code.trim()) return json({ ok: false, logs: [], error: 'Write some Java code first.' });
  if (code.length > MAX_CODE_CHARS) return json({ ok: false, logs: [], error: 'Code is too long to run (limit ' + MAX_CODE_CHARS + ' characters).' }, 413);

  const remote = process.env.EXEC_API_URL;
  const local = process.env.ALLOW_LOCAL_EXEC === 'true' || process.env.NODE_ENV === 'development';
  if (!remote && !local) return infra('Java execution is not set up on this server yet. The site owner needs to set EXEC_API_URL (a sandboxed runner) — see README. JavaScript and Python work without it.', 501);

  const now = Date.now();
  if (now - (lastCall.get(uid) || 0) < 400) return infra('Please wait a moment between runs.', 429);
  lastCall.set(uid, now);
  if (lastCall.size > 2000) lastCall.clear();
  if (active >= MAX_CONCURRENT) return infra('The Java runner is busy — try again in a few seconds.', 503);
  active++;
  try { return json(remote ? await runRemote(remote, code) : await runLocal(code)); }
  catch (e: any) { return infra('Java runner error: ' + (e?.message || e), 500); }
  finally { active--; }
}
