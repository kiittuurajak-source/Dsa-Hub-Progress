// Java code runner.  POST /api/run  { language:'java', code:string }
//
// A browser cannot run a JVM, so Java is executed on the server side. Two modes (the first one that applies wins):
//   1. EXEC_API_KEY set  -> runs the code on OnlineCompiler.io (sandboxed, compiler id openjdk-25).  RECOMMENDED for production.
//        EXEC_API_KEY=your OnlineCompiler.io API key (server-side only; it is sent as the Authorization header)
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
const MAX_INPUT_CHARS = 20_000;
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

function exec(cmd: string, args: string[], cwd: string, timeoutMs: number, stdin?: string): Promise<{ code: number | null; stdout: string; stderr: string; timedOut: boolean; spawnError?: string }> {
  return new Promise((resolve) => {
    let stdout = '', stderr = '', timedOut = false, done = false;
    const env: Record<string, string | undefined> = { PATH: process.env.PATH, JAVA_HOME: process.env.JAVA_HOME, HOME: cwd, TMPDIR: cwd, LANG: 'C.UTF-8', SystemRoot: process.env.SystemRoot };
    let child: ReturnType<typeof spawn>;
    try { child = spawn(cmd, args, { cwd, env: env as NodeJS.ProcessEnv, detached: process.platform !== 'win32', stdio: [stdin === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] }); }
    catch (e: any) { resolve({ code: null, stdout: '', stderr: '', timedOut: false, spawnError: String(e?.message || e) }); return; }
    const kill = () => { try { if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGKILL'); else child.kill('SIGKILL'); } catch { /* already gone */ } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    child.stdout!.on('data', (d) => { if (stdout.length < MAX_OUT_CHARS * 2) stdout += d.toString('utf8'); else kill(); });
    child.stderr!.on('data', (d) => { if (stderr.length < MAX_OUT_CHARS * 2) stderr += d.toString('utf8'); });
    const finish = (code: number | null, spawnError?: string) => { if (done) return; done = true; clearTimeout(timer); resolve({ code, stdout, stderr, timedOut, spawnError }); };
    child.on('error', (e: any) => finish(null, e?.code === 'ENOENT' ? 'ENOENT' : String(e?.message || e)));
    child.on('close', (code) => finish(code));
    if (stdin !== undefined && child.stdin) { child.stdin.on('error', () => { /* the program ended before reading all input */ }); child.stdin.end(stdin); }
  });
}

async function runLocal(code: string, input = ''): Promise<Out> {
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
    const r = await exec('java', ['-Xmx256m', '-Xss16m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-Dfile.encoding=UTF-8', '-cp', dir, className], dir, RUN_TIMEOUT_MS, input);
    if (r.spawnError === 'ENOENT') return { ok: false, logs: [], infra: true, error: 'java was not found on the server. Install a JDK/JRE and make sure "java" is on PATH.' };
    return normalize({ compileCode: 0, compileOut: '', runCode: r.code, stdout: r.stdout, stderr: r.stderr, timedOut: r.timedOut, className });
  } finally { fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

// OnlineCompiler.io sandbox:  POST https://api.onlinecompiler.io/api/run-code-sync/  { compiler, code, input }
//   ->  { output (stdout), error (stderr or compiler errors), status, exit_code, signal, time, memory, truncated }
// exit_code 124 = the run hit its time limit, 137 = the run was killed (memory / time).
const ONLINECOMPILER_URL = 'https://api.onlinecompiler.io/api/run-code-sync/';
const ONLINECOMPILER_JAVA = 'openjdk-25';

async function runRemote(code: string, input = ''): Promise<Out> {
  const className = detectClass(code);
  const key = (process.env.EXEC_API_KEY || '').trim();
  if (!key) return { ok: false, logs: [], infra: true, error: 'The code runner is not configured (EXEC_API_KEY is missing on the server).' };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), COMPILE_TIMEOUT_MS + RUN_TIMEOUT_MS + 5000);
  const call = (authorization: string) => fetch(ONLINECOMPILER_URL, {
    method: 'POST', signal: ctrl.signal,
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': authorization },
    body: JSON.stringify({ compiler: ONLINECOMPILER_JAVA, code, input }),
  });
  try {
    let res = await call(/^bearer\s/i.test(key) ? key : 'Bearer ' + key);
    if (res.status === 401 || res.status === 403) res = await call(key.replace(/^bearer\s+/i, ''));   // the bare key is accepted too
    const text = await res.text();
    let d: any = null; try { d = JSON.parse(text); } catch { /* not json */ }
    if (res.status === 401 || res.status === 403) return { ok: false, logs: [], infra: true, error: 'The code runner rejected the API key (HTTP ' + res.status + '). Check EXEC_API_KEY on the server.' };
    if (res.status === 429) return { ok: false, logs: [], infra: true, error: 'The code runner limit was reached — please try again in a little while.' };
    if (!res.ok || !d || typeof d !== 'object') return { ok: false, logs: [], infra: true, error: 'The code runner answered with an error (HTTP ' + res.status + '): ' + (d?.message || d?.detail || (typeof d?.error === 'string' ? d.error : '') || text.slice(0, 160)) };

    const output = typeof d.output === 'string' ? d.output : '';
    const error = typeof d.error === 'string' ? d.error : '';
    const status = String(d.status ?? '').toLowerCase();
    const exitNum = d.exit_code === null || d.exit_code === undefined || d.exit_code === '' ? NaN : Number(d.exit_code);
    const exit: number | null = Number.isFinite(exitNum) ? exitNum : null;

    // javac errors look like  Main.java:5: error: ';' expected  (a stack trace uses "(Main.java:5)", so the two never mix up)
    if (/\.java:\d+:\s*error:/.test(error)) return normalize({ compileCode: exit && exit !== 0 ? exit : 1, compileOut: error, runCode: null, stdout: '', stderr: '', timedOut: false, className });
    const timedOut = exit === 124 || /time[\s_-]?(?:d[\s_-]?)?out|time[\s_-]?limit/.test(status);
    if (!timedOut && exit === 137) return { ok: false, logs: lines(cap(output)), error: 'The program was stopped (exit code 137): it used too much memory or ran for too long.' };
    // the API itself could not run the program (no exit code, nothing printed, status is not "success")
    if (exit === null && !output && status && status !== 'success') return { ok: false, logs: [], infra: true, error: 'The code runner could not run the program: ' + (error || d.message || status).toString().slice(0, 200) };

    const out = normalize({ compileCode: 0, compileOut: '', runCode: exit === null ? 0 : exit, stdout: output, stderr: error, timedOut, className });
    if (d.truncated === true && !timedOut) out.logs = [...out.logs, '…(output truncated)'];
    return out;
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
  const input = typeof body?.input === 'string' ? body.input : '';      // custom input (stdin) for Scanner(System.in)
  if (!code.trim()) return json({ ok: false, logs: [], error: 'Write some Java code first.' });
  if (input.length > MAX_INPUT_CHARS) return json({ ok: false, logs: [], error: 'Custom input is too long (limit ' + MAX_INPUT_CHARS + ' characters).' }, 413);
  if (code.length > MAX_CODE_CHARS) return json({ ok: false, logs: [], error: 'Code is too long to run (limit ' + MAX_CODE_CHARS + ' characters).' }, 413);

  const remote = !!process.env.EXEC_API_KEY;
  const local = process.env.ALLOW_LOCAL_EXEC === 'true' || process.env.NODE_ENV === 'development';
  if (!remote && !local) return infra('Java execution is not set up on this server yet. The site owner needs to set EXEC_API_KEY (an OnlineCompiler.io API key) — see README. JavaScript and Python work without it.', 501);

  const now = Date.now();
  if (now - (lastCall.get(uid) || 0) < 400) return infra('Please wait a moment between runs.', 429);
  lastCall.set(uid, now);
  if (lastCall.size > 2000) lastCall.clear();
  if (active >= MAX_CONCURRENT) return infra('The Java runner is busy — try again in a few seconds.', 503);
  active++;
  try { return json(remote ? await runRemote(code, input) : await runLocal(code, input)); }
  catch (e: any) { return infra('Java runner error: ' + (e?.message || e), 500); }
  finally { active--; }
}
