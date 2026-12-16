'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { RevisionProvider, RevisionMini, RevisionPanel, RevisionPage, TechRevisionPage, StatusPill, type RevisionCtx } from '@/components/RevisionTracker';
import * as REV from '@/lib/revision';
import { buildWorkerSource } from '@/lib/jsRunner';
const JavaLab:any=dynamic(()=>import('@/components/javalab/JavaLab'),{ssr:false,loading:()=><div className="editor-loading">Loading Java DSA Lab…</div>});
import { QuestionFields, CustomProblemView, EMPTY_QFORM, qFormFrom, qFormPayload, type QForm } from '@/components/QuestionForm';
import { toTrackerRow, mergeTracker } from '@/lib/revision';
import type { TrackerMap, TrackerRow, RevNo, Resolver } from '@/lib/revision';
import { EditBuiltinQuestion, type QOverride } from '@/components/EditBuiltinQuestion';
import dsaQuestions from '@/lib/dsaQuestions.json';
import placementQuestions from '@/lib/placementQuestions.json';
import placementTestCasesJson from '@/lib/placementTestCases.json';
const PLACEMENT_TESTCASES:Record<number,TestCase[]> = Object.fromEntries((placementTestCasesJson as any[]).map(x=>[x.id,x.testCases]));
import dsaTestCasesJson from '@/lib/dsaTestCases.json';
const DSA_TESTCASES:Record<number,TestCase[]> = Object.fromEntries((dsaTestCasesJson as any[]).map(x=>[x.id,x.testCases]));
import thoughtsJson from '@/lib/motivationalThoughts.json';
const THOUGHTS:string[]=thoughtsJson as string[];
import dsaDescriptionsJson from '@/lib/dsaDescriptions.json';
import placementDescriptionsJson from '@/lib/placementDescriptions.json';
import dsaHowJson from '@/lib/dsaHow.json';
import placementHowJson from '@/lib/placementHow.json';
const DSA_DESCRIPTIONS:Record<number,string> = Object.fromEntries((dsaDescriptionsJson as any[]).map(x=>[x.id,x.description]));
const PLACEMENT_DESCRIPTIONS:Record<number,string> = Object.fromEntries((placementDescriptionsJson as any[]).map(x=>[x.id,x.description]));
const DSA_HOW:Record<number,string> = Object.fromEntries((dsaHowJson as any[]).map(x=>[x.id,x.how]));
const PLACEMENT_HOW:Record<number,string> = Object.fromEntries((placementHowJson as any[]).map(x=>[x.id,x.how]));
function parseHowSteps(how?:string):string[]{
  if(!how) return [];
  return how.split(/\d+\.\s+/).map(s=>s.trim()).filter(Boolean);
}
import { supabaseBrowser } from '@/lib/supabase';
import { TechnicalRound, TechnicalProgressSection, TechnicalSavedSection } from '@/components/TechnicalRound';
import type { TechView, TechOpen } from '@/components/TechnicalRound';
import { MAX_REVISIONS, EMPTY_TECH_ROW, EMPTY_TECH_CUSTOM, mergeTechnical, techKey } from '@/lib/technicalTypes';
import type { TechCustom, TechProgress, TechRow, TechSubject, TechSubjectKey } from '@/lib/technicalTypes';
import type { TechManage } from '@/components/TechnicalManage';
import type { CustomQuestion, DsaQuestion, PlacementQuestion, ProgressRow, TestCase } from '@/lib/types';
import { addDays, addMonths, addYears, differenceInYears, format, startOfDay, subDays, subMonths } from 'date-fns';
import {
  Archive, ArrowLeft, CalendarClock, ArrowRight, BookOpen, Check, ChevronDown, ClipboardList,
  Code2, Copy, Download, Eye, Filter, Flame, Grid2X2, Lightbulb, ListFilter, LogOut, Menu, Palette, PanelLeftClose, PanelLeftOpen,
  BookCheck, GraduationCap, NotebookPen, Pencil, Play, Plus, RefreshCw, RotateCcw, Save, Search, Settings, Sparkles, Target, WifiOff, X, Zap
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useFlag } from '@/lib/useFlag';
// The code editor (Monaco) is served from this app (public/monaco, copied on npm install)
// instead of a CDN, so the service worker can cache it and it works offline.
// Falls back to the CDN only if the local files are missing (404).
let monacoSetup:Promise<void>|null=null;
function setupMonaco(loader:any){
  if(!monacoSetup){
    monacoSetup=(async()=>{
      try{ const r=await fetch('/monaco/vs/loader.js'); if(r.ok) loader.config({paths:{vs:'/monaco/vs'}}); }
      catch{ loader.config({paths:{vs:'/monaco/vs'}}); }
    })();
  }
  return monacoSetup;
}
const MonacoEditor:any=dynamic(async()=>{ const m:any=await import('@monaco-editor/react'); await setupMonaco(m.loader); return m.default; },{ssr:false,loading:()=><div className="editor-loading">Loading editor…</div>});
// Quietly pre-loads the editor once (online, idle) so the service worker caches every
// file it needs. After that the editor opens offline.
async function warmUpEditor(force?:boolean):Promise<boolean>{
  try{
    if(typeof window==='undefined' || !navigator.onLine) return false;
    if(!force && (navigator as any).connection?.saveData) return false;
    if(!('serviceWorker' in navigator)) return false;
    const KEY='dph_editor_warm_v1';
    if(!force && localStorage.getItem(KEY)==='1') return true;
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller) return false;
    const m:any=await import('@monaco-editor/react');
    await setupMonaco(m.loader);
    const monaco:any=await m.loader.init();
    const host=document.createElement('div');
    host.style.cssText='position:fixed;left:-9999px;top:0;width:300px;height:120px;overflow:hidden';
    document.body.appendChild(host);
    const model=monaco.editor.createModel('let a = [1, 2, 3];\nconsole.log(a.map(x => x * 2));','javascript');
    const ed=monaco.editor.create(host,{model,minimap:{enabled:false},automaticLayout:false});
    try{
      const ts=monaco.languages?.typescript ?? monaco.typescript;
      const getW=await ts.getJavaScriptWorker(); const w=await getW(model.uri);
      await w.getSyntacticDiagnostics(model.uri.toString());
      await w.getCompletionsAtPosition(model.uri.toString(),20);
    }catch{}
    // also load the Java / Python syntax highlighting once, so those tabs open offline as well
    try{ for(const lg of ['java','python']){ monaco.editor.createModel('',lg).dispose(); } }catch{}
    ed.dispose(); model.dispose(); host.remove();
    localStorage.setItem(KEY,'1');
    return true;
  }catch{ return false; }
}
// Python (Pyodide) is ~12 MB, so it is only pre-loaded when the student taps "Save for offline" (the service worker
// caches it). Otherwise it is cached automatically the first time Python is run.
async function warmUpPython():Promise<boolean>{
  try{
    if(typeof window==='undefined' || !navigator.onLine) return false;
    const files=['/pyodide/pyodide.mjs','/pyodide/pyodide.asm.mjs','/pyodide/pyodide.asm.wasm','/pyodide/python_stdlib.zip','/pyodide/pyodide-lock.json','/py-worker.js'];
    await Promise.all(files.map(u=>fetch(u).then(r=>{ if(!r.ok) throw new Error(u); return r.arrayBuffer(); })));
    return true;
  }catch{ return false; }
}
// Motivation thought: a new one every time the app is opened / someone logs in. A shuffled queue (kept in
// localStorage) guarantees no thought repeats until all of them have been shown.
function pickThoughtIndex():number{
  const n=THOUGHTS.length; if(n===0) return -1;
  try{
    let queue:number[]=JSON.parse(localStorage.getItem('dph_thought_queue')||'[]');
    let pos=parseInt(localStorage.getItem('dph_thought_pos')||'0',10);
    const last=parseInt(localStorage.getItem('dph_thought_last')||'-1',10);
    if(!Array.isArray(queue)||queue.length!==n||isNaN(pos)||pos>=n){
      queue=Array.from({length:n},(_,i)=>i);
      for(let i=n-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [queue[i],queue[j]]=[queue[j],queue[i]]; }
      if(n>1 && queue[0]===last){ [queue[0],queue[1]]=[queue[1],queue[0]]; }
      pos=0;
    }
    const idx=queue[pos];
    localStorage.setItem('dph_thought_queue',JSON.stringify(queue));
    localStorage.setItem('dph_thought_pos',String(pos+1));
    localStorage.setItem('dph_thought_last',String(idx));
    return idx;
  }catch{ return Math.floor(Math.random()*n); }
}
function offlineStatusText(st:any){
  const ready=!!(st.data&&st.editor&&st.pending===0);
  const when=st.savedAt?` · ${format(new Date(st.savedAt),'dd MMM, hh:mm a')}`:'';
  const text=(ready?`Offline ready ✓${when}`:st.data?`Data saved ✓${when} · editor files not saved yet`:'Not saved for offline yet')+(st.pending>0?` · ${st.pending} change${st.pending>1?'s':''} waiting to sync`:'');
  return {ready,text};
}
// true when the service worker's editor cache really holds the Monaco files
async function editorFilesCached():Promise<boolean>{
  try{
    if(typeof caches==='undefined') return false;
    const cache=await caches.open('dph-editor-v1');
    const keys=await cache.keys();
    return keys.length>=8 && keys.some(k=>k.url.includes('/monaco/vs/loader.js'));
  }catch{ return false; }
}
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type Module = 'dashboard'|'dsa'|'placement'|'notes'|'progress'|'settings'|'my'|'covered'|'technical'|'revision'|'techrevision'|'javalab';
// ---------- Offline-first: local cache + write outbox ----------
type OutboxItem = { key:string; table:string; row:any; ts:number };
function cacheKey(uid:string){ return `dph_cache_${uid}`; }
function outboxKey(uid:string){ return `dph_outbox_${uid}`; }
function saveCache(uid:string,data:any){ try{ localStorage.setItem(cacheKey(uid),JSON.stringify(data)); }catch{} }
function loadCache(uid:string):any|null{ try{ const raw=localStorage.getItem(cacheKey(uid)); return raw?JSON.parse(raw):null; }catch{ return null; } }
function saveLastUser(u:any){ try{ localStorage.setItem('dph_last_user',JSON.stringify({id:u.id,email:u.email||''})); }catch{} }
function loadLastUser():{id:string;email:string}|null{ try{ const raw=localStorage.getItem('dph_last_user'); return raw?JSON.parse(raw):null; }catch{ return null; } }
function clearLastUser(){ try{ localStorage.removeItem('dph_last_user'); }catch{} }
function loadOutbox(uid:string):OutboxItem[]{ try{ return JSON.parse(localStorage.getItem(outboxKey(uid))||'[]'); }catch{ return []; } }
function saveOutbox(uid:string,items:OutboxItem[]){ try{ localStorage.setItem(outboxKey(uid),JSON.stringify(items)); }catch{} }
function queueWrite(uid:string,table:string,row:any){
  const items=loadOutbox(uid);
  // Merge (not replace) queued writes for the same table+row so that, e.g., an
  // offline hint/solved toggle and a separately-queued code save for the same
  // question both survive as one consolidated upsert instead of one clobbering
  // the other.
  const rowId=(t:string,r:any)=>`${t}:${r.subject?r.subject+'/':''}${r.question_id ?? r.qkey ?? r.date}`;   // technical rows: subject + question id
  const idKey=rowId(table,row);
  const existingIdx=items.findIndex(i=>rowId(i.table,i.row)===idKey);
  if(existingIdx>=0){ items[existingIdx]={key:idKey,table,row:{...items[existingIdx].row,...row},ts:Date.now()}; }
  else { items.push({key:idKey,table,row,ts:Date.now()}); }
  saveOutbox(uid,items);
}
function isOfflineError(error:any):boolean{
  if(typeof navigator!=='undefined' && !navigator.onLine) return true;
  const msg=(error?.message||'').toLowerCase();
  return msg.includes('fetch')||msg.includes('network')||msg.includes('failed to fetch');
}

type Filters = { difficulty:string; section:string; pattern:string; source:string; search:string; status:string; priority:string };
const EMPTY_FILTERS:Filters={difficulty:'All',section:'All',pattern:'All',source:'All',search:'',status:'All',priority:'All'};
function priorityTone(p?:string){return p==='TOP PRIORITY'?'top':p==='HIGH'?'high':p==='MEDIUM'?'medprio':p==='LOW'?'low':'unranked';}


function themeFromLocal():Theme { if(typeof window==='undefined') return 'sepia'; const v=localStorage.getItem('dph-theme'); return (THEMES.includes(v as Theme)?v:'sepia') as Theme; }
type Theme='light'|'mist'|'sepia'|'coffee'|'dark'|'space'|'universe'|'linear'|'cyberpunk'|'brutalism'|'apple'|'cherry'|'titanium'|'aurora'|'indigo';
const THEMES:Theme[]=['light','mist','sepia','coffee','dark','space','universe','linear','cyberpunk','brutalism','apple','cherry','titanium','aurora','indigo'];
const THEME_LABEL:Record<Theme,string>={light:'Light',mist:'Mist',sepia:'Sepia',coffee:'Coffee',dark:'Dark',space:'Space',universe:'SpaceVerse',linear:'Dark Minimal',cyberpunk:'Cyberpunk',brutalism:'Neo-Brutalism',apple:'Apple Minimal',cherry:'Cherry Cola',titanium:'Titanium',aurora:'Aurora',indigo:'Royal Indigo'};
// SpaceVerse background. Built to be light: ONE static full-screen layer (nebula + stars + vignette painted once),
// plus a few small animated pieces (planets, comet, twinkling stars). Only the planets follow the mouse (parallax).
// Mounted only while the theme is SpaceVerse AND animations are ON; in Performance Mode it is not rendered at all.
const UV_TWINKLES:[number,number,number][]=[[8,12,0],[22,70,1],[37,24,2],[52,8,3],[63,48,4],[78,18,1],[88,62,2],[14,88,3]];
function UniverseScene({paused}:{paused:boolean}){
  const ref=useRef<HTMLDivElement>(null);
  const [hidden,setHidden]=useState(false);
  useEffect(()=>{
    const el=ref.current; if(!el) return;
    const fine=typeof window.matchMedia==='function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let raf=0,tx=0,ty=0;
    const apply=()=>{ raf=0; el.style.setProperty('--mx',tx.toFixed(3)); el.style.setProperty('--my',ty.toFixed(3)); };
    const onMove=(e:MouseEvent)=>{ tx=(e.clientX/window.innerWidth-.5)*2; ty=(e.clientY/window.innerHeight-.5)*2; if(!raf) raf=requestAnimationFrame(apply); };
    const onVis=()=>setHidden(document.hidden);
    if(fine) window.addEventListener('mousemove',onMove,{passive:true});
    document.addEventListener('visibilitychange',onVis);
    return ()=>{ window.removeEventListener('mousemove',onMove); document.removeEventListener('visibilitychange',onVis); if(raf) cancelAnimationFrame(raf); };
  },[]);
  const d=(n:number)=>({'--d':n} as React.CSSProperties);
  const Sphere=({children}:{children?:React.ReactNode})=><div className="uv-sphere"><div className="uv-tex"/><div className="uv-shade"/>{children}</div>;
  return <div ref={ref} className={`uv-scene${(paused||hidden)?' uv-paused':''}`} aria-hidden="true">
    <div className="uv-bg"/>
    {UV_TWINKLES.map(([x,y,k],i)=><i key={i} className="uv-tw" style={{left:x+'%',top:y+'%',animationDelay:(k*-1.7)+'s'}}/>)}
    <div className="uv-layer" style={d(-26)}><div className="uv-planet uv-gas"><div className="uv-ring uv-ring-back"/><Sphere/><div className="uv-ring uv-ring-front"/></div></div>
    <div className="uv-layer" style={d(-16)}><div className="uv-planet uv-earth"><Sphere/><div className="uv-atmo"/><div className="uv-orbit"><div className="uv-moon"><Sphere/></div></div></div></div>
    <div className="uv-layer uv-purple-layer" style={d(-10)}><div className="uv-planet uv-purple"><Sphere/></div></div>
    <div className="uv-comet"/>
  </div>;
}
function ThemeSwatches({current,onPick}:{current:Theme;onPick:(t:Theme)=>void}){return <div className="theme-swatch-grid">{THEMES.map(t=><button key={t} className={`theme-swatch swatch-${t} ${current===t?'active':''}`} onClick={()=>onPick(t)}><span className="swatch-preview"/><span className="swatch-name">{THEME_LABEL[t]}</span>{current===t&&<Check size={13} className="swatch-check"/>}</button>)}</div>}
function ThemeMenu({current,onPick,onClose}:{current:Theme;onPick:(t:Theme)=>void;onClose:()=>void}){return <><div className="theme-menu-backdrop" onClick={onClose}/><div className="theme-menu"><div className="theme-menu-head"><strong>Appearance</strong><span>Tap to apply</span></div><ThemeSwatches current={current} onPick={onPick}/></div></>}

function Badge({children,tone='muted'}:{children:React.ReactNode;tone?:'green'|'amber'|'red'|'muted'|'purple'|'top'|'high'|'medprio'|'low'|'unranked'}){
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
function PriorityBadge({priority}:{priority?:string}){if(!priority||priority==='Unranked')return <span/>;return <Badge tone={priorityTone(priority) as any}>{priority}</Badge>;}

function StatusButtons({p,onToggle}:{p:ProgressRow|undefined;onToggle:(key:'solved'|'hint_used'|'solution_seen')=>void}){
  return <div className="status-buttons">
    <button aria-label="Solved" className={p?.solved?'status active solved':'status'} onClick={()=>onToggle('solved')}><Check size={15}/></button>
    <button aria-label="Hint used" className={p?.hint_used?'status active hint':'status'} onClick={()=>onToggle('hint_used')}><Lightbulb size={15}/></button>
    <button aria-label="Solution seen" className={p?.solution_seen?'status active solution':'status'} onClick={()=>onToggle('solution_seen')}><Eye size={15}/></button>
  </div>
}

// ---- Activity heatmap: no fixed dates. It starts on the day the account started (the account's creation date, or a start date
// chosen in Settings, e.g. after resetting progress) and shows either the current 2 months or the current year since that start. ----
type HeatRange='year'|'2m';
function parseDay(v:string):Date{ const [y,m,d]=v.split('-').map(Number); return new Date(y,(m||1)-1,d||1); }
function heatWindow(accountStart:Date,range:HeatRange,today:Date=new Date()):{start:Date;end:Date}{
  const t=startOfDay(today), s=startOfDay(accountStart);
  if(range==='2m'){
    // the last 2 months ending today; a young account shows its first 2 months instead, so the grid is never cut off
    const firstEnd=subDays(addMonths(s,2),1);
    const end=t<firstEnd?firstEnd:t;
    let start=addDays(subMonths(end,2),1); if(start<s) start=s;
    return {start,end};
  }
  // Year: the 12-month block, counted from the start date, that contains today
  const start=addYears(s,Math.max(0,differenceInYears(t,s)));
  return {start,end:subDays(addYears(start,1),1)};
}
function buildHeatWeeks(activity:Record<string,number>,rangeStart:Date,rangeEnd:Date){
  const gridStart=new Date(rangeStart); gridStart.setDate(gridStart.getDate()-gridStart.getDay());
  const gridEnd=new Date(rangeEnd); gridEnd.setDate(gridEnd.getDate()+(6-gridEnd.getDay()));
  const weeks:{date:Date;key:string;count:number;inRange:boolean}[][]=[];
  let cur=new Date(gridStart);
  while(cur<=gridEnd){
    const week:{date:Date;key:string;count:number;inRange:boolean}[]=[];
    for(let d=0;d<7;d++){
      const key=format(cur,'yyyy-MM-dd');
      week.push({date:new Date(cur),key,count:activity[key]||0,inRange:cur>=rangeStart&&cur<=rangeEnd});
      cur=new Date(cur); cur.setDate(cur.getDate()+1);
    }
    weeks.push(week);
  }
  return weeks;
}
function Heatmap({activity,start,end}:{activity:Record<string,number>;start:Date;end:Date}){
  const weeks=useMemo(()=>buildHeatWeeks(activity,start,end),[activity,start,end]);
  const monthLabels=useMemo(()=>{let lastMonth=-1;return weeks.map(week=>{const first=week.find(d=>d.date.getDate()<=7)||week[0];const m=first.date.getMonth();if(m!==lastMonth){lastMonth=m;return format(first.date,'MMM').toUpperCase();}return '';});},[weeks]);
  const wrapRef=useRef<HTMLDivElement>(null);
  const [tip,setTip]=useState<{x:number;y:number;label:string;pinned:boolean}|null>(null);
  const showTip=(e:React.MouseEvent,d:{date:Date;count:number},pinned:boolean)=>{
    const x=Math.min(Math.max(e.clientX,70),window.innerWidth-70);
    setTip({x, y:e.clientY-14, label:`${format(d.date,'dd MMM yyyy')} • ${d.count} solved`, pinned});
  };
  return <div className={`heatmap-wrap ${weeks.length<=14?'heatmap-compact':''}`} ref={wrapRef} style={{['--wk' as any]:weeks.length}}>
    <div className="heatmap-months" style={{gridTemplateColumns:`repeat(${weeks.length},1fr)`}}>{monthLabels.map((m,i)=><span key={i}>{m}</span>)}</div>
    <div className="heatmap-grid-weeks" style={{gridTemplateColumns:`repeat(${weeks.length},1fr)`}}>
      {weeks.map((week,wi)=><div className="heat-col" key={wi}>{week.map(d=><div key={d.key} className={`heat ${d.inRange?`c${Math.min(4,d.count)}`:'out-range'}`}
        title={d.inRange?`${format(d.date,'dd MMM yyyy')} • ${d.count} solved`:undefined}
        onMouseEnter={(e)=>d.inRange&&showTip(e,d,false)}
        onMouseMove={(e)=>d.inRange&&setTip(t=>t&&!t.pinned?{...t,x:Math.min(Math.max(e.clientX,70),window.innerWidth-70),y:e.clientY-14}:t)}
        onMouseLeave={()=>setTip(t=>t&&!t.pinned?null:t)}
        onClick={(e)=>d.inRange&&showTip(e,d,true)}
      /> )}</div>)}
    </div>
    {tip && <div className="heat-tooltip" style={{left:tip.x,top:tip.y}} onClick={()=>setTip(null)}>{tip.label}</div>}
    <div className="legend"><span>Less</span><i className="heat c0"/><i className="heat c1"/><i className="heat c2"/><i className="heat c3"/><i className="heat c4"/><span>More</span></div>
  </div>
}

// Dashboard Activity card: 2 Months / Year switch (remembered on this device) + the heatmap for the chosen window.
function ActivityPanel({activity,accountStart}:{activity:Record<string,number>;accountStart:Date}){
  const [range,setRange]=useState<HeatRange>(()=>{ try{ return localStorage.getItem('dph-heat-range')==='2m'?'2m':'year'; }catch{ return 'year'; } });
  const win=useMemo(()=>heatWindow(accountStart,range),[accountStart,range]);
  const pick=(r:HeatRange)=>{ setRange(r); try{ localStorage.setItem('dph-heat-range',r); }catch{} };
  return <section className="panel"><div className="panel-head heat-head"><div><h2>Activity</h2><p>Combined DSA + Placement — {format(win.start,'d MMM yyyy')} to {format(win.end,'d MMM yyyy')}</p></div>
    <div className="heat-controls"><div className="seg" role="group" aria-label="Heatmap range"><button className={range==='2m'?'on':''} onClick={()=>pick('2m')}>2 Months</button><button className={range==='year'?'on':''} onClick={()=>pick('year')}>Year</button></div><Badge>Less → More</Badge></div></div>
    <Heatmap activity={activity} start={win.start} end={win.end}/></section>;
}

export default function Home(){
  const supa=supabaseBrowser();
  const [session,setSession]=useState<any>(null);
  const [module,setModule]=useState<Module>('dashboard');
  const [theme,setTheme]=useState<Theme>(themeFromLocal());
  // Animation Effects: 'on' (default) or 'off' (Performance Mode). Saved in localStorage, instant, and
  // always off while the device has "reduce motion" enabled.
  const [animPref,setAnimPref]=useState<'on'|'off'>('on');
  const [reducedMotion,setReducedMotion]=useState(false);
  const animations=animPref==='on' && !reducedMotion;
  useEffect(()=>{
    try{ if(localStorage.getItem('dph-anim')==='off') setAnimPref('off'); }catch{}
    if(typeof window.matchMedia!=='function') return;
    const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const h=(e:any)=>setReducedMotion(e.matches);
    mq.addEventListener?.('change',h);
    return ()=>mq.removeEventListener?.('change',h);
  },[]);
  useEffect(()=>{ document.documentElement.dataset.motion=animations?'on':'off'; },[animations]);
  function changeAnim(v:'on'|'off'){ setAnimPref(v); try{ localStorage.setItem('dph-anim',v); }catch{} }
  const [themeOpen,setThemeOpen]=useState(false);
  const [filters,setFilters]=useState<Filters>(EMPTY_FILTERS);
  const [placementFilters,setPlacementFilters]=useState<Filters>(EMPTY_FILTERS);
  const [progress,setProgress]=useState<Record<string,ProgressRow>>({});
  const [placementProgress,setPlacementProgress]=useState<Record<string,ProgressRow>>({});
  const [activity,setActivity]=useState<Record<string,number>>({});
  const [placementActivity,setPlacementActivity]=useState<Record<string,number>>({});
  // Smart Revision: one saved row per question (qkey). trackerRef is updated synchronously so quick repeated clicks never lose a tick.
  const [tracker,setTracker]=useState<TrackerMap>({});
  const trackerRef=useRef<TrackerMap>({});
  const trackerChain=useRef<Record<string,Promise<void>>>({});
  const overridesRef=useRef<Record<string,QOverride>>({});
  const [today,setToday]=useState(()=>REV.localDateStr(new Date()));
  // Edits to the built-in DSA / Placement questions (name, description, examples, hint). Stored per user; the built-in data itself is never changed.
  const [overrides,setOverrides]=useState<Record<string,QOverride>>({});
  const [editBuiltin,setEditBuiltin]=useState<{type:'dsa'|'placement';id:string}|null>(null);
  useEffect(()=>{   // the due status follows the calendar: re-check every minute and when the tab becomes visible again
    const upd=()=>{ const d=REV.localDateStr(new Date()); setToday(p=>p===d?p:d); };
    const t=setInterval(upd,60000); document.addEventListener('visibilitychange',upd);
    return ()=>{ clearInterval(t); document.removeEventListener('visibilitychange',upd); };
  },[]);
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [custom,setCustom]=useState<CustomQuestion[]>([]);
  const [customProgress,setCustomProgress]=useState<Record<string,ProgressRow>>({});
  // Technical Round: saved rows (subject + question id), the lazily loaded question data, and where the student is in the pages
  const [techProgress,setTechProgress]=useState<TechProgress>({});
  const techRef=useRef<TechProgress>({});
  const techChain=useRef<Record<string,Promise<void>>>({});
  const [techData,setTechData]=useState<TechSubject[]|null>(null);            // built-in subjects (the JSON files), loaded on demand
  const [techCustom,setTechCustom]=useState<TechCustom>(EMPTY_TECH_CUSTOM);     // own courses, categories and questions (Supabase)
  const techSubjects=useMemo(()=>techData?mergeTechnical(techData,techCustom):null,[techData,techCustom]);
  const [techView,setTechView]=useState<TechView>({subject:null,category:null});
  const [techOpen,setTechOpen]=useState<TechOpen>(null);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState('');
  const [selected,setSelected]=useState<{type:'dsa'|'placement'|'custom';id:string}|null>(null);
  const [notesOpen,setNotesOpen]=useState(false);
  const [editorSel,setEditorSel]=useState<{type:'dsa'|'placement'|'custom';id:string}|null>(null);
  const [addOpen,setAddOpen]=useState(false);
  const [addCoveredOpen,setAddCoveredOpen]=useState(false);
  const [editOpen,setEditOpen]=useState(false);
  const [mobileOpen,setMobileOpen]=useState(false);
  const [navHidden,setNavHidden]=useFlag('dph_nav_hidden',false);   // desktop: hide the left menu to give pages/editors the full width
  const toggleMenu=()=>{ if(typeof window!=='undefined'&&window.innerWidth>760) setNavHidden(); else setMobileOpen(v=>!v); };
  const [displayName,setDisplayName]=useState('Student');
  const [online,setOnline]=useState(true);
  const [offlineStatus,setOfflineStatus]=useState<{data:boolean;editor:boolean;pending:number;savedAt:string|null}>({data:false,editor:false,pending:0,savedAt:null});
  const [savingOffline,setSavingOffline]=useState(false);
  const [thoughtIdx,setThoughtIdx]=useState(-1);
  const [thoughtCopied,setThoughtCopied]=useState(false);
  const dsa=useMemo(()=>(dsaQuestions as unknown as DsaQuestion[]).map(q=>{ const o=overrides['dsa:'+q.id]; return o?.title?.trim()?{...q,title:o.title.trim()}:q; }),[overrides]);
  const placement=useMemo(()=>(placementQuestions as unknown as PlacementQuestion[]).map(q=>{ const o=overrides['placement:'+q.id]; return o?.title?.trim()?{...q,title:o.title.trim()}:q; }),[overrides]);

  // Smooth theme switching: while the theme changes, <html> gets data-theme-switching for a moment so the CSS can
  // cross-fade colours. Not applied on first load (previous theme === current theme), and never in Performance Mode.
  const prevThemeRef=useRef<Theme>(theme);
  useEffect(()=>{
    const d=document.documentElement;
    d.dataset.theme=theme; localStorage.setItem('dph-theme',theme);
    // phones: colour the browser address bar / status bar like the page background
    requestAnimationFrame(()=>{ try{ const bg=getComputedStyle(d).getPropertyValue('--bg').trim(); if(!bg) return; let m=document.querySelector('meta[name="theme-color"]') as HTMLMetaElement|null; if(!m){ m=document.createElement('meta'); m.name='theme-color'; document.head.appendChild(m); } m.content=bg; }catch{} });
    if(prevThemeRef.current===theme) return;
    prevThemeRef.current=theme;
    d.dataset.themeSwitching='1';
    const t=setTimeout(()=>{ delete d.dataset.themeSwitching; },450);
    return ()=>clearTimeout(t);
  },[theme]);
  const sessionRef=useRef<any>(null); sessionRef.current=session;
  const latestRef=useRef<any>({}); latestRef.current={progress,placementProgress,customProgress,techProgress,techCustom};
  const uidRef=useRef<string|null>(null);       // user we have already bootstrapped data for
  const hydrated=useRef(false);                 // true once state holds real (cached or fetched) data
  const pullingRef=useRef(false);
  const lastPullRef=useRef(0);

  function applyCache(c:any){
    trackerRef.current=c.tracker||{}; setTracker(c.tracker||{}); setOverrides(c.overrides||{});
    setDisplayName(c.displayName||'Student'); setProgress(c.progress||{}); setPlacementProgress(c.placementProgress||{}); setActivity(c.activity||{}); setPlacementActivity(c.placementActivity||{}); setNotes(c.notes||{}); setCustom(c.custom||[]); setCustomProgress(c.customProgress||{}); techRef.current=c.techProgress||{}; setTechProgress(c.techProgress||{}); setTechCustom(c.techCustom||EMPTY_TECH_CUSTOM);
  }

  // Keep the local saved copy in sync with every change (including offline edits), but never before real
  // data has been loaded — so it can never be overwritten with the empty initial state. The write is
  // debounced (it serialises everything) and flushed immediately when the page is hidden/closed.
  const snapRef=useRef<{uid:string;snap:any}|null>(null);
  useEffect(()=>{
    const uid=session?.user?.id;
    if(!uid || !hydrated.current) return;
    const snap={displayName,progress,placementProgress,activity,placementActivity,notes,custom,customProgress,techProgress,techCustom,tracker,overrides};
    snapRef.current={uid,snap};
    const t=setTimeout(()=>{ if(snapRef.current){ saveCache(snapRef.current.uid,snapRef.current.snap); snapRef.current=null; } },600);
    return ()=>clearTimeout(t);
  },[displayName,progress,placementProgress,activity,placementActivity,notes,custom,customProgress,techProgress,techCustom,tracker,overrides]);
  useEffect(()=>{
    const flush=()=>{ const sn=snapRef.current; if(sn){ saveCache(sn.uid,sn.snap); snapRef.current=null; } };
    const onHide=()=>{ if(document.visibilityState==='hidden') flush(); };
    window.addEventListener('pagehide',flush); document.addEventListener('visibilitychange',onHide);
    return ()=>{ window.removeEventListener('pagehide',flush); document.removeEventListener('visibilitychange',onHide); };
  },[]);

  // New motivation thought whenever someone logs in / the app is opened (the id only changes on login).
  useEffect(()=>{ if(session?.user?.id){ setThoughtIdx(pickThoughtIndex()); setThoughtCopied(false); } },[session?.user?.id]);
  useEffect(()=>{ if(module==='settings') refreshOfflineStatus(); },[module]);

  useEffect(()=>{
    if('serviceWorker' in navigator){ navigator.serviceWorker.register('/sw.js').catch(()=>{}); }
    setOnline(navigator.onLine);
    const goOnline=()=>{
      setOnline(true);
      const cur=sessionRef.current;
      if(cur?.offline && supa){
        // we were running on the saved local session — try to get a real one now
        supa.auth.getSession().then(({data}:any)=>{ if(data.session){ setSession(data.session); saveLastUser(data.session.user); syncPull(data.session.user.id,true); } });
      } else if(cur?.user?.id){ syncPull(cur.user.id,true); }
    };
    const goOffline=()=>setOnline(false);
    window.addEventListener('online',goOnline); window.addEventListener('offline',goOffline);
    // Cross-device sync: quietly pull the latest data when the tab regains focus
    // and on a background interval while online. Never shows the loading screen.
    const onFocus=()=>{ const cur=sessionRef.current; if(navigator.onLine && cur?.user?.id && !cur.offline) syncPull(cur.user.id); };
    const onVisible=()=>{ if(document.visibilityState==='visible') onFocus(); };
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onVisible);
    const interval=setInterval(onFocus,45000);
    return ()=>{
      window.removeEventListener('online',goOnline); window.removeEventListener('offline',goOffline);
      window.removeEventListener('focus',onFocus); document.removeEventListener('visibilitychange',onVisible);
      clearInterval(interval);
    };
  },[]);

  useEffect(()=>{
    if(!session?.user?.id) return;
    refreshOfflineStatus();
    const t=setTimeout(()=>{ refreshOfflineStatus(); },9000);
    return ()=>clearTimeout(t);
  },[session?.user?.id,online]);

  // Animated cursor: a dot + a trailing ring (grows over clickable things, ripples on click, leaves a few
  // tiny stars in Space themes). The normal cursor stays visible. Work is done at most once per frame.
  useEffect(()=>{
    if(!animations) return;
    if(typeof window==='undefined' || typeof window.matchMedia!=='function') return;
    if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dot=document.createElement('div'); dot.className='cfx-dot';
    const ring=document.createElement('div'); ring.className='cfx-ring';
    document.body.appendChild(ring); document.body.appendChild(dot);
    let x=-100,y=-100,rx=-100,ry=-100,raf=0,shown=false,lastStar=0,stars=0,target:Element|null=null,dirty=false;
    const interactive='a,button,[role="button"],input,select,textarea,label,summary,.heat,.nav-button,.notes-btn,.row-arrow,.status';
    const tick=()=>{
      rx+=(x-rx)*0.22; ry+=(y-ry)*0.22;
      dot.style.transform=`translate3d(${x}px,${y}px,0)`; ring.style.transform=`translate3d(${rx}px,${ry}px,0)`;
      if(dirty){ dirty=false; const hot=!!target?.closest?.(interactive); ring.classList.toggle('hot',hot); dot.classList.toggle('hot',hot); }
      raf=(dirty||Math.abs(x-rx)>0.2||Math.abs(y-ry)>0.2)?requestAnimationFrame(tick):0;
    };
    const onMove=(e:MouseEvent)=>{
      x=e.clientX; y=e.clientY; target=e.target as Element|null; dirty=true;
      if(!shown){ shown=true; rx=x; ry=y; ring.classList.add('on'); dot.classList.add('on'); }
      if(!raf) raf=requestAnimationFrame(tick);
      const th=document.documentElement.dataset.theme;
      if((th==='space' || th==='universe') && stars<10){
        const now=performance.now();
        if(now-lastStar>100){
          lastStar=now; stars++;
          const st=document.createElement('div'); st.className='cfx-star';
          st.style.left=x+'px'; st.style.top=y+'px';
          st.style.setProperty('--dx',(Math.random()*36-18)+'px'); st.style.setProperty('--dy',(Math.random()*36-6)+'px');
          st.addEventListener('animationend',()=>{ st.remove(); stars--; });
          document.body.appendChild(st);
        }
      }
    };
    const onDown=()=>{
      ring.classList.add('down');
      const r=document.createElement('div'); r.className='cfx-ripple'; r.style.left=x+'px'; r.style.top=y+'px';
      r.addEventListener('animationend',()=>r.remove()); document.body.appendChild(r);
    };
    const onUp=()=>ring.classList.remove('down');
    const onLeave=()=>{ shown=false; ring.classList.remove('on'); dot.classList.remove('on'); };
    window.addEventListener('mousemove',onMove,{passive:true}); window.addEventListener('mousedown',onDown); window.addEventListener('mouseup',onUp); document.addEventListener('mouseleave',onLeave);
    return ()=>{
      window.removeEventListener('mousemove',onMove); window.removeEventListener('mousedown',onDown); window.removeEventListener('mouseup',onUp); document.removeEventListener('mouseleave',onLeave);
      if(raf) cancelAnimationFrame(raf); ring.remove(); dot.remove();
    };
  },[animations]);

  useEffect(()=>{
    if(!session?.user?.id || session.offline) return;
    const t=setTimeout(()=>{ warmUpEditor(); },6000);
    return ()=>clearTimeout(t);
  },[session?.user?.id,session?.offline]);

  useEffect(()=>{
    if(!supa){setLoading(false);return;}
    // 1) Instant start: if this device has a saved copy from the last login, show it
    //    immediately (no loading screen) and refresh from the network in the background.
    const last=loadLastUser();
    if(last){
      const cached=loadCache(last.id);
      if(cached){ applyCache(cached); hydrated.current=true; uidRef.current=last.id; setSession({user:{id:last.id,email:last.email},offline:true}); setLoading(false); }
    }
    // 2) Real session check
    supa.auth.getSession().then(({data,error}:any)=>{
      if(data.session){
        saveLastUser(data.session.user);
        setSession((prev:any)=>prev&&!prev.offline&&prev.user?.id===data.session.user.id?prev:data.session);
        bootstrap(data.session.user.id);
      } else if(last && uidRef.current===last.id && (!navigator.onLine || isOfflineError(error))){
        // offline (or token refresh impossible without network): stay on the saved local session
        setLoading(false);
      } else {
        clearLastUser(); uidRef.current=null; hydrated.current=false; setSession(null); setLoading(false);
      }
    });
    // 3) Auth changes. Supabase fires SIGNED_IN / TOKEN_REFRESHED every time the tab
    //    regains focus — for the SAME user we must not reload everything (that was
    //    the "Loading your workspace…" flash).
    const {data:listener}=supa.auth.onAuthStateChange((event:any,s:any)=>{
      if(!s){
        if(event==='SIGNED_OUT' && navigator.onLine){ clearLastUser(); uidRef.current=null; hydrated.current=false; setSession(null); setLoading(false); }
        return;
      }
      saveLastUser(s.user);
      if(uidRef.current===s.user.id){ setSession((prev:any)=>prev&&!prev.offline&&prev.user?.id===s.user.id?prev:s); return; }
      uidRef.current=s.user.id; setSession(s); bootstrap(s.user.id);
    });
    return ()=>listener.subscription.unsubscribe();
  },[]);

  // First load for a user: push anything saved offline, then fetch fresh data.
  // Silent (no loading screen) whenever we already have data on screen.
  async function bootstrap(uid:string){
    await flushOutbox(uid);
    await load(uid,{silent:hydrated.current});
  }

  // Pull-sync: if we have pending local changes, push them first (flushOutbox
  // already refetches after a successful push); otherwise just pull the
  // latest server state so a change made on another device shows up here.
  async function syncPull(uid:string,force?:boolean){
    const now=Date.now();
    if(pullingRef.current || (!force && now-lastPullRef.current<4000)) return;
    pullingRef.current=true; lastPullRef.current=now;
    try{
      if(loadOutbox(uid).length>0){ await flushOutbox(uid); }
      await load(uid,{silent:true});
    } finally { pullingRef.current=false; }
  }

  async function flushOutbox(uid:string){
    if(!supa) return;
    const items=loadOutbox(uid);
    if(items.length===0) return;
    const remaining:OutboxItem[]=[];
    let anySynced=false;
    for(const item of items){
      try{
        // Conflict guard: if another device already wrote a NEWER version of
        // this same row while we were offline, drop our stale queued write
        // instead of clobbering it — the upcoming load(uid) will pick up
        // whatever the server currently has. Code writes are timestamped via
        // code_updated_at independently of the row's other progress fields.
        const tsCol = item.table==='technical_progress' ? 'updated_at' : item.row.java_code!==undefined ? 'java_updated_at' : item.row.python_code!==undefined ? 'python_updated_at' : item.row.code2!==undefined ? 'code2_updated_at' : item.row.code!==undefined ? 'code_updated_at' : (item.table.endsWith('_notes') ? 'updated_at' : (item.table.endsWith('_progress') ? 'last_viewed_at' : null));
        if(tsCol && item.row.question_id!==undefined){
          let guard=supa.from(item.table).select(tsCol).eq('user_id',uid).eq('question_id',item.row.question_id);
          if(item.row.subject) guard=guard.eq('subject',item.row.subject);
          const {data:serverRow,error:selErr}=await guard.maybeSingle();
          if(selErr && isOfflineError(selErr)){ remaining.push(item); continue; }
          const serverTs=(serverRow as any)?.[tsCol];
          const localTs=item.row[tsCol];
          if(serverTs && localTs && new Date(serverTs) > new Date(localTs)){ continue; }
        }
        let {error}=await supa.from(item.table).upsert(item.row);
        if(error && /code2/i.test(error.message||'')){
          // Method 2 columns not created in the database yet: still sync everything else
          const {code2:_a,code2_updated_at:_b,code2_passed_hash:_c,code2_passed_at:_d,...rest}=item.row;
          if(Object.keys(rest).length>2){ ({error}=await supa.from(item.table).upsert(rest)); } else { error=null as any; }
        }
        if(error && /java_|python_|heatmap_start/i.test(error.message||'')){
          // Java / Python columns not created in the database yet: still sync everything else
          const rest:any={...item.row}; for(const k of Object.keys(rest)){ if(/^(java|python)_|^heatmap_start$/.test(k)) delete rest[k]; }
          if(Object.keys(rest).length>2){ ({error}=await supa.from(item.table).upsert(rest)); } else { error=null as any; }
        }
        if(error) remaining.push(item); else anySynced=true;
      }catch{ remaining.push(item); }
    }
    saveOutbox(uid,remaining);
    if(anySynced){ setNotice('Synced offline changes'); setTimeout(()=>setNotice(''),1500); }
  }

  // Loads everything from Supabase. If ANY request fails because there is no
  // connection, nothing on screen and nothing in the saved copy is touched
  // (Supabase does not throw on network failure — it returns { error }, so the
  // errors have to be checked explicitly).
  async function load(uid:string,opts?:{silent?:boolean}):Promise<boolean>{
    let ok=true;
    if(!opts?.silent) setLoading(true);
    try{
      const results=await Promise.all([
        supa!.from('profiles').select('*').eq('id',uid).maybeSingle(),
        supa!.from('dsa_progress').select('*').eq('user_id',uid),
        supa!.from('placement_progress').select('*').eq('user_id',uid),
        supa!.from('activity_log').select('*').eq('user_id',uid),
        supa!.from('placement_activity').select('*').eq('user_id',uid),
        supa!.from('dsa_notes').select('*').eq('user_id',uid),
        supa!.from('placement_notes').select('*').eq('user_id',uid),
        supa!.from('custom_questions').select('*').eq('user_id',uid).order('created_at',{ascending:false}),
        supa!.from('custom_question_progress').select('*').eq('user_id',uid),
        supa!.from('technical_progress').select('*').eq('user_id',uid),
        supa!.from('technical_courses').select('*').eq('user_id',uid),
        supa!.from('technical_categories').select('*').eq('user_id',uid),
        supa!.from('technical_questions').select('*').eq('user_id',uid),
        supa!.from('question_tracker').select('*').eq('user_id',uid),
        supa!.from('question_overrides').select('*').eq('user_id',uid)
      ]);
      const [profile,dprog,pprog,dact,pact,dnotes,pnotes,cq,cp,tp,tcourses,tcats,tqs,qtr,qov]=results as any[];
      if(results.some((r:any)=>r.error && isOfflineError(r.error))) throw new Error('offline');
      const nextProgress=Object.fromEntries((dprog.data||[]).map((r:any)=>[String(r.question_id),{question_id:r.question_id,solved:r.solved,hint_used:r.hint_used,solution_seen:r.solution_seen,solved_at:r.solved_at,last_viewed_at:r.last_viewed_at,code:r.code,code_updated_at:r.code_updated_at,code2:r.code2,code2_updated_at:r.code2_updated_at,code2_passed_hash:r.code2_passed_hash,code2_passed_at:r.code2_passed_at,...langFields(r)}] ));
      const nextPlacementProgress=Object.fromEntries((pprog.data||[]).map((r:any)=>[String(r.question_id),{question_id:r.question_id,solved:r.solved,hint_used:r.hint_used,solution_seen:r.solution_seen,solved_at:r.solved_at,last_viewed_at:r.last_viewed_at,code:r.code,code_updated_at:r.code_updated_at,code2:r.code2,code2_updated_at:r.code2_updated_at,code2_passed_hash:r.code2_passed_hash,code2_passed_at:r.code2_passed_at,...langFields(r)}] ));
      const nextActivity=Object.fromEntries((dact.data||[]).map((r:any)=>[r.date,r.dsa_solved_count]));
      const nextPlacementActivity=Object.fromEntries((pact.data||[]).map((r:any)=>[r.date,r.placement_solved_count]));
      const nextNotes=Object.fromEntries([...(dnotes.data||[]).map((r:any)=>[`dsa-${r.question_id}`,r.note_text]),...(pnotes.data||[]).map((r:any)=>[`placement-${r.question_id}`,r.note_text])]);
      const nextCustom=cq.data||[];
      const nextCustomProgress=Object.fromEntries((cp.data||[]).map((r:any)=>[r.question_id,r]));
      const mProgress=keepLocalLang(keepLocalCode2(nextProgress,latestRef.current.progress||{}),latestRef.current.progress||{});
      const mPlacement=keepLocalLang(keepLocalCode2(nextPlacementProgress,latestRef.current.placementProgress||{}),latestRef.current.placementProgress||{});
      const mCustom=keepLocalLang(keepLocalCode2(nextCustomProgress,latestRef.current.customProgress||{}),latestRef.current.customProgress||{});
      const nextTech:TechProgress={};
      for(const r of (tp?.data||[])){ const n=Number(r.revision_count)||0; nextTech[techKey(r.subject,r.question_id)]={subject:r.subject,question_id:r.question_id,revision_count:n,completed:n>=MAX_REVISIONS,bookmarked:!!r.bookmarked,notes:r.notes||'',revised_at:r.revised_at,updated_at:r.updated_at,rev_started_on:r.rev_started_on||null,rev_archived:!!r.rev_archived}; }
      const prevCustom:TechCustom=latestRef.current.techCustom||EMPTY_TECH_CUSTOM;
      const nextTechCustom:TechCustom={     // (a table that is not created yet just keeps what this device already has)
        courses:tcourses?.error?prevCustom.courses:(tcourses?.data||[]),
        categories:tcats?.error?prevCustom.categories:(tcats?.data||[]),
        questions:tqs?.error?prevCustom.questions:(tqs?.data||[]),
      };
      const mTech=keepLocalTech(nextTech,latestRef.current.techProgress||{});   // (a missing table just gives no rows — local changes are kept and synced later)
      const mTracker=mergeTracker(qtr?.error?{}:Object.fromEntries((qtr?.data||[]).map((r:any)=>[r.qkey,toTrackerRow(r)])),trackerRef.current);   // (a table that is not created yet keeps what this device has)
      const mOverrides:Record<string,QOverride>=qov?.error?overridesRef.current:Object.fromEntries((qov?.data||[]).map((r:any)=>[r.qkey,{qkey:r.qkey,title:r.title||'',description:r.description||'',hint:r.hint||'',examples:Array.isArray(r.examples)?r.examples:[],updated_at:r.updated_at}]));
      const oldTech=Object.keys(mTracker).filter(k=>k.startsWith('tech:'));   // Technical Round questions no longer use the Revision page: remove the old rows for good
      if(oldTech.length){ for(const k of oldTech) delete mTracker[k]; supa!.from('question_tracker').delete().eq('user_id',uid).in('qkey',oldTech).then(()=>{},()=>{}); }
      const name=profile.data?.display_name||displayName;
      if(profile.data && Object.prototype.hasOwnProperty.call(profile.data,'heatmap_start')){
        const hv=(profile.data as any).heatmap_start||null; setHeatPref(hv);
        try{ if(hv) localStorage.setItem('dph_heatstart_'+uid,hv); else localStorage.removeItem('dph_heatstart_'+uid); }catch{}
      }
      hydrated.current=true;
      setDisplayName(name);
      setProgress(mProgress); setPlacementProgress(mPlacement); setActivity(nextActivity); setPlacementActivity(nextPlacementActivity); setNotes(nextNotes); setCustom(nextCustom); setCustomProgress(mCustom); techRef.current=mTech; setTechProgress(mTech); setTechCustom(nextTechCustom); trackerRef.current=mTracker; setTracker(mTracker); overridesRef.current=mOverrides; setOverrides(mOverrides);
      saveCache(uid,{displayName:name,progress:mProgress,placementProgress:mPlacement,activity:nextActivity,placementActivity:nextPlacementActivity,notes:nextNotes,custom:nextCustom,customProgress:mCustom,techProgress:mTech,techCustom:nextTechCustom,tracker:mTracker,overrides:mOverrides});
    }catch(e){
      ok=false;
      // No connection: keep what is on screen. Only when nothing is on screen yet
      // (first paint) restore the saved copy. The saved copy is never overwritten here.
      if(!hydrated.current){
        const cached=loadCache(uid);
        if(cached){ applyCache(cached); hydrated.current=true; if(!opts?.silent){ setNotice('Offline — showing your last synced data'); setTimeout(()=>setNotice(''),2000); } }
      }
    }
    if(!opts?.silent) setLoading(false);
    return ok;
  }

  function nextThought(){ setThoughtIdx(pickThoughtIndex()); setThoughtCopied(false); }
  async function copyThought(){
    const t=THOUGHTS[thoughtIdx]; if(!t) return;
    try{ await navigator.clipboard.writeText(t); setThoughtCopied(true); setTimeout(()=>setThoughtCopied(false),1600); }
    catch{ setNotice('Could not copy'); setTimeout(()=>setNotice(''),1500); }
  }

  // ---- Change display name (Settings) ----
  async function saveDisplayName(raw:string):Promise<string|null>{
    const name=raw.trim().replace(/\s+/g,' ');
    if(!name) return 'Name cannot be empty';
    if(name.length>40) return 'Name can be at most 40 characters';
    const uid=session?.user?.id; if(!uid || !supa) return 'Please log in again';
    setDisplayName(name);
    const row={id:uid,display_name:name,avatar_initials:name.slice(0,2).toUpperCase()};
    const {error}=await supa.from('profiles').upsert(row);
    if(error){
      if(isOfflineError(error)){ queueWrite(uid,'profiles',row); setNotice('Name saved on this device — it will sync when you are online'); setTimeout(()=>setNotice(''),2200); return null; }
      setNotice(error.message); return error.message;
    }
    setNotice('Name updated'); setTimeout(()=>setNotice(''),1500);
    return null;
  }

  // ---- "Save for offline" button: push pending changes, pull the latest data, make sure the editor files are cached ----
  async function refreshOfflineStatus(){
    const uid=sessionRef.current?.user?.id; if(!uid) return;
    const editor=await editorFilesCached();
    setOfflineStatus({data:!!loadCache(uid),editor,pending:loadOutbox(uid).length,savedAt:localStorage.getItem('dph_offline_saved_at')});
  }
  async function saveForOffline(){
    const uid=session?.user?.id; if(!uid || savingOffline) return;
    if(!navigator.onLine){ setNotice('Connect to the internet first, then tap Save for offline'); setTimeout(()=>setNotice(''),2500); return; }
    setSavingOffline(true);
    try{
      await flushOutbox(uid);
      const ok=await load(uid,{silent:true});
      if(!ok){ setNotice('Could not reach the server — try again'); setTimeout(()=>setNotice(''),2500); return; }
      await warmUpEditor(true);
      await warmUpPython();
      localStorage.setItem('dph_offline_saved_at',new Date().toISOString());
      setNotice('Saved for offline ✓'); setTimeout(()=>setNotice(''),1800);
    } finally { setSavingOffline(false); await refreshOfflineStatus(); }
  }

  async function toggleStatus(type:'dsa'|'placement'|'custom',id:string,key:'solved'|'hint_used'|'solution_seen'){
    if(!session){setNotice('Connect Supabase + login to persist progress.'); return;}
    touchQuestion(REV.qkeyFor(type,id));   // a solve / hint / solution action is first activity too
    const source=type==='dsa'?progress:type==='placement'?placementProgress:customProgress;
    const old=source[id]||{question_id:id,solved:false,hint_used:false,solution_seen:false,solved_at:null,last_viewed_at:null};
    const col=key==='solved'?'solved':key;
    const next=!Boolean((old as any)[col]);
    let solved=old.solved,hint_used=old.hint_used,solution_seen=old.solution_seen;
    if(key==='solved'){solved=next;if(next){hint_used=false;solution_seen=false;}}
    if(key==='hint_used'){hint_used=next;if(next)solution_seen=false;}
    if(key==='solution_seen'){solution_seen=next;if(next)hint_used=false;}
    const now=new Date().toISOString();
    const row={user_id:session.user.id,question_id:type==='custom'?id:Number(id),solved,hint_used,solution_seen,solved_at:key==='solved'?(next?now:null):old.solved_at,last_viewed_at:now};
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    patchProgress(type,id,{solved:row.solved,hint_used:row.hint_used,solution_seen:row.solution_seen,solved_at:row.solved_at,last_viewed_at:row.last_viewed_at});
    const {error}=await supa!.from(table).upsert(row);
    if(error){
      if(isOfflineError(error)){ queueWrite(session.user.id,table,row); }
      else { setNotice(error.message); return; }
    }
    if(key==='solved') await syncActivity(type, old.solved, next, old.solved_at);
    setNotice(next?'Updated':'Updated'); setTimeout(()=>setNotice(''),1400);
  }
  async function markSolved(type:'dsa'|'placement'|'custom',id:string,code?:string){
    if(!session) return;
    touchQuestion(REV.qkeyFor(type,id));
    const source=type==='dsa'?progress:type==='placement'?placementProgress:customProgress;
    const old=source[id]||{question_id:id,solved:false,hint_used:false,solution_seen:false,solved_at:null,last_viewed_at:null};
    const now=new Date().toISOString();
    if(old.solved && code===undefined) return;
    const row:any={user_id:session.user.id,question_id:type==='custom'?id:Number(id),solved:true,hint_used:false,solution_seen:false,solved_at:old.solved_at||now,last_viewed_at:now};
    if(code!==undefined && code.trim()!==''){ row.code=code; row.code_updated_at=now; }
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    patchProgress(type,id,{solved:true,hint_used:false,solution_seen:false,solved_at:row.solved_at,last_viewed_at:now,...(row.code!==undefined?{code:row.code,code_updated_at:row.code_updated_at}:{})});
    let {error}=await supa!.from(table).upsert(row);
    if(error && row.code!==undefined && /code/i.test(error.message||'')){
      // code columns missing in DB (schema not updated yet) — still save the solved status
      const {code:_c,code_updated_at:_t,...rest}=row; ({error}=await supa!.from(table).upsert(rest));
      if(!error){ setNotice('Solved saved — run the new SQL to also sync code'); }
    }
    if(error){ if(isOfflineError(error)) queueWrite(session.user.id,table,row); else setNotice(error.message); }
    if(!old.solved) await syncActivity(type, old.solved, true, old.solved_at);
  }
  async function saveCode(type:'dsa'|'placement'|'custom',id:string,code:string){
    if(!session || !code || !code.trim()) return;
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    const now=new Date().toISOString();
    const source=type==='dsa'?progress:type==='placement'?placementProgress:customProgress;
    const old=source[id]||{question_id:id,solved:false,hint_used:false,solution_seen:false,solved_at:null,last_viewed_at:null};
    const row:any={user_id:session.user.id,question_id:type==='custom'?id:Number(id),code,code_updated_at:now};
    patchProgress(type,id,{code,code_updated_at:now});
    const {error}=await supa!.from(table).upsert(row);
    if(error){ if(isOfflineError(error)) queueWrite(session.user.id,table,row); }
  }
  // Merge fields into the latest state of one question. Always based on the newest state (never a captured copy),
  // so a delayed autosave or a status toggle can never wipe another field (solved, code, Method 2 tick...).
  function patchProgress(type:'dsa'|'placement'|'custom',id:string,fields:Record<string,any>){
    const base:any={question_id:id,solved:false,hint_used:false,solution_seen:false,solved_at:null,last_viewed_at:null};
    const upd=(v:any)=>({...v,[id]:{...(v[id]||base),question_id:id,...fields}});
    if(type==='dsa') setProgress(upd); else if(type==='placement') setPlacementProgress(upd); else setCustomProgress(upd);
  }

  // ---- Method 2 (alternative solution) persistence: independent of Method 1's code / solved status ----
  async function saveCode2(type:'dsa'|'placement'|'custom',id:string,code:string,opts?:{clear?:boolean}){
    if(!session) return;
    const clear=!!opts?.clear;
    if(!clear && (!code || !code.trim())) return;          // never overwrite a saved solution with an empty one by accident
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    const now=new Date().toISOString();
    const source=type==='dsa'?progress:type==='placement'?placementProgress:customProgress;
    const old:any=source[id]||{question_id:id,solved:false,hint_used:false,solution_seen:false,solved_at:null,last_viewed_at:null};
    const row:any={user_id:session.user.id,question_id:type==='custom'?id:Number(id),code2:clear?'':code,code2_updated_at:now};
    if(clear){ row.code2_passed_hash=null; row.code2_passed_at=null; }
    patchProgress(type,id,{code2:row.code2,code2_updated_at:now,...(clear?{code2_passed_hash:null,code2_passed_at:null}:{})});
    const {error}=await supa!.from(table).upsert(row);
    if(error && isOfflineError(error)) queueWrite(session.user.id,table,row);
  }
  async function markMethod2Passed(type:'dsa'|'placement'|'custom',id:string,code:string){
    if(!session) return;
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    const now=new Date().toISOString();
    const source=type==='dsa'?progress:type==='placement'?placementProgress:customProgress;
    const old:any=source[id]||{question_id:id,solved:false,hint_used:false,solution_seen:false,solved_at:null,last_viewed_at:null};
    const row:any={user_id:session.user.id,question_id:type==='custom'?id:Number(id),code2:code,code2_updated_at:now,code2_passed_hash:hashCode(code),code2_passed_at:now};
    patchProgress(type,id,{code2:code,code2_updated_at:now,code2_passed_hash:row.code2_passed_hash,code2_passed_at:now});
    const {error}=await supa!.from(table).upsert(row);
    if(error){ if(isOfflineError(error)) queueWrite(session.user.id,table,row); else { setNotice('Method 2 saved on this device — run the new SQL to sync it'); setTimeout(()=>setNotice(''),2500); } }
  }

  // ---- Java / Python persistence: own columns per language, so JavaScript Method 1 / Method 2 are never touched ----
  async function saveLangCode(type:'dsa'|'placement'|'custom',id:string,lang:ExtraLang,code:string,opts?:{clear?:boolean}){
    if(!session) return;
    const clear=!!opts?.clear; const c=LANG_COLS[lang];
    if(!clear && (!code || !code.trim())) return;          // never overwrite a saved solution with an empty one by accident
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    const now=new Date().toISOString();
    const row:any={user_id:session.user.id,question_id:type==='custom'?id:Number(id),[c.code]:clear?'':code,[c.ts]:now};
    if(clear){ row[c.hash]=null; row[c.at]=null; }
    patchProgress(type,id,{[c.code]:row[c.code],[c.ts]:now,...(clear?{[c.hash]:null,[c.at]:null}:{})});
    const {error}=await supa!.from(table).upsert(row);
    if(error && isOfflineError(error)) queueWrite(session.user.id,table,row);
  }
  async function markLangSubmitted(type:'dsa'|'placement'|'custom',id:string,lang:ExtraLang,code:string){
    if(!session) return;
    const c=LANG_COLS[lang];
    const table=type==='dsa'?'dsa_progress':type==='placement'?'placement_progress':'custom_question_progress';
    const now=new Date().toISOString();
    const row:any={user_id:session.user.id,question_id:type==='custom'?id:Number(id),[c.code]:code,[c.ts]:now,[c.hash]:hashCode(code),[c.at]:now};
    patchProgress(type,id,{[c.code]:code,[c.ts]:now,[c.hash]:row[c.hash],[c.at]:now});
    const {error}=await supa!.from(table).upsert(row);
    if(error){ if(isOfflineError(error)) queueWrite(session.user.id,table,row); else { setNotice(`${LANG_LABEL[lang]} Method saved on this device — run the new SQL to sync it`); setTimeout(()=>setNotice(''),2500); } }
  }

  // ---- Technical Round: revisions, bookmarks and notes. One row per user + subject + question, saved with upsert ----
  function techWrite(subject:TechSubjectKey,id:number,patch:{revision_count?:number;bookmarked?:boolean;notes?:string;rev_started_on?:string|null;rev_archived?:boolean}){
    const uid=session?.user?.id; if(!uid||!supa) return;
    const key=techKey(subject,id); const now=new Date().toISOString();
    const prev=techRef.current[key]||EMPTY_TECH_ROW(subject,id);
    patch={...patch};
    if((patch.revision_count||0)>0){   // a revision tick adds the question to Technical Revision (and brings it back from the Archive)
      if(!prev.rev_started_on&&patch.rev_started_on===undefined) patch.rev_started_on=REV.localDateStr(new Date());
      if(prev.rev_archived&&patch.rev_archived===undefined) patch.rev_archived=false;
    }
    const next:TechRow={...prev,...patch,updated_at:now};
    const row:any={user_id:uid,subject,question_id:id,updated_at:now,...patch};   // (completed is derived by the database from revision_count)
    if(patch.revision_count!==undefined){
      next.completed=patch.revision_count>=MAX_REVISIONS;
      next.revised_at=patch.revision_count>0?now:null; row.revised_at=next.revised_at;
    }
    techRef.current={...techRef.current,[key]:next};   // synchronous, so quick repeated clicks always build on the latest count
    setTechProgress(techRef.current);
    const send=async()=>{
      let {error}=await supa!.from('technical_progress').upsert(row,{onConflict:'user_id,subject,question_id'});
      if(error && /rev_started_on|rev_archived/i.test(error.message||'')){   // the v38 columns are not created yet: still save the revision itself
        const {rev_started_on:_s,rev_archived:_a,...rest}=row; ({error}=await supa!.from('technical_progress').upsert(rest,{onConflict:'user_id,subject,question_id'}));
        if(!error){ setNotice('Saved — run the new SQL (supabase/schema.sql) to keep the Technical Revision dates and archive'); setTimeout(()=>setNotice(''),3200); }
      }
      if(error){
        queueWrite(uid,'technical_progress',row);    // kept on this device and retried until it is saved
        if(!isOfflineError(error)){ setNotice(/technical_progress/i.test(error.message)?'Technical Round is saved on this device — run the new SQL (supabase/schema.sql) to sync it':error.message); setTimeout(()=>setNotice(''),3200); }
      }
    };
    techChain.current[key]=(techChain.current[key]||Promise.resolve()).then(send,send);   // writes for one question go out in order
  }
  const techHandlers={
    // Technical Round revisions are saved ONLY here (technical_progress.revision_count); they are not part of the Revision page.
    onRevise:(subject:TechSubjectKey,id:number)=>{ const cur=techRef.current[techKey(subject,id)]?.revision_count||0; if(cur>=MAX_REVISIONS) return; techWrite(subject,id,{revision_count:cur+1}); },
    onResetRevisions:(subject:TechSubjectKey,id:number)=>techWrite(subject,id,{revision_count:0}),
    onAddRevision:(subject:TechSubjectKey,id:number)=>techWrite(subject,id,{rev_started_on:REV.localDateStr(new Date()),rev_archived:false}),
    onArchiveRevision:(subject:TechSubjectKey,id:number,archived:boolean)=>techWrite(subject,id,{rev_archived:archived}),
    onRemoveRevision:(subject:TechSubjectKey,id:number)=>techWrite(subject,id,{revision_count:0,rev_started_on:null,rev_archived:false}),   // out of Technical Revision, back to 0
    onBookmark:(subject:TechSubjectKey,id:number)=>techWrite(subject,id,{bookmarked:!techRef.current[techKey(subject,id)]?.bookmarked}),
    onSaveNotes:(subject:TechSubjectKey,id:number,text:string)=>techWrite(subject,id,{notes:text}),
  };

  // ---- Editing a built-in question: saved per user in question_overrides; "reset" removes it ----
  async function saveOverride(v:QOverride):Promise<string|null>{
    const uid=sessionRef.current?.user?.id; if(!uid||!supa) return 'Please sign in first.';
    const row:QOverride={...v,updated_at:new Date().toISOString()};
    overridesRef.current={...overridesRef.current,[v.qkey]:row}; setOverrides(overridesRef.current);   // shown immediately
    const db={user_id:uid,...row};
    const {error}=await supa.from('question_overrides').upsert(db,{onConflict:'user_id,qkey'});
    if(error){
      if(isOfflineError(error)){ queueWrite(uid,'question_overrides',db); return null; }
      return /question_overrides/i.test(error.message)?'Saved on this screen only — run the new SQL (supabase/schema.sql) in Supabase so it is kept permanently':error.message;
    }
    return null;
  }
  async function resetOverride(qkey:string):Promise<string|null>{
    const uid=sessionRef.current?.user?.id; if(!uid||!supa) return 'Please sign in first.';
    const {[qkey]:_gone,...rest}=overridesRef.current; overridesRef.current=rest; setOverrides(rest);
    const {error}=await supa.from('question_overrides').delete().eq('user_id',uid).eq('qkey',qkey);
    return error&&!isOfflineError(error)?error.message:null;
  }
  // ---- Smart Revision & Question Tracking ----------------------------------------------------------------------------
  // The tracker row (first activity, fixed Day 5/10/15 schedule, 3 independent ticks) is created ONCE, on the first activity.
  // Solved / hint / solution state is read from the existing progress records, so every screen shows the same thing.
  function metaForKey(qkey:string):REV.RowMeta|null{
    const k=REV.parseQKey(qkey); if(!k) return null;
    if(k.kind==='dsa'){ const q=dsa.find(x=>String(x.id)===k.id); return q?{module:'DSA',title:q.title,category:q.section}:null; }
    if(k.kind==='placement'){ const q=placement.find(x=>String(x.id)===k.id); return q?{module:'Placement',title:q.title,category:q.topic}:null; }
    if(k.kind==='custom'){ const q=custom.find(x=>x.id===k.id); return q?{module:q.kind==='covered'?'Covered Questions':'My Questions',title:q.title,category:q.topic||''}:null; }
    const sub=techSubjects?.find(x=>x.key===k.subject); const q=sub?.categories.flatMap(c=>c.questions).find(x=>x.id===k.id);
    return q&&sub?{module:'Technical Round',title:q.question,category:`${sub.name} · ${q.category}`}:null;
  }
  function commitTracker(row:TrackerRow,isNew:boolean){
    const uid=sessionRef.current?.user?.id; if(!uid||!supa) return;
    trackerRef.current={...trackerRef.current,[row.qkey]:row}; setTracker(trackerRef.current);
    const dbRow:any={user_id:uid,qkey:row.qkey,module:row.module,title:row.title,category:row.category,first_seen_at:row.first_seen_at,rev1_due:row.rev1_due,rev2_due:row.rev2_due,rev3_due:row.rev3_due,rev1_done_at:row.rev1_done_at,rev2_done_at:row.rev2_done_at,rev3_done_at:row.rev3_done_at,rev1_mode:row.rev1_mode,rev2_mode:row.rev2_mode,rev3_mode:row.rev3_mode,attempted_at:row.attempted_at,archived_at:row.archived_at,updated_at:row.updated_at};
    const send=async()=>{
      // a brand-new row never overwrites one that already exists (another device); the database also refuses to move an existing schedule
      let {error}=await supa!.from('question_tracker').upsert(dbRow,{onConflict:'user_id,qkey',ignoreDuplicates:isNew});
      if(error && /rev\d_mode|attempted_at|archived_at/i.test(error.message||'')){   // the v32 / v33 / v39 columns are not created yet: still save the ticks themselves
        const {rev1_mode:_a,rev2_mode:_b,rev3_mode:_c,attempted_at:_d,archived_at:_e,...rest}=dbRow; ({error}=await supa!.from('question_tracker').upsert(rest,{onConflict:'user_id,qkey',ignoreDuplicates:isNew}));
        if(!error){ setNotice('Revisions saved — run the new SQL (supabase/schema.sql) to also keep how each revision went'); setTimeout(()=>setNotice(''),3200); }
      }
      if(error){
        queueWrite(uid,'question_tracker',dbRow);
        if(!isOfflineError(error)){ setNotice(/question_tracker/i.test(error.message)?'Revision tracking is saved on this device — run the new SQL (supabase/schema.sql) to sync it':error.message); setTimeout(()=>setNotice(''),3200); }
      }
    };
    trackerChain.current[row.qkey]=(trackerChain.current[row.qkey]||Promise.resolve()).then(send,send);   // writes for one question go out in order
  }
  function touchQuestion(qkey:string):TrackerRow|null{
    if(!sessionRef.current?.user?.id||!supa) return null;
    if(qkey.startsWith('tech:')) return null;   // Technical Round revisions live only in technical_progress.revision_count
    const existing=trackerRef.current[qkey]; if(existing) return existing;
    const meta=metaForKey(qkey); if(!meta) return null;
    const k=REV.parseQKey(qkey); const legacy=k&&k.kind==='tech'?(techRef.current[techKey(k.subject,k.id)]?.revision_count||0):0;
    const row=REV.newTrackerRow(qkey,meta,new Date(),legacy);
    commitTracker(row,true);
    return row;
  }
  // "Seen" (red) is shown only after a real attempt: Run code or Submit. Just opening a question does not count.
  function markAttempted(qkey:string){
    const row=trackerRef.current[qkey]||touchQuestion(qkey); if(!row||row.attempted_at) return;
    commitTracker({...row,attempted_at:new Date().toISOString(),updated_at:new Date().toISOString()},false);
  }
  function setTick(qkey:string,n:RevNo,done:boolean,mode?:REV.RevMode|null){
    if(!sessionRef.current?.user?.id){ setNotice('Login to save revisions'); setTimeout(()=>setNotice(''),1800); return; }
    const tk=REV.parseQKey(qkey);
    if(tk&&tk.kind==='tech'){   // Technical Round: plain 1 → 2 → 3 count in technical_progress.revision_count
      const cur=techRef.current[techKey(tk.subject,tk.id)]?.revision_count||0;
      if(done){ if(n===cur+1) techWrite(tk.subject,tk.id,{revision_count:n}); else if(n>cur+1){ setNotice(`Complete the ${n===2?'1st':'2nd'} revision first`); setTimeout(()=>setNotice(''),1800); } }
      else if(n===cur) techWrite(tk.subject,tk.id,{revision_count:n-1});
      else if(n<cur){ setNotice(`Take back the ${n===1?'2nd':'3rd'} revision first`); setTimeout(()=>setNotice(''),1800); }
      return;
    }
    const row=trackerRef.current[qkey]||touchQuestion(qkey); if(!row) return;
    let next=REV.withTick(row,n,done,new Date(),mode);
    if(next!==row&&done&&row.archived_at) next={...next,archived_at:null};   // a new tick brings an archived question back
    if(next===row){   // the order rule: 1st → 2nd → 3rd
      if(done!==!!REV.doneAtOf(row,n)){ setNotice(done?`Complete the ${n===2?'1st':'2nd'} revision first`:`Take back the ${n===1?'2nd':'3rd'} revision first`); setTimeout(()=>setNotice(''),1800); }
      return;
    }
    commitTracker(next,false);
    const k=REV.parseQKey(qkey);
    if(k&&k.kind==='tech') techWrite(k.subject,k.id,{revision_count:REV.doneCount(next)});
  }
  async function dropTracker(keys:string[]){
    if(!keys.length) return;
    const gone=new Set(keys);
    trackerRef.current=Object.fromEntries(Object.entries(trackerRef.current).filter(([k])=>!gone.has(k))); setTracker(trackerRef.current);
    const uid=sessionRef.current?.user?.id; if(uid&&supa) await supa.from('question_tracker').delete().eq('user_id',uid).in('qkey',keys);
  }
  function openQKey(qkey:string){
    const k=REV.parseQKey(qkey); if(!k) return;
    if(k.kind==='tech'){ openTechQuestion(k.subject,k.id); return; }
    setNotesOpen(false); setSelected(null); setEditorSel({type:k.kind,id:k.id});   // opens the question straight in the Code Editor
  }
  // opening a question anywhere (detail drawer, code editor, Technical Round page) is the first activity
  useEffect(()=>{ if(selected&&session) touchQuestion(REV.qkeyFor(selected.type,selected.id)); },[selected?.type,selected?.id,session?.user?.id,custom.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(editorSel&&session) touchQuestion(REV.qkeyFor(editorSel.type,editorSel.id)); },[editorSel?.type,editorSel?.id,session?.user?.id,custom.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  // original (built-in) values of a question, so the edit form can show them and "reset" knows what to go back to
  function builtinEditProps(sel:{type:'dsa'|'placement';id:string}){
    const raw=(sel.type==='dsa'?dsaQuestions:placementQuestions) as any[]; const q=raw.find(x=>String(x.id)===sel.id)||{};
    const tcs=(sel.type==='dsa'?DSA_TESTCASES:PLACEMENT_TESTCASES)[Number(sel.id)]||[];
    const orig={title:String(q.title||''),description:String((sel.type==='dsa'?DSA_DESCRIPTIONS:PLACEMENT_DESCRIPTIONS)[Number(sel.id)]||''),hint:hintsFor(q)[0]||'',examples:tcs.slice(0,3).map(ex=>({input:JSON.stringify(ex.input),output:JSON.stringify(ex.expected)}))};
    const qkey=REV.qkeyFor(sel.type,sel.id);
    return {qkey,qnum:sel.id,orig,current:overrides[qkey]};
  }
  const revCtx:RevisionCtx={
    rows:tracker, today,
    rowFor:(qkey)=>{
      const k=REV.parseQKey(qkey);
      if(!(k&&k.kind==='tech')){ const r=tracker[qkey]; if(r) return r; }
      if(k&&k.kind==='tech'){   // revisions made in the Technical Round before the tracker existed: shown as done, scheduled from the next open
        const n=techProgress[techKey(k.subject,k.id)]?.revision_count||0;
        if(n>0) return {qkey,module:'Technical Round',title:'',category:'',first_seen_at:'',rev1_due:'',rev2_due:'',rev3_due:'',rev1_done_at:n>=1?'legacy':null,rev2_done_at:n>=2?'legacy':null,rev3_done_at:n>=3?'legacy':null,rev1_mode:null,rev2_mode:null,rev3_mode:null,attempted_at:null,archived_at:null,updated_at:''};
      }
      return undefined;
    },
    progressOf:(qkey)=>{ const k=REV.parseQKey(qkey); if(!k||k.kind==='tech') return undefined; return (k.kind==='dsa'?progress:k.kind==='placement'?placementProgress:customProgress)[k.id]; },
    hasProgress:(qkey)=>REV.parseQKey(qkey)?.kind!=='tech',
    tick:setTick,
    clear:(keys)=>{ dropTracker(keys); },
    archive:(keys,archived)=>{ const now=new Date().toISOString(); for(const k of keys){ const r=trackerRef.current[k]; if(r) commitTracker({...r,archived_at:archived?now:null,updated_at:now},false); } },
    open:openQKey,
    resolve:((qkey,row)=>{
      const m=metaForKey(qkey); if(m) return {title:m.title,category:m.category};
      const k=REV.parseQKey(qkey); if(!k) return null;
      if(k.kind==='custom') return null;                                // deleted question
      if(k.kind==='tech') return techSubjects?null:{title:row.title,category:row.category};   // data not loaded yet → use the saved name; loaded and missing → deleted
      return {title:row.title,category:row.category};
    }) as Resolver,
  };

  // ---- Technical Round: the student's own courses, categories and questions. Each function returns an error message, or null when it worked. ----
  const newTechId=(prefix:string)=>prefix+'_'+Array.from(crypto.getRandomValues(new Uint8Array(8))).map(b=>b.toString(36).padStart(2,'0')).join('').slice(0,12);
  const manageError=(error:any):string=>{
    const m=String(error?.message||'');
    if(isOfflineError(error)) return 'You appear to be offline. Connect to the internet to create, edit or delete courses, categories and questions.';
    if(/technical_(courses|categories|questions)/i.test(m)) return 'Custom courses need the new database tables — run supabase/schema.sql in Supabase first.';
    if(error?.code==='23505') return 'That ID is already used here. Choose a different ID.';
    return m||'Something went wrong. Please try again.';
  };
  const techManage:TechManage={
    async saveCourse(v){
      const uid=session?.user?.id; if(!uid||!supa) return 'Please sign in first.';
      const now=new Date().toISOString();
      if(v.id){
        const {error}=await supa.from('technical_courses').update({name:v.name,description:v.description,icon:v.icon,updated_at:now}).eq('user_id',uid).eq('id',v.id);
        if(error) return manageError(error);
        setTechCustom(c=>({...c,courses:c.courses.map(x=>x.id===v.id?{...x,name:v.name,description:v.description,icon:v.icon}:x)}));
      } else {
        const row={id:newTechId('c'),name:v.name,description:v.description,icon:v.icon,created_at:now};
        const {error}=await supa.from('technical_courses').insert({user_id:uid,...row,updated_at:now});
        if(error) return manageError(error);
        setTechCustom(c=>({...c,courses:[...c.courses,row]}));
      }
      return null;
    },
    async deleteCourse(id){
      const uid=session?.user?.id; if(!uid||!supa) return 'Please sign in first.';
      for(const table of ['technical_progress','technical_questions','technical_categories']){
        const {error}=await supa.from(table).delete().eq('user_id',uid).eq('subject',id);
        if(error) return manageError(error);
      }
      const {error}=await supa.from('technical_courses').delete().eq('user_id',uid).eq('id',id);
      if(error) return manageError(error);
      techRef.current=Object.fromEntries(Object.entries(techRef.current).filter(([,r])=>r.subject!==id)); setTechProgress(techRef.current);
      await dropTracker(Object.keys(trackerRef.current).filter(k=>k.startsWith(`tech:${id}:`)));
      setTechCustom(c=>({courses:c.courses.filter(x=>x.id!==id),categories:c.categories.filter(x=>x.subject!==id),questions:c.questions.filter(x=>x.subject!==id)}));
      return null;
    },
    async saveCategory(v){
      const uid=session?.user?.id; if(!uid||!supa) return 'Please sign in first.';
      const now=new Date().toISOString();
      if(v.id){
        const {error}=await supa.from('technical_categories').update({name:v.name,updated_at:now}).eq('user_id',uid).eq('id',v.id);
        if(error) return manageError(error);
        setTechCustom(c=>({...c,categories:c.categories.map(x=>x.id===v.id?{...x,name:v.name}:x)}));
      } else {
        const row={id:newTechId('k'),subject:v.subject,name:v.name,created_at:now};
        const {error}=await supa.from('technical_categories').insert({user_id:uid,...row,updated_at:now});
        if(error) return manageError(error);
        setTechCustom(c=>({...c,categories:[...c.categories,row]}));
      }
      return null;
    },
    async deleteCategory(id){
      const uid=session?.user?.id; if(!uid||!supa) return 'Please sign in first.';
      const qs=techCustom.questions.filter(q=>q.category_id===id);
      for(const sub of Array.from(new Set(qs.map(q=>q.subject)))){
        const ids=qs.filter(q=>q.subject===sub).map(q=>q.question_id);
        const {error}=await supa.from('technical_progress').delete().eq('user_id',uid).eq('subject',sub).in('question_id',ids);
        if(error) return manageError(error);
      }
      const {error}=await supa.from('technical_categories').delete().eq('user_id',uid).eq('id',id);   // its questions go with it (database cascade)
      if(error) return manageError(error);
      await dropTracker(qs.map(q=>REV.techQKey(q.subject,q.question_id)));
      const gone=new Set(qs.map(q=>techKey(q.subject,q.question_id)));
      techRef.current=Object.fromEntries(Object.entries(techRef.current).filter(([k])=>!gone.has(k))); setTechProgress(techRef.current);
      setTechCustom(c=>({...c,categories:c.categories.filter(x=>x.id!==id),questions:c.questions.filter(x=>x.category_id!==id)}));
      return null;
    },
    async saveQuestion(v){
      const uid=session?.user?.id; if(!uid||!supa) return 'Please sign in first.';
      const now=new Date().toISOString();
      const fields={subcategory:v.subcategory||null,question:v.question,english:v.english,hinglish:v.hinglish,code_language:v.code_snippet?(v.code_language||null):null,code_snippet:v.code_snippet||null};
      if(v.isNew){
        const row={subject:v.subject,question_id:v.question_id,category_id:v.category_id,builtin_category:v.builtin_category,...fields,created_at:now};
        const {error}=await supa.from('technical_questions').insert({user_id:uid,...row,updated_at:now});
        if(error) return manageError(error);
        setTechCustom(c=>({...c,questions:[...c.questions,row]}));
      } else {
        const {error}=await supa.from('technical_questions').update({...fields,updated_at:now}).eq('user_id',uid).eq('subject',v.subject).eq('question_id',v.question_id);
        if(error) return manageError(error);
        setTechCustom(c=>({...c,questions:c.questions.map(q=>q.subject===v.subject&&q.question_id===v.question_id?{...q,...fields}:q)}));
      }
      return null;
    },
    async deleteQuestion(subject,questionId){
      const uid=session?.user?.id; if(!uid||!supa) return 'Please sign in first.';
      let r=await supa.from('technical_progress').delete().eq('user_id',uid).eq('subject',subject).eq('question_id',questionId);
      if(r.error) return manageError(r.error);
      r=await supa.from('technical_questions').delete().eq('user_id',uid).eq('subject',subject).eq('question_id',questionId);
      if(r.error) return manageError(r.error);
      await dropTracker([REV.techQKey(subject,questionId)]);
      const k=techKey(subject,questionId);
      techRef.current=Object.fromEntries(Object.entries(techRef.current).filter(([key])=>key!==k)); setTechProgress(techRef.current);
      setTechCustom(c=>({...c,questions:c.questions.filter(q=>!(q.subject===subject&&q.question_id===questionId))}));
      return null;
    },
  };
  // the built-in question data (the JSON files) is loaded the first time a page that needs it is opened
  useEffect(()=>{
    if(techData) return;
    if(module==='technical'||module==='progress'||module==='notes'||module==='techrevision'){ import('@/lib/technicalRound').then(m=>setTechData(m.TECH_SUBJECTS)).catch(()=>{}); }
  },[module,techData]);
  function openTechQuestion(subject:TechSubjectKey,id:number){
    const q=techSubjects?.find(s=>s.key===subject)?.categories.flatMap(c=>c.questions).find(x=>x.id===id);
    setTechView({subject,category:q?q.categoryKey:null}); setTechOpen({subject,id}); setModule('technical');
  }
  async function syncActivity(type:'dsa'|'placement'|'custom',oldSolved:boolean,newSolved:boolean,oldSolvedAt:string|null){
    if(type==='custom' || oldSolved===newSolved) return;
    const table=type==='dsa'?'activity_log':'placement_activity';
    const field=type==='dsa'?'dsa_solved_count':'placement_solved_count';
    const targetDate=newSolved?format(new Date(),'yyyy-MM-dd'):oldSolvedAt?format(new Date(oldSolvedAt),'yyyy-MM-dd'):format(new Date(),'yyyy-MM-dd');
    const current=type==='dsa'?(activity[targetDate]||0):(placementActivity[targetDate]||0);
    const count=Math.max(0,current+(newSolved?1:-1));
    const row={user_id:session.user.id,date:targetDate,[field]:count};
    if(type==='dsa') setActivity(v=>({...v,[targetDate]:count})); else setPlacementActivity(v=>({...v,[targetDate]:count}));
    const {error}=await supa!.from(table).upsert(row);
    if(error){ if(isOfflineError(error)) queueWrite(session.user.id,table,row); else setNotice(error.message); }
  }
  async function saveNote(type:'dsa'|'placement'|'custom',id:string,text:string){
    if(!session){setNotice('Login required for notes.');return;}
    const table=type==='dsa'?'dsa_notes':type==='placement'?'placement_notes':'custom_question_notes';
    const row={user_id:session.user.id,question_id:type==='custom'?id:Number(id),note_text:text,updated_at:new Date().toISOString()};
    setNotes(v=>({...v,[`${type}-${id}`]:text}));
    const {error}=await supa!.from(table).upsert(row);
    if(error){ if(isOfflineError(error)){ queueWrite(session.user.id,table,row); setNotice('Saved locally — will sync when online'); } else setNotice(error.message); }
    else setNotice('Saved');
    setTimeout(()=>setNotice(''),1400);
  }
  async function logout(){clearLastUser();uidRef.current=null;hydrated.current=false;applyCache({});await supa?.auth.signOut();setSession(null);}

  const dsaSolved=dsa.filter(q=>progress[String(q.id)]?.solved).length;
  const placementSolved=placement.filter(q=>placementProgress[String(q.id)]?.solved).length;
  const customSolved=custom.filter(q=>customProgress[q.id]?.solved).length;
  const dsaStreak=streak(activity); const pStreak=streak(placementActivity);
  const lastDsa=dsa.filter(q=>progress[String(q.id)]?.solved).sort((a,b)=>(progress[String(b.id)].solved_at||'').localeCompare(progress[String(a.id)].solved_at||''))[0];
  const lastPlacement=placement.filter(q=>placementProgress[String(q.id)]?.solved).sort((a,b)=>(placementProgress[String(b.id)].solved_at||'').localeCompare(placementProgress[String(a.id)].solved_at||''))[0];

  const dsaFiltered=useMemo(()=>filterQuestions(dsa,filters,progress,'dsa'),[filters,progress]);
  const pFiltered=useMemo(()=>filterQuestions(placement,placementFilters,placementProgress,'placement'),[placementFilters,placementProgress]);
  // Sr. No. for My Questions: assigned automatically by creation order (oldest = Q1)
  const customNumbered=useMemo(()=>{const order=[...custom].sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));const rank:Record<string,number>={};const n:Record<string,number>={}; order.forEach((c)=>{ const k=c.kind==='covered'?'covered':'custom'; n[k]=(n[k]||0)+1; rank[c.id]=n[k]; });return custom.map(c=>({...c,serial:rank[c.id]}));},[custom]);
  const myList=useMemo(()=>customNumbered.filter(c=>c.kind!=='covered'),[customNumbered]);
  const coveredList=useMemo(()=>customNumbered.filter(c=>c.kind==='covered'),[customNumbered]);
  const cFiltered=useMemo(()=>filterCustom(myList,filters,customProgress),[myList,filters,customProgress]);
  const covFiltered=useMemo(()=>filterCustom(coveredList,filters,customProgress),[coveredList,filters,customProgress]);
  const editorQuestion=editorSel?(editorSel.type==='dsa'?dsa.find(x=>String(x.id)===editorSel.id):editorSel.type==='placement'?placement.find(x=>String(x.id)===editorSel.id):customNumbered.find(x=>x.id===editorSel.id)):null;
  const editorProgress=editorSel?(editorSel.type==='dsa'?progress:editorSel.type==='placement'?placementProgress:customProgress)[editorSel.id]:undefined;

  const dsaChart=sectionChart(dsa,progress,'section'); const pChart=sectionChart(placement,placementProgress,'topic');
  const combinedActivity:Record<string,number>={};Object.keys({...activity,...placementActivity}).forEach(k=>{combinedActivity[k]=(activity[k]||0)+(placementActivity[k]||0)});

  // Heatmap start: a date picked in Settings (profiles.heatmap_start, also kept on this device) or else the account's creation date.
  const [heatPref,setHeatPref]=useState<string|null>(null);
  const [createdAt,setCreatedAt]=useState<string|null>(null);
  useEffect(()=>{
    const uid=session?.user?.id; if(!uid) return;
    try{
      if(session.user.created_at) localStorage.setItem('dph_created_'+uid,session.user.created_at);
      setCreatedAt(session.user.created_at||localStorage.getItem('dph_created_'+uid)||null);
      setHeatPref(localStorage.getItem('dph_heatstart_'+uid)||null);
    }catch{}
  },[session?.user?.id]);
  const firstActive=Object.keys(combinedActivity).filter(k=>combinedActivity[k]>0).sort()[0]||'';
  const created=createdAt&&!isNaN(new Date(createdAt).getTime())?format(startOfDay(new Date(createdAt)),'yyyy-MM-dd'):'';
  const heatStartKey=heatPref||created||firstActive||format(new Date(),'yyyy-MM-dd');   // last two: creation date unknown (offline, first launch)
  const heatStart=useMemo(()=>parseDay(heatStartKey),[heatStartKey]);
  async function saveHeatStart(v:string|null){
    const uid=session?.user?.id; if(!uid||!supa) return;
    setHeatPref(v);
    try{ if(v) localStorage.setItem('dph_heatstart_'+uid,v); else localStorage.removeItem('dph_heatstart_'+uid); }catch{}
    const row={id:uid,heatmap_start:v};
    const {error}=await supa.from('profiles').upsert(row);
    if(error){
      if(isOfflineError(error)) queueWrite(uid,'profiles',row);
      else { setNotice('Start date saved on this device — run the new SQL to sync it'); setTimeout(()=>setNotice(''),2500); }
    }
  }

  const sceneEl=(theme==='universe' && animations)?<UniverseScene paused={!!editorSel}/>:null;
  if(!supa) return <>{sceneEl}<AuthRequired onRefresh={()=>location.reload()}/></>;
  if(!session) return <>{sceneEl}<Login supa={supa}/></>;
  if(loading) return <>{sceneEl}<div className="loading-screen"><div className="spinner"/>Loading your workspace…</div></>;

  function openDetail(type:'dsa'|'placement'|'custom',id:string){setSelected({type,id});}
  const selectedQuestion=selected ? (selected.type==='dsa'?dsa.find(x=>String(x.id)===selected.id):selected.type==='placement'?placement.find(x=>String(x.id)===selected.id):custom.find(x=>x.id===selected.id)) : null;

  return <RevisionProvider value={revCtx}>{sceneEl}<div className={`app-shell${navHidden?' nav-hidden':''}`}>
    <aside className={`sidebar ${mobileOpen?'open':''}`}>
      <div className="brand"><div className="brand-mark"><Sparkles size={17}/></div><div><strong>DSA Progress Hub</strong><small>Placement-ready practice</small></div><button type="button" className="nav-hide" onClick={()=>{setNavHidden(true);setMobileOpen(false)}} aria-label="Hide menu" title="Hide menu"><PanelLeftClose size={17}/></button></div>
      <nav>
        <NavButton active={module==='dashboard'} icon={<Grid2X2 size={18}/>} text="Dashboard" onClick={()=>{setModule('dashboard');setMobileOpen(false)}}/>
        <NavButton active={module==='dsa'} icon={<Target size={18}/>} text="DSA Problems" onClick={()=>{setModule('dsa');setMobileOpen(false)}}/>
        <NavButton active={module==='placement'} icon={<Flame size={18}/>} text="Placement" onClick={()=>{setModule('placement');setMobileOpen(false)}}/>
        <NavButton active={module==='javalab'} icon={<Code2 size={18}/>} text="Java DSA Lab" onClick={()=>{setModule('javalab');setMobileOpen(false)}}/>
        <NavButton active={module==='technical'} icon={<GraduationCap size={18}/>} text="Technical Round" onClick={()=>{setModule('technical');setTechView({subject:null,category:null});setTechOpen(null);setMobileOpen(false)}}/>
        <NavButton active={module==='notes'} icon={<NotebookPen size={18}/>} text="Bookmarks / Notes" onClick={()=>{setModule('notes');setMobileOpen(false)}}/>
        <NavButton active={module==='progress'} icon={<Archive size={18}/>} text="Progress" onClick={()=>{setModule('progress');setMobileOpen(false)}}/>
        <NavButton active={module==='my'} icon={<ClipboardList size={18}/>} text="My Questions" onClick={()=>{setModule('my');setMobileOpen(false)}}/>
        <NavButton active={module==='covered'} icon={<BookCheck size={18}/>} text="Covered Questions" onClick={()=>{setModule('covered');setMobileOpen(false)}}/>
        <NavButton active={module==='revision'} icon={<CalendarClock size={18}/>} text="Revision" onClick={()=>{setModule('revision');setMobileOpen(false)}}/>
        <NavButton active={module==='techrevision'} icon={<BookCheck size={18}/>} text="Technical Revision" onClick={()=>{setModule('techrevision');setMobileOpen(false)}}/>
        <NavButton active={module==='settings'} icon={<Settings size={18}/>} text="Settings" onClick={()=>{setModule('settings');setMobileOpen(false)}}/>
      </nav>
      <div className="sidebar-bottom"><button className="nav-button logout" onClick={logout}><LogOut size={18}/><span>Logout</span></button></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="mobile-menu" onClick={toggleMenu} aria-label="Show / hide menu" title="Show / hide menu"><Menu size={21}/></button><div className="crumb">{module==='dashboard'?'Overview':module==='dsa'?'DSA Problems':module==='placement'?'Placement Preparation':module==='my'?'My Questions':module==='covered'?'Covered Questions':module==='technical'?'Technical Round':module==='progress'?'Progress':module==='notes'?'Bookmarks / Notes':module==='revision'?'Revision':module==='techrevision'?'Technical Revision':module==='javalab'?'Java DSA Lab':'Settings'}</div><div className="topbar-actions">{!online && <span className="offline-badge" title="You're offline — changes are saved locally and will sync automatically"><WifiOff size={13}/> Offline</span>}<span className="user-pill">{session.user.email}</span><div className="theme-menu-wrap"><button className="icon-btn" onClick={()=>setThemeOpen(v=>!v)} title="Appearance"><Palette size={17}/></button>{themeOpen && <ThemeMenu current={theme} onPick={(t)=>{setTheme(t);setThemeOpen(false)}} onClose={()=>setThemeOpen(false)}/>}</div><div className="avatar">{displayName.slice(0,2).toUpperCase()}</div></div></header>
      <div className="content">
        {module==='dashboard' && <Dashboard heatStart={heatStart} displayName={displayName} dsaSolved={dsaSolved} placementSolved={placementSolved} dsaStreak={dsaStreak} placementStreak={pStreak} lastDsa={lastDsa} lastPlacement={lastPlacement} dsaChart={dsaChart} pChart={pChart} combinedActivity={combinedActivity} setModule={setModule} theme={theme} animations={animations} thought={thoughtIdx>=0?THOUGHTS[thoughtIdx]:null} onNextThought={nextThought} onCopyThought={copyThought} thoughtCopied={thoughtCopied}/>}        
        {module==='dsa' && <ProblemPage title="DSA Problems" subtitle="355 curated" questions={dsaFiltered} progress={progress} filters={filters} setFilters={setFilters} type="dsa" onToggle={toggleStatus} onNotes={(id:any)=>{setSelected({type:'dsa',id:String(id)});setNotesOpen(true)}} onDetail={(id:any)=>openDetail('dsa',String(id))} onEditor={(id:any)=>setEditorSel({type:'dsa',id:String(id)})}/>} 
        {module==='placement' && <ProblemPage title="Placement Preparation" subtitle="Unthinkable Solutions LLP • Daffodil Software" badge="281 curated questions" questions={pFiltered} progress={placementProgress} filters={placementFilters} setFilters={setPlacementFilters} type="placement" onToggle={toggleStatus} onNotes={(id:any)=>{setSelected({type:'placement',id:String(id)});setNotesOpen(true)}} onDetail={(id:any)=>openDetail('placement',String(id))} onEditor={(id:any)=>setEditorSel({type:'placement',id:String(id)})}/>} 
        {module==='my' && <ProblemPage title="My Questions" subtitle="Practice and track any additional questions you want to add." badge={`${myList.length} total`} questions={cFiltered} progress={customProgress} filters={filters} setFilters={setFilters} type="custom" onToggle={toggleStatus} onNotes={(id:any)=>{setSelected({type:'custom',id:String(id)});setNotesOpen(true)}} onDetail={(id:any)=>openDetail('custom',String(id))} onEditor={(id:any)=>setEditorSel({type:'custom',id:String(id)})} addQuestion={()=>setAddOpen(true)}/>} 
        {module==='covered' && <ProblemPage title="Covered Questions" subtitle="Questions you have already covered — add them here, practise with the code editor and keep your solutions." eyebrow="COVERED" badge={`${coveredList.length} total`} questions={covFiltered} progress={customProgress} filters={filters} setFilters={setFilters} type="custom" onToggle={toggleStatus} onNotes={(id:any)=>{setSelected({type:'custom',id:String(id)});setNotesOpen(true)}} onDetail={(id:any)=>openDetail('custom',String(id))} onEditor={(id:any)=>setEditorSel({type:'custom',id:String(id)})} addQuestion={()=>setAddCoveredOpen(true)}/>}
        {module==='technical' && <TechnicalRound manage={techManage} subjects={techSubjects} progress={techProgress} view={techView} setView={setTechView} open={techOpen} setOpen={setTechOpen} handlers={techHandlers}/>}
        {module==='notes' && <NotesPage techData={techSubjects} techProgress={techProgress} onOpenTech={openTechQuestion} dsa={dsa} placement={placement} custom={custom} progress={progress} placementProgress={placementProgress} customProgress={customProgress} notes={notes} onOpen={(type:any,id:any)=>{setSelected({type,id:String(id)});setNotesOpen(true)}}/>}
        {module==='progress' && <ProgressPage techData={techSubjects} techProgress={techProgress} dsa={dsa} placement={placement} progress={progress} placementProgress={placementProgress} activity={activity} placementActivity={placementActivity} />}
        {module==='javalab' && <JavaLab supa={supa} userId={session?.user?.id} runJava={runJava} kit={{Editor:MonacoEditor,themeName:MONACO_THEME_MAP[theme]?.name||'dph-sepia',beforeMount:(monaco:any)=>{ Object.values(MONACO_THEME_MAP).forEach(t=>monaco.editor.defineTheme(t.name,{base:t.base,inherit:true,rules:[],colors:t.colors})); }}}/>}
        {module==='revision' && <RevisionPage/>}
        {module==='techrevision' && <TechRevisionPage subjects={techSubjects as any} progress={techProgress as any} onOpen={openTechQuestion} onArchive={(sub:any,id:number,a:boolean)=>techHandlers.onArchiveRevision(sub,id,a)} onRemove={(sub:any,id:number)=>techHandlers.onRemoveRevision(sub,id)}/>}
        {module==='settings' && <SettingsPage heatStart={heatStart} heatIsCustom={!!heatPref} onHeatStart={saveHeatStart} theme={theme} setTheme={setTheme} displayName={displayName} animPref={animPref} reducedMotion={reducedMotion} onAnimChange={changeAnim} onSaveName={saveDisplayName} offlineStatus={offlineStatus} savingOffline={savingOffline} onSaveOffline={saveForOffline}/>}      
      </div>
    </main>
    {notice && <div className="toast"><Zap size={15}/>{notice}</div>}
    {selectedQuestion && !notesOpen && <DetailDrawer selected={selected!} q={selectedQuestion as any} p={selected!.type==='dsa'?progress[selected!.id]:selected!.type==='placement'?placementProgress[selected!.id]:customProgress[selected!.id]} note={notes[`${selected!.type}-${selected!.id}`]||''} onClose={()=>setSelected(null)} onToggle={toggleStatus} onOpenNotes={()=>setNotesOpen(true)} onEdit={selected?.type==='custom'?()=>setEditOpen(true):undefined} ov={overrides[REV.qkeyFor(selected!.type,selected!.id)]} onEditBuiltin={selected&&selected.type!=='custom'?()=>setEditBuiltin({type:selected.type as 'dsa'|'placement',id:selected.id}):undefined}/>}    
    {selectedQuestion && notesOpen && <NotesDrawer selected={selected!} q={selectedQuestion as any} initial={notes[`${selected!.type}-${selected!.id}`]||''} onClose={()=>{setNotesOpen(false);setSelected(null)}} onSave={saveNote}/>}
    {editOpen && selected?.type==='custom' && selectedQuestion && <EditQuestion q={selectedQuestion as CustomQuestion} onClose={()=>setEditOpen(false)} onSave={async(values:any)=>{const {data,error}=await supa!.from('custom_questions').update(values).eq('id',selected.id).eq('user_id',session.user.id).select().single();if(error){setNotice(questionDbError(error.message));setTimeout(()=>setNotice(''),3500);return;}setCustom(v=>v.map(x=>x.id===selected.id?data:x));setEditOpen(false);setNotice('Question updated');setTimeout(()=>setNotice(''),1400)}} onDelete={async()=>{const {error}=await supa!.from('custom_questions').delete().eq('id',selected.id).eq('user_id',session.user.id);if(error){setNotice(error.message);return;}setCustom(v=>v.filter(x=>x.id!==selected.id));dropTracker([REV.qkeyFor('custom',selected.id)]);setEditOpen(false);setSelected(null);setNotice('Question deleted');setTimeout(()=>setNotice(''),1400)}}/>}
    {addCoveredOpen && <AddCoveredQuestion onClose={()=>setAddCoveredOpen(false)} onSave={async(q:any)=>{const {data,error}=await supa!.from('custom_questions').insert({...q,kind:'covered',user_id:session.user.id}).select().single();if(error){setNotice(questionDbError(error.message));setTimeout(()=>setNotice(''),3500);return;}setCustom(v=>[data,...v]);setAddCoveredOpen(false);setNotice('Question added');setTimeout(()=>setNotice(''),1500)}}/>}
    {addOpen && <AddQuestion onClose={()=>setAddOpen(false)} onSave={async(q:any)=>{const {data,error}=await supa!.from('custom_questions').insert({...q,user_id:session.user.id}).select().single();if(error){setNotice(questionDbError(error.message));setTimeout(()=>setNotice(''),3500);return;}setCustom(v=>[data,...v]);setAddOpen(false);setNotice('Question added');setTimeout(()=>setNotice(''),1500)}}/>}
    {editorSel && editorQuestion && <CodeEditorDrawer q={editorQuestion as any} qType={editorSel.type} p={editorProgress} testCases={editorSel.type==='custom'?[]:(editorSel.type==='dsa'?DSA_TESTCASES:PLACEMENT_TESTCASES)[Number(editorSel.id)]||[]} theme={theme} userId={session.user.id} onClose={()=>setEditorSel(null)} onSaveCode={(code:string)=>saveCode(editorSel.type,editorSel.id,code)} onSaveCode2={(code:string,opts?:{clear?:boolean})=>saveCode2(editorSel.type,editorSel.id,code,opts)} onMethod2Passed={(code:string)=>markMethod2Passed(editorSel.type,editorSel.id,code)} onSaveLang={(lang:ExtraLang,code:string,opts?:{clear?:boolean})=>saveLangCode(editorSel.type,editorSel.id,lang,code,opts)} onLangSubmitted={(lang:ExtraLang,code:string)=>markLangSubmitted(editorSel.type,editorSel.id,lang,code)} onSubmitSolved={async(code:string)=>{ await markSolved(editorSel.type,editorSel.id,code); setEditorSel(null); }} onToggleStatus={(k:any)=>toggleStatus(editorSel.type,editorSel.id,k)} onAttempt={()=>markAttempted(REV.qkeyFor(editorSel.type,editorSel.id))} ov={overrides[REV.qkeyFor(editorSel.type,editorSel.id)]} onEditBuiltin={editorSel.type!=='custom'?()=>setEditBuiltin({type:editorSel.type as 'dsa'|'placement',id:editorSel.id}):undefined} animations={animations}/>}
    {editBuiltin && <EditBuiltinQuestion {...builtinEditProps(editBuiltin)} onClose={()=>setEditBuiltin(null)} onSave={saveOverride} onReset={resetOverride}/>}
  </div></RevisionProvider>
}

function streak(activity:Record<string,number>){
  let day=new Date(); const today=format(day,'yyyy-MM-dd'); const start=(activity[today]||0)>0?day:subDays(day,1); let count=0;
  for(let i=0;i<370;i++){const k=format(subDays(start,i),'yyyy-MM-dd');if((activity[k]||0)>0)count++;else break;} return count;
}
function sectionChart(qs:any[], ps:Record<string,ProgressRow>, key:'section'|'topic'){const map=new Map<string,{name:string,solved:number,remaining:number}>();qs.forEach(q=>{const label=q[key];const item=map.get(label)||{name:label,solved:0,remaining:0};ps[String(q.id)]?.solved?item.solved++:item.remaining++;map.set(label,item)});return [...map.values()];}
function filterQuestions(qs:any[],f:Filters,ps:Record<string,ProgressRow>,type:'dsa'|'placement'){
  return qs.filter(q=>{const p=ps[String(q.id)];if(f.difficulty!=='All'&&q.difficulty!==f.difficulty)return false;const section=(q.section||q.topic);if(f.section!=='All'&&section!==f.section)return false;if(f.pattern!=='All'&&q.pattern!==f.pattern)return false;if(type==='placement'&&f.source!=='All'&&q.source!==f.source)return false;if(type==='placement'&&f.priority&&f.priority!=='All'&&(q.priority||'Unranked')!==f.priority)return false;if(f.status==='Solved'&&!p?.solved)return false;if(f.status==='Unsolved'&&p?.solved)return false;if(f.status==='Hint Used'&&!p?.hint_used)return false;if(f.status==='Solution Seen'&&!p?.solution_seen)return false;if(f.search){const hay=[q.title,q.pattern,q.section,q.topic,q.source].filter(Boolean).join(' ').toLowerCase();if(!hay.includes(f.search.toLowerCase()))return false;}return true;});
}
function filterCustom(qs:CustomQuestion[],f:Filters,ps:Record<string,ProgressRow>){return qs.filter(q=>{const p=ps[q.id];if(f.difficulty!=='All'&&q.difficulty!==f.difficulty)return false;if(f.section!=='All'&&q.topic!==f.section)return false;if(f.pattern!=='All'&&q.pattern!==f.pattern)return false;if(f.status==='Solved'&&!p?.solved)return false;if(f.status==='Unsolved'&&p?.solved)return false;if(f.status==='Hint Used'&&!p?.hint_used)return false;if(f.status==='Solution Seen'&&!p?.solution_seen)return false;const hay=[q.title,q.topic,q.pattern,q.statement,(q.tags||[]).join(' ')].join(' ').toLowerCase();return !f.search||hay.includes(f.search.toLowerCase())});}

function NavButton({active,icon,text,onClick}:{active:boolean;icon:React.ReactNode;text:string;onClick:()=>void}){return <button className={`nav-button ${active?'active':''}`} onClick={onClick}>{icon}<span>{text}</span></button>}
const CHART_COLORS:Record<Theme,{solved:string;remaining:string}>={
  light:{solved:'#1f5c3f',remaining:'#e3e8dc'},
  mist:{solved:'#2b5f8a',remaining:'#cfdaea'},
  sepia:{solved:'#1f5c3f',remaining:'#ece2c9'},
  coffee:{solved:'#e0a868',remaining:'#4a3526'},
  dark:{solved:'#31c07a',remaining:'#2b352b'},
  space:{solved:'#8b9cff',remaining:'#2a3170'},
  universe:{solved:'#7aa2ff',remaining:'#232a66'},
  linear:{solved:'#8b7cf6',remaining:'#25262d'},
  cyberpunk:{solved:'#00ff9f',remaining:'#14394a'},
  brutalism:{solved:'#ff3d81',remaining:'#ffe066'},
  apple:{solved:'#0071e3',remaining:'#e5e5ea'},
  cherry:{solved:'#ff6682',remaining:'#4a1a2a'},
  titanium:{solved:'#a9bfd8',remaining:'#2e333b'},
  aurora:{solved:'#4ee3b5',remaining:'#26306b'},
  indigo:{solved:'#a587ff',remaining:'#2f2578'},
};
function Dashboard({heatStart,displayName,dsaSolved,placementSolved,dsaStreak,placementStreak,lastDsa,lastPlacement,dsaChart,pChart,combinedActivity,setModule,theme,animations,thought,onNextThought,onCopyThought,thoughtCopied}:any){
  const colors=CHART_COLORS[(theme as Theme)]||CHART_COLORS.sepia;
  return <div className="page-stack">
  <section className="hero"><div><div className="eyebrow">DAILY PROGRESS</div><h1>Welcome back, {displayName}!</h1><p>Track your DSA preparation, placement readiness, and consistency from one workspace.</p></div><div className="hero-side"><div className="hero-date"><span>Today</span><strong>{format(new Date(),'dd MMM yyyy')}</strong></div></div>
    {thought && <div className="hero-thought">
      <div className="thought-label"><Sparkles size={13}/> AAJ KA THOUGHT ✨</div>
      <blockquote className="thought-text" key={thought}>{thought}</blockquote>
      <div className="thought-row"><span className="thought-foot">Roz thoda better. Bas consistency mat chhodna. 💪</span>
        <div className="thought-actions"><button className="thought-btn" onClick={onNextThought}><RefreshCw size={13}/> Next</button><button className="thought-btn" onClick={onCopyThought}>{thoughtCopied?<><Check size={13}/> Copied</>:<><Copy size={13}/> Copy</>}</button></div></div>
    </div>}</section>
  <div className="stats-grid"><StatCard title="DSA Problems Solved" value={`${dsaSolved} / 355`} meta={`${Math.round(dsaSolved/355*100)}% complete`} icon={<Target/>} tone="purple"/><StatCard title="Placement Solved" value={`${placementSolved} / 281`} meta={`${Math.round(placementSolved/281*100)}% complete`} icon={<Flame/>} tone="amber"/><StatCard title="DSA Streak" value={`${dsaStreak} days`} meta="active-day streak" icon={<Zap/>} tone="green"/><StatCard title="Placement Streak" value={`${placementStreak} days`} meta="active-day streak" icon={<Sparkles/>} tone="red"/></div>
  <div className="two-col"><ChartCard title="DSA Problem Overview" subtitle="Solved vs remaining by section" data={dsaChart} colors={colors} animate={animations}/><ChartCard title="Placement Overview" subtitle="Solved vs remaining by topic" data={pChart} colors={colors} animate={animations}/></div>
  <ActivityPanel activity={combinedActivity} accountStart={heatStart}/>
  <section className="panel recent"><div className="panel-head"><div><h2>Continue where you left off</h2><p>Latest solved item across both tracks</p></div><button className="ghost" onClick={()=>setModule(lastPlacement?'placement':'dsa')}>Open track <ArrowRight size={15}/></button></div><div className="recent-grid">{lastDsa && <div className="recent-item"><Badge tone="purple">DSA</Badge><strong>Q{lastDsa.id} · {lastDsa.title}</strong><span>{lastDsa.section}</span></div>}{lastPlacement && <div className="recent-item"><Badge tone="amber">Placement</Badge><strong>Q{lastPlacement.id} · {lastPlacement.title}</strong><span>{lastPlacement.topic}</span></div>}{!lastDsa&&!lastPlacement&&<div className="empty">Solve your first question to populate this stream.</div>}</div></section>
</div>}
function StatCard({title,value,meta,icon,tone}:{title:string;value:string;meta:string;icon:React.ReactNode;tone:string}){return <div className={`stat-card tone-${tone}`}><div className="stat-icon">{icon}</div><div><span>{title}</span><strong>{value}</strong><small>{meta}</small></div></div>}
function ChartCard({title,subtitle,data,colors,animate}:any){return <section className="panel chart-panel"><div className="panel-head"><div><h2>{title}</h2><p>{subtitle}</p></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{left:-16,right:12,top:8,bottom:30}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" angle={-30} textAnchor="end" height={55} tick={{fontSize:10}}/><YAxis tick={{fontSize:10}}/><Tooltip isAnimationActive={!!animate}/><Bar isAnimationActive={!!animate} dataKey="solved" stackId="a" name="Solved" fill={colors?.solved||"#1f5c3f"} radius={[5,5,0,0]}/><Bar isAnimationActive={!!animate} dataKey="remaining" stackId="a" name="Remaining" fill={colors?.remaining||"#ece2c9"} radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></section>}

function ProblemPage({title,subtitle,eyebrow,badge,questions,progress,filters,setFilters,type,onToggle,onNotes,onDetail,onEditor,addQuestion}:any){const topics=[...new Set(questions.map((q:any)=>q.section||q.topic))] as string[];const patterns=[...new Set(questions.map((q:any)=>q.pattern))] as string[];const sources=(type==='placement'?[...new Set(questions.map((q:any)=>q.source))]:[]) as string[];
  const [limit,setLimit]=useState(60); const moreRef=useRef<HTMLDivElement>(null); const hasMore=questions.length>limit;
  useEffect(()=>{ setLimit(60); },[filters]);
  useEffect(()=>{ const el=moreRef.current; if(!el||typeof IntersectionObserver==='undefined') return; const io=new IntersectionObserver(es=>{ if(es[0].isIntersecting) setLimit(l=>l+60); },{rootMargin:'500px'}); io.observe(el); return ()=>io.disconnect(); },[hasMore,limit]);
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">{eyebrow||(type==='placement'?'COMPANY TRACK':'PRACTICE TRACK')}</div><h1>{title}</h1><p>{subtitle}</p></div><div className="title-actions">{badge&&<Badge tone="purple">{badge}</Badge>}{addQuestion&&<button className="primary" onClick={addQuestion}><Plus size={17}/> Add Question</button>}</div></div><section className="panel filters"><div className="filter-search"><Search size={17}/><input placeholder="Search title, topic, pattern…" value={filters.search} onChange={e=>setFilters((v:any)=>({...v,search:e.target.value}))}/></div><Select label="Difficulty" value={filters.difficulty} options={['All','Easy','Medium','Hard']} onChange={(v)=>setFilters((x:any)=>({...x,difficulty:v}))}/><Select label={type==='placement'?'Topic':'Section'} value={filters.section} options={['All',...topics]} onChange={(v)=>setFilters((x:any)=>({...x,section:v}))}/><Select label="Pattern" value={filters.pattern} options={['All',...patterns]} onChange={(v)=>setFilters((x:any)=>({...x,pattern:v}))}/>{type==='placement'&&<Select label="Source" value={filters.source} options={['All',...sources]} onChange={(v)=>setFilters((x:any)=>({...x,source:v}))}/>}{type==='placement'&&<Select label="Priority" value={filters.priority} options={['All','TOP PRIORITY','HIGH','MEDIUM','LOW']} onChange={(v)=>setFilters((x:any)=>({...x,priority:v}))}/>}<Select label="Status" value={filters.status} options={['All','Unsolved','Solved','Hint Used','Solution Seen']} onChange={(v)=>setFilters((x:any)=>({...x,status:v}))}/><button className="icon-reset" onClick={()=>setFilters(EMPTY_FILTERS)} title="Reset filters"><RefreshCw size={16}/></button></section><div className="list-meta"><span>{questions.length} results</span><span><Filter size={14}/> filters combine live</span></div><section className="panel question-list">{questions.length===0?<div className="empty">No questions match your filters.</div>:questions.slice(0,limit).map((q:any)=><QuestionRow key={q.id} q={q} p={progress[String(q.id)]} type={type} onToggle={onToggle} onNotes={onNotes} onDetail={onDetail} onEditor={onEditor}/>)}{hasMore&&<div className="list-more" ref={moreRef}><button className="thought-btn" onClick={()=>setLimit(l=>l+60)}>Show 60 more · {questions.length-limit} remaining</button></div>}</section></div>}
function Select({label,value,options,onChange}:{label:string;value:string;options:string[];onChange:(v:string)=>void}){return <label className="select-wrap"><span>{label}</span><select value={value} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select><ChevronDown size={14}/></label>}
// "Java Method ✓" / "Python Method ✓" next to the existing JavaScript status. A ✓ means the current code was submitted;
// without it the badge just says a solution is saved. Nothing is shown until the language has a saved solution.
function LangBadges({p}:{p?:ProgressRow}){
  const one=(lang:ExtraLang)=>{
    const c=LANG_COLS[lang]; const code=(p as any)?.[c.code]; if(!code) return null;
    const done=(p as any)[c.hash]===hashCode(code); const name=`${LANG_LABEL[lang]} Method`;
    return <span key={lang} title={done?`${name} submitted`:`${name} solution saved — not submitted yet`}><Badge tone={done?'green':'purple'}>{done?`${name} ✓`:name}</Badge></span>;
  };
  return <>{one('java')}{one('python')}</>;
}
function QuestionRow({q,p,type,onToggle,onNotes,onDetail,onEditor}:any){const rowClass=`question-row ${(type==='placement'||type==='dsa')?'has-editor':''} ${p?.solved?'solved-row':p?.solution_seen?'solution-seen':p?.hint_used?'hint-seen':''}`;return <div className={rowClass}><StatusButtons p={p} onToggle={(k)=>onToggle(type,String(q.id),k)}/><div className="qid">{type==='custom'?`Q${q.serial??''}`:`Q${q.id}`}</div><div className="qmain"><strong>{q.title}</strong><div className="chips">{(q.section||q.topic)&&<Badge tone="muted">{q.section||q.topic}</Badge>}{q.pattern&&<Badge>{q.pattern}</Badge>}{type==='placement'&&<Badge tone="purple">{q.source}</Badge>}{type==='custom'&&q.source&&<Badge tone="purple">{q.source}</Badge>}{p?.code2 ? (p.code2_passed_hash===hashCode(p.code2) ? <span title="Method 2 passed all test cases"><Badge tone="green">2 Methods ✓</Badge></span> : <span title="Method 2 solution saved"><Badge tone="purple">2 Methods</Badge></span>) : null}<LangBadges p={p}/><RevisionMini qkey={REV.qkeyFor(type,String(q.id))}/></div></div>{type==='placement'?<PriorityBadge priority={q.priority}/>:<span/>}<Badge tone={q.difficulty==='Easy'?'green':q.difficulty==='Medium'?'amber':'red'}>{q.difficulty}</Badge><div className="row-actions"><button className="notes-btn" onClick={()=>onNotes(q.id)}><NotebookPen size={15}/> Notes</button>{onEditor&&<button className="notes-btn editor-btn" onClick={()=>onEditor(q.id)}><Code2 size={15}/> Editor</button>}</div><button className="row-arrow" onClick={()=>onDetail(q.id)}><ArrowRight size={16}/></button></div>}

function NotesPage({techData,techProgress,onOpenTech,dsa,placement,custom,progress,placementProgress,customProgress,notes,onOpen}:any){const rows=[...dsa.filter((q:any)=>notes[`dsa-${q.id}`]).map((q:any)=>({type:'dsa',id:q.id,title:q.title,meta:q.section})),...placement.filter((q:any)=>notes[`placement-${q.id}`]).map((q:any)=>({type:'placement',id:q.id,title:q.title,meta:q.topic})),...custom.filter((q:any)=>notes[`custom-${q.id}`]).map((q:any)=>({type:'custom',id:q.id,title:q.title,meta:q.topic}))];return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">PRIVATE WORKSPACE</div><h1>Bookmarks / Notes</h1><p>Your saved notes across DSA, Placement and My Questions.</p></div></div><section className="panel notes-list">{rows.length===0?<div className="empty">No saved notes yet. Open any question and start writing.</div>:rows.map(r=><button key={`${r.type}-${r.id}`} className="saved-note" onClick={()=>onOpen(r.type,r.id)}><NotebookPen size={17}/><div><strong>{r.title}</strong><span>{r.meta}</span></div><ArrowRight size={16}/></button>)}</section><TechnicalSavedSection subjects={techData} progress={techProgress} onOpen={onOpenTech}/></div>}
function ProgressPage({techData,techProgress,dsa,placement,progress,placementProgress,activity,placementActivity}:any){const easy=dsa.filter((q:any)=>q.difficulty==='Easy'&&progress[String(q.id)]?.solved).length;const med=dsa.filter((q:any)=>q.difficulty==='Medium'&&progress[String(q.id)]?.solved).length;const hard=dsa.filter((q:any)=>q.difficulty==='Hard'&&progress[String(q.id)]?.solved).length;const pe=placement.filter((q:any)=>placementProgress[String(q.id)]?.solved).length;return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">ANALYTICS</div><h1>Progress</h1><p>Official DSA and Placement metrics stay completely independent.</p></div></div><div className="stats-grid"><StatCard title="DSA solved" value={`${Object.values(progress).filter((p:any)=>p.solved).length} / 355`} meta={`${Math.round(Object.values(progress).filter((p:any)=>p.solved).length/355*100)}%`} icon={<Target/>} tone="purple"/><StatCard title="Easy / Medium / Hard" value={`${easy} / ${med} / ${hard}`} meta="DSA solved by difficulty" icon={<ListFilter/>} tone="green"/><StatCard title="Placement solved" value={`${pe} / 281`} meta={`${Math.round(pe/281*100)}%`} icon={<Flame/>} tone="amber"/><StatCard title="Active days" value={`${Object.values(activity).filter(Boolean).length} / ${Object.values(placementActivity).filter(Boolean).length}`} meta="DSA / Placement" icon={<Zap/>} tone="red"/></div><div className="two-col"><section className="panel"><div className="panel-head"><div><h2>DSA completion by section</h2><p>Real-time from your progress rows.</p></div></div><ProgressBars items={dsa} progress={progress}/></section><section className="panel"><div className="panel-head"><div><h2>Placement completion by topic</h2><p>Real-time from your placement rows.</p></div></div><ProgressBars items={placement} placement progress={placementProgress}/></section></div><TechnicalProgressSection subjects={techData} progress={techProgress}/></div>}
function ProgressBars({items,progress}:any){const groups:any={};items.forEach((q:any)=>{const k=q.section||q.topic;if(!groups[k])groups[k]={total:0,solved:0};groups[k].total++;if(progress[String(q.id)]?.solved)groups[k].solved++;});return <div className="progress-bars">{Object.entries(groups).map(([k,v]:any)=><div className="bar-row" key={k}><div className="bar-label"><span>{k}</span><strong>{v.solved}/{v.total}</strong></div><div className="track"><div className="fill" style={{width:`${v.solved/v.total*100}%`}}/></div></div>)}</div>}
function SettingsPage({heatStart,heatIsCustom,onHeatStart,theme,setTheme,displayName,animPref,reducedMotion,onAnimChange,onSaveName,offlineStatus,savingOffline,onSaveOffline}:any){
  const ofs=offlineStatusText(offlineStatus||{data:false,editor:false,pending:0,savedAt:null});
  const [draft,setDraft]=useState<string>(displayName);
  const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{ setDraft(displayName); },[displayName]);
  const animOn=animPref==='on' && !reducedMotion;
  const changed=draft.trim()!==displayName;
  async function save(){ setSaving(true); setMsg(null); const err=await onSaveName(draft); setSaving(false); setMsg(err?{ok:false,text:err}:{ok:true,text:'Name updated ✓'}); }
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">PREFERENCES</div><h1>Settings</h1><p>Theme, performance and profile preferences.</p></div></div>
    <section className="panel settings-panel">
      <div className="setting-row settings-appearance"><div><strong>Appearance</strong><span>Remembered on this device.</span></div></div>
      <ThemeSwatches current={theme} onPick={setTheme}/>
      <div className="setting-row"><div><strong>Animation Effects</strong><span>{animOn?'ON — cursor effects, animated backgrounds, 3D space scenes and smooth transitions.':'OFF — Performance Mode: static and lightweight, best for low-end PCs.'}</span></div>
        <div className="seg" role="group" aria-label="Animation Effects"><button className={animOn?'on':''} disabled={reducedMotion} onClick={()=>onAnimChange('on')}>On</button><button className={!animOn?'on':''} onClick={()=>onAnimChange('off')}>Off</button></div></div>
      {reducedMotion && <div className="setting-note">Your device has “reduce motion” turned on, so animations stay off.</div>}
      <div className="setting-row"><div><strong>Offline access</strong><span>Save your latest data and the code editor on this device so the site works without internet. Safe to tap again — nothing gets duplicated.</span><span className={`offline-line ${ofs.ready?'ok':''}`}>{ofs.text}</span></div>
        <button className="offline-save-btn" disabled={savingOffline} onClick={onSaveOffline}>{savingOffline?<><span className="mini-spin"/> Saving…</>:<><Download size={15}/> Save for offline</>}</button></div>
      <div className="setting-row"><div><strong>Heatmap start date</strong><span>The Activity heatmap begins on this day. By default it is the day your account was created — pick a new date if you reset your progress and want a fresh start.</span><span>Currently: {format(heatStart,'d MMM yyyy')}{heatIsCustom?'':' (account start)'}</span></div>
        <div className="heat-start-edit"><input type="date" value={format(heatStart,'yyyy-MM-dd')} max={format(new Date(),'yyyy-MM-dd')} aria-label="Heatmap start date" onChange={e=>{ if(e.target.value) onHeatStart(e.target.value); }}/><button className="notes-btn" onClick={()=>onHeatStart(format(new Date(),'yyyy-MM-dd'))}>Start from today</button>{heatIsCustom && <button className="notes-btn" onClick={()=>onHeatStart(null)}>Use account start</button>}</div></div>
      <div className="setting-row name-row"><div><strong>Display name</strong><span>Shown in your dashboard greeting and avatar.</span></div>
        <div className="name-edit"><input value={draft} maxLength={40} aria-label="Display name" onChange={e=>{setDraft(e.target.value);setMsg(null);}} onKeyDown={e=>{ if(e.key==='Enter' && changed && !saving && draft.trim()) save(); }}/><button className="primary" disabled={!changed||saving||!draft.trim()} onClick={save}>{saving?'Saving…':'Save'}</button></div></div>
      {msg && <div className={`setting-note ${msg.ok?'ok':'err'}`}>{msg.text}</div>}
    </section></div>}
function WhatToDo({steps}:{steps:string[]}){
  const [open,setOpen]=useState(false);
  if(steps.length===0) return null;
  return <div className="what-to-do">
    <button className="what-to-do-toggle" onClick={()=>setOpen(v=>!v)}><ChevronDown size={15} className={open?'chev open':'chev'}/> What to Do</button>
    {open && <ol className="what-to-do-steps">{steps.map((s,i)=><li key={i}>{s}</li>)}</ol>}
  </div>;
}
function DetailDrawer({selected,q,p,note,ov,onClose,onToggle,onOpenNotes,onEdit,onEditBuiltin}:any){
  const description=ov?.description?.trim()?ov.description:selected.type==='dsa'?DSA_DESCRIPTIONS[Number(selected.id)]:selected.type==='placement'?PLACEMENT_DESCRIPTIONS[Number(selected.id)]:null;
  const howSteps=selected.type==='dsa'?parseHowSteps(DSA_HOW[Number(selected.id)]):selected.type==='placement'?parseHowSteps(PLACEMENT_HOW[Number(selected.id)]):[];
  return <div className="overlay"><aside className="drawer"><div className="drawer-head"><div><div className="eyebrow">QUESTION DETAIL</div><h2>{q.title}</h2></div><button className="close" onClick={onClose}><X size={18}/></button></div><div className="drawer-meta">{selected.type==='placement'&&<PriorityBadge priority={q.priority}/>}<Badge tone={q.difficulty==='Easy'?'green':q.difficulty==='Medium'?'amber':'red'}>{q.difficulty}</Badge><Badge>{q.section||q.topic}</Badge><Badge>{q.pattern}</Badge>{selected.type!=='custom'&&q.source&&<Badge tone="purple">{q.source}</Badge>}<StatusPill qkey={REV.qkeyFor(selected.type,selected.id)}/></div>{description && <div className="statement"><h3>Description</h3><p>{description}</p></div>}<WhatToDo steps={howSteps}/>{selected.type==='custom'&&<CustomProblemView q={q} p={p} onReveal={(k)=>onToggle(selected.type,selected.id,k)}/>}<RevisionPanel qkey={REV.qkeyFor(selected.type,selected.id)}/><div className="drawer-actions"><StatusButtons p={p} onToggle={(k)=>onToggle(selected.type,selected.id,k)}/><div className="drawer-action-right"><button className="primary" onClick={onOpenNotes}><NotebookPen size={16}/> Open notes</button>{onEdit&&<button className="danger-btn" onClick={onEdit}>Edit</button>}{onEditBuiltin&&<button className="primary" onClick={onEditBuiltin}><Pencil size={15}/> Edit question</button>}</div></div><div className="timestamp">Last activity: {p?.last_viewed_at?format(new Date(p.last_viewed_at),'dd MMM yyyy, HH:mm'):'Not yet viewed'}</div></aside></div>}
function NotesDrawer({selected,q,initial,onClose,onSave}:any){const [value,setValue]=useState(initial);const [saved,setSaved]=useState(true);useEffect(()=>{if(value===initial)return;setSaved(false);const t=setTimeout(async()=>{await onSave(selected.type,selected.id,value);setSaved(true)},650);return()=>clearTimeout(t)},[value]);return <div className="overlay"><aside className="drawer notes-drawer"><div className="drawer-head"><div><div className="eyebrow">PRIVATE NOTES</div><h2>{q.title}</h2></div><button className="close" onClick={onClose}><X size={18}/></button></div><div className="drawer-meta">{selected.type==='placement'&&<PriorityBadge priority={q.priority}/>}<Badge tone={q.difficulty==='Easy'?'green':q.difficulty==='Medium'?'amber':'red'}>{q.difficulty}</Badge><Badge>{q.section||q.topic}</Badge><Badge>{q.pattern}</Badge>{q.source&&<Badge tone="purple">{q.source}</Badge>}</div><textarea value={value} onChange={e=>setValue(e.target.value)} placeholder="Write your approach, edge cases, hints…"/><div className="save-line">{saved?'Saved':'Saving…'}</div></aside></div>}

// ---------- Placement code editor ----------
const MONACO_THEME_MAP:Record<Theme,{base:'vs'|'vs-dark';name:string;colors:Record<string,string>}> = {
  light:{base:'vs',name:'dph-light',colors:{'editor.background':'#ffffff','editor.foreground':'#1c1f19'}},
  mist:{base:'vs',name:'dph-mist',colors:{'editor.background':'#fbfcfe','editor.foreground':'#1e2531'}},
  sepia:{base:'vs',name:'dph-sepia',colors:{'editor.background':'#fffdf7','editor.foreground':'#26291f'}},
  coffee:{base:'vs-dark',name:'dph-coffee',colors:{'editor.background':'#2e2018','editor.foreground':'#f1e4d0'}},
  dark:{base:'vs-dark',name:'dph-dark',colors:{'editor.background':'#171c17','editor.foreground':'#eef1ea'}},
  space:{base:'vs-dark',name:'dph-space',colors:{'editor.background':'#0d1130','editor.foreground':'#e9ecff'}},
  universe:{base:'vs-dark',name:'dph-universe',colors:{'editor.background':'#080b24','editor.foreground':'#eaf0ff'}},
  linear:{base:'vs-dark',name:'dph-linear',colors:{'editor.background':'#0c0d0f','editor.foreground':'#e8e9ed','editorLineNumber.foreground':'#575a66','editorCursor.foreground':'#8b7cf6','editor.selectionBackground':'#6d5fec55','editor.lineHighlightBackground':'#ffffff08'}},
  cyberpunk:{base:'vs-dark',name:'dph-cyberpunk',colors:{'editor.background':'#04060c','editor.foreground':'#d9fff2','editorLineNumber.foreground':'#2d6d62','editorCursor.foreground':'#00ff9f','editor.selectionBackground':'#00ff9f33','editor.lineHighlightBackground':'#00ff9f0d'}},
  brutalism:{base:'vs',name:'dph-brutalism',colors:{'editor.background':'#ffffff','editor.foreground':'#000000','editorLineNumber.foreground':'#555555','editorCursor.foreground':'#000000','editor.selectionBackground':'#ffde5988','editor.lineHighlightBackground':'#fff3b8'}},
  apple:{base:'vs',name:'dph-apple',colors:{'editor.background':'#ffffff','editor.foreground':'#1d1d1f','editorLineNumber.foreground':'#aeaeb2','editorCursor.foreground':'#0071e3','editor.selectionBackground':'#0071e326','editor.lineHighlightBackground':'#f5f5f7'}},
  cherry:{base:'vs-dark',name:'dph-cherry',colors:{'editor.background':'#2a0f19','editor.foreground':'#fbeaee','editorLineNumber.foreground':'#8a5565','editorLineNumber.activeForeground':'#ffb3c2','editorCursor.foreground':'#ff5b79','editor.selectionBackground':'#ff5b7940','editor.lineHighlightBackground':'#ffffff0d','editorIndentGuide.background1':'#ffffff14'}},
  titanium:{base:'vs-dark',name:'dph-titanium',colors:{'editor.background':'#1a1d22','editor.foreground':'#e9edf2','editorLineNumber.foreground':'#5f6874','editorLineNumber.activeForeground':'#c7d2de','editorCursor.foreground':'#a9bfd8','editor.selectionBackground':'#8fb3d93a','editor.lineHighlightBackground':'#ffffff0b','editorIndentGuide.background1':'#ffffff14'}},
  aurora:{base:'vs-dark',name:'dph-aurora',colors:{'editor.background':'#101533','editor.foreground':'#eaf0ff','editorLineNumber.foreground':'#5b6499','editorLineNumber.activeForeground':'#b9a4ff','editorCursor.foreground':'#4ee3b5','editor.selectionBackground':'#4ee3b533','editor.lineHighlightBackground':'#b9a4ff14','editorIndentGuide.background1':'#ffffff12'}},
  indigo:{base:'vs-dark',name:'dph-indigo',colors:{'editor.background':'#160f45','editor.foreground':'#ece9ff','editorLineNumber.foreground':'#6c5fb5','editorLineNumber.activeForeground':'#c9b8ff','editorCursor.foreground':'#b69cff','editor.selectionBackground':'#9d7bff40','editor.lineHighlightBackground':'#ffffff0f','editorIndentGuide.background1':'#ffffff14'}},
};
function starterCodeFor(q:any,sampleCase?:TestCase,method:1|2=1){
  const cat=q.topic||q.section;
  let decl='';
  if(sampleCase){
    const inp=sampleCase.input;
    if(inp && typeof inp==='object' && !Array.isArray(inp)){
      decl=Object.entries(inp).map(([k,v])=>`let ${k} = ${JSON.stringify(v)};`).join('\n');
    } else {
      decl=`let input = ${JSON.stringify(inp)};`;
    }
  }
  return `${method===2?'// Method 2 — an alternative solution to the same question\n':''}// ${q.title}\n// ${cat?`Topic: ${cat} · `:''}Pattern: ${q.pattern}\n\n${decl}\n\n// Write your code here — use console.log() to print your answer\n\n`;
}
function hintsFor(q:any){
  return [
    `Think about the "${q.pattern}" approach — what does it usually track or compare as it moves through the input?`,
    `Break it down: identify what you read on each step, what you update (a running value, a map, a pointer), and when you stop.`,
    `Trace "${q.title}" by hand on a tiny example first, then translate each hand-step into one line of code — start with the simplest case.`,
  ];
}
// ---------- Method 2 helpers ----------
// Short fingerprint of a solution. A successful Method 2 submission stores the fingerprint of the code that passed;
// the green tick is only shown while the code still has the same fingerprint (edit it and it needs re-submitting).
function hashCode(code:string):string{
  const t=(code||'').replace(/\r\n/g,'\n').trim();
  let h=0x811c9dc5;
  for(let i=0;i<t.length;i++){ h^=t.charCodeAt(i); h=Math.imul(h,0x01000193); }
  return (h>>>0).toString(16)+'-'+t.length;
}
// When a load from the server has no Method 2 data for a question (column not created yet, or an unsynced local
// edit), keep what this device has — never lose a Method 2 solution because of a refresh.
// Technical Round: a refresh must never undo a change this device has not synced yet (the newer updated_at wins).
function keepLocalTech(next:TechProgress,prev:TechProgress):TechProgress{
  const out={...next};
  for(const [k,pv] of Object.entries(prev||{})){
    const nx=out[k];
    if(!nx || (pv.updated_at && (!nx.updated_at || new Date(pv.updated_at)>new Date(nx.updated_at)))) out[k]=pv;
  }
  return out;
}
function keepLocalCode2(next:Record<string,any>,prev:Record<string,any>){
  const out={...next};
  for(const [id,pr] of Object.entries(prev||{})){
    const pv:any=pr; if(!pv||!pv.code2) continue;
    const nx=out[id];
    if(!nx){ out[id]=pv; continue; }
    const localNewer=pv.code2_updated_at && (!nx.code2_updated_at || new Date(pv.code2_updated_at)>new Date(nx.code2_updated_at));
    if(nx.code2===undefined || (!nx.code2 && localNewer) || (nx.code2 && localNewer)){
      out[id]={...nx,code2:pv.code2,code2_updated_at:pv.code2_updated_at,code2_passed_hash:pv.code2_passed_hash,code2_passed_at:pv.code2_passed_at};
    }
  }
  return out;
}
function outputMatchesExpected(logs:string[],expected:any):boolean{
  if(expected===undefined||expected===null) return false;
  const text=logs.join('\n');
  if(typeof expected==='object' && !Array.isArray(expected)){
    return Object.values(expected).every(v=>text.includes(typeof v==='object'?JSON.stringify(v):String(v)));
  }
  const asStr=Array.isArray(expected)?JSON.stringify(expected):String(expected);
  return text.includes(asStr);
}

// ---------- Java & Python (editor languages besides JavaScript) ----------
type Lang='javascript'|'java'|'python';
type ExtraLang='java'|'python';
type RunOut={ok:boolean;logs:string[];error?:string;line?:number|null;infra?:boolean};
// Database columns / local storage of each extra language. JavaScript keeps using code / code2 exactly as before.
const LANG_COLS:Record<ExtraLang,{code:string;ts:string;hash:string;at:string}>={
  java:{code:'java_code',ts:'java_updated_at',hash:'java_passed_hash',at:'java_passed_at'},
  python:{code:'python_code',ts:'python_updated_at',hash:'python_passed_hash',at:'python_passed_at'},
};
const LANG_LABEL:Record<ExtraLang,string>={java:'Java',python:'Python'};
function langFields(r:any){ return {java_code:r.java_code,java_updated_at:r.java_updated_at,java_passed_hash:r.java_passed_hash,java_passed_at:r.java_passed_at,python_code:r.python_code,python_updated_at:r.python_updated_at,python_passed_hash:r.python_passed_hash,python_passed_at:r.python_passed_at}; }
// Same idea as keepLocalCode2: a refresh must never lose a Java / Python solution this device still has.
function keepLocalLang(next:Record<string,any>,prev:Record<string,any>){
  const out={...next};
  for(const l of ['java','python'] as ExtraLang[]){
    const c=LANG_COLS[l];
    for(const [id,pr] of Object.entries(prev||{})){
      const pv:any=pr; if(!pv||!pv[c.code]) continue;
      const nx=out[id];
      if(!nx){ out[id]=pv; continue; }
      const localNewer=pv[c.ts] && (!nx[c.ts] || new Date(pv[c.ts])>new Date(nx[c.ts]));
      if(nx[c.code]===undefined || (!nx[c.code] && localNewer) || (nx[c.code] && localNewer)){
        out[id]={...nx,[c.code]:pv[c.code],[c.ts]:pv[c.ts],[c.hash]:pv[c.hash],[c.at]:pv[c.at]};
      }
    }
  }
  return out;
}
// Server copy (any device) vs this browser's unsynced draft: the newer one wins; the starter is only a last resort.
function pickCode(serverCode:string|null|undefined,serverTs:string|null|undefined,draft:any,starter:string):string{
  if(serverCode && draft?.code) return (serverTs && draft.updatedAt && new Date(serverTs)>new Date(draft.updatedAt))?serverCode:draft.code;
  if(serverCode) return serverCode;
  if(draft?.code) return draft.code;
  return starter;
}
function langStatus(code:string,starter:string,passedHash?:string|null):'empty'|'saved'|'stale'|'passed'{
  const saved=code.trim()!=='' && code.trim()!==starter.trim();
  const passed=saved && !!passedHash && passedHash===hashCode(code);
  const stale=!!passedHash && !passed;
  return passed?'passed':stale?'stale':saved?'saved':'empty';
}
const JAVA_KEYWORDS=new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null var record'.split(' '));
const PY_KEYWORDS=new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const safeName=(n:string,kw:Set<string>)=>{ let x=n.replace(/[^A-Za-z0-9_]/g,'_'); if(!/^[A-Za-z_]/.test(x)) x='_'+x; return kw.has(x)?x+'_':x; };
// JSON value -> Java declaration (int / long / double / boolean / String and arrays of them). null when it has no simple Java form.
function javaDecl(name:string,v:any):string|null{
  const depthOf=(x:any):{d:number;leaves:any[]}|null=>{
    if(!Array.isArray(x)) return (typeof x==='number'||typeof x==='string'||typeof x==='boolean')?{d:0,leaves:[x]}:null;
    if(x.length===0) return {d:1,leaves:[]};
    let d=-1; const leaves:any[]=[];
    for(const e of x){ const r=depthOf(e); if(!r) return null; if(d===-1) d=r.d; else if(d!==r.d) return null; leaves.push(...r.leaves); }
    return {d:d+1,leaves};
  };
  const info=depthOf(v); if(!info) return null;
  const kinds=new Set(info.leaves.map(x=>typeof x==='boolean'?'boolean':typeof x==='string'?'String':Number.isInteger(x)?(Math.abs(x)<=2147483647?'int':'long'):'double'));
  let base='int';
  if(kinds.has('String')){ if(kinds.size>1) return null; base='String'; }
  else if(kinds.has('boolean')){ if(kinds.size>1) return null; base='boolean'; }
  else if(kinds.has('double')) base='double'; else if(kinds.has('long')) base='long';
  if(info.leaves.some(x=>typeof x==='number'&&!Number.isInteger(x)&&base!=='double')) return null;
  if(info.leaves.some(x=>typeof x==='number'&&!Number.isSafeInteger(x)&&Number.isInteger(x))) return null;
  const leaf=(x:any)=>base==='String'?JSON.stringify(x):base==='boolean'?String(x):base==='long'?String(x)+'L':base==='double'?(Number.isInteger(x)?x.toFixed(1):String(x)):String(x);
  const lit=(x:any):string=>Array.isArray(x)?'{'+x.map(lit).join(', ')+'}':leaf(x);
  const id=safeName(name,JAVA_KEYWORDS);
  return info.d===0?`${base} ${id} = ${lit(v)};`:`${base}${'[]'.repeat(info.d)} ${id} = ${lit(v)};`;
}
function pyLit(v:any):string{
  if(v===null||v===undefined) return 'None';
  if(typeof v==='boolean') return v?'True':'False';
  if(typeof v==='number'||typeof v==='string') return JSON.stringify(v);
  if(Array.isArray(v)) return '['+v.map(pyLit).join(', ')+']';
  return '{'+Object.entries(v).map(([k,x])=>`${JSON.stringify(k)}: ${pyLit(x)}`).join(', ')+'}';
}
function sampleEntries(sampleCase?:TestCase):[string,any][]{
  if(!sampleCase) return [];
  const inp:any=sampleCase.input;
  return (inp && typeof inp==='object' && !Array.isArray(inp))?Object.entries(inp):[['input',inp]];
}
function starterLangCode(q:any,sampleCase:TestCase|undefined,lang:ExtraLang):string{
  const cat=q.topic||q.section;
  const meta=`// ${q.title}\n// ${cat?`Topic: ${cat} · `:''}Pattern: ${q.pattern}\n`;
  const entries=sampleEntries(sampleCase);
  if(lang==='java'){
    const decl=entries.map(([k,v])=>javaDecl(k,v)||`// ${k} = ${JSON.stringify(v)}   (no simple Java type — declare it yourself)`).map(l=>'        '+l).join('\n');
    return `// Java Method — solve the same question in Java\n${meta}\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n${decl?decl+'\n':''}\n        // Write your code here — use System.out.println() to print your answer\n    }\n}\n`;
  }
  const decl=entries.map(([k,v])=>`${safeName(k,PY_KEYWORDS)} = ${pyLit(v)}`).join('\n');
  return `# Python Method — solve the same question in Python\n${meta.replace(/^\/\//gm,'#')}\n${decl?decl+'\n':''}\n# Write your code here — use print() to print your answer\n\n`;
}
// ---- Python: real CPython (Pyodide / WebAssembly) in a Web Worker, served from /pyodide — works offline once cached ----
let pyWorker:Worker|null=null, pyReady:Promise<void>|null=null, pyRunId=0;
function killPython(){ try{ pyWorker?.terminate(); }catch{} pyWorker=null; pyReady=null; }
function ensurePython():Promise<void>{
  if(pyWorker && pyReady) return pyReady;
  const w=new Worker('/py-worker.js',{type:'module'});
  pyWorker=w;
  pyReady=new Promise<void>((resolve,reject)=>{
    const t=setTimeout(()=>{ reject(new Error('timed out while loading the Python runtime')); },120000);
    w.onmessage=(e:MessageEvent)=>{ if(e.data?.type==='ready'){ clearTimeout(t); resolve(); } else if(e.data?.type==='init-error'){ clearTimeout(t); reject(new Error(e.data.error)); } };
    w.onerror=(ev:ErrorEvent)=>{ clearTimeout(t); reject(new Error(ev.message||'the Python worker could not start')); };
  });
  w.postMessage({type:'init'});
  return pyReady;
}
async function runPython(code:string,onLoading?:(note:string)=>void,timeoutMs=5000,input=''):Promise<RunOut>{
  try{
    const cold=!pyWorker;
    if(cold) onLoading?.('Starting Python… (first run loads the runtime, later runs are instant)');
    await ensurePython();
  }catch(e:any){ killPython(); return {ok:false,logs:[],infra:true,error:'Python could not start: '+(e?.message||e)}; }
  onLoading?.('');
  const w=pyWorker!; const id=++pyRunId;
  return new Promise<RunOut>((resolve)=>{
    let done=false;
    const finish=(r:RunOut)=>{ if(done) return; done=true; clearTimeout(timer); resolve(r); };
    const timer=setTimeout(()=>{ killPython(); finish({ok:false,logs:[],error:'Execution timed out (possible infinite loop).'}); },timeoutMs);
    w.onmessage=(e:MessageEvent)=>{ const d=e.data; if(d?.type==='result' && d.id===id) finish({ok:!!d.ok,logs:d.logs||[],error:d.error,line:d.line??null}); };
    w.onerror=(ev:ErrorEvent)=>{ killPython(); finish({ok:false,logs:[],infra:true,error:'Python stopped unexpectedly: '+(ev.message||'unknown error')}); };
    w.postMessage({type:'run',id,code,input});
  });
}
// ---- Java: executed by the server route /api/run (a browser cannot run a JVM) ----
async function runJava(code:string,input=''):Promise<RunOut>{
  if(typeof navigator!=='undefined' && navigator.onLine===false) return {ok:false,logs:[],infra:true,error:'Java runs on the server, so it needs an internet connection. JavaScript and Python still work offline.'};
  const ctrl=new AbortController(); const t=setTimeout(()=>ctrl.abort(),45000);
  try{
    const r=await fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:'java',code,input}),signal:ctrl.signal});
    const d=await r.json().catch(()=>null);
    if(!d) return {ok:false,logs:[],infra:true,error:`The Java runner sent an unexpected response (HTTP ${r.status}).`};
    return {ok:!!d.ok,logs:d.logs||[],error:d.error,line:d.line??null,infra:!!d.infra};
  }catch(e:any){ return {ok:false,logs:[],infra:true,error:e?.name==='AbortError'?'The Java run took too long.':'Could not reach the Java runner: '+(e?.message||e)}; }
  finally{ clearTimeout(t); }
}
function runLanguage(lang:ExtraLang,code:string,onLoading?:(note:string)=>void,input=''):Promise<RunOut>{ return lang==='java'?runJava(code,input):runPython(code,onLoading,5000,input); }
const WORKER_PREAMBLE_LINES=4;
function extractErrorLine(stack:string|undefined):number|null{
  if(!stack) return null;
  const firstFrame=stack.split('\n')[1]||stack.split('\n')[0]||'';
  const matches=[...firstFrame.matchAll(/:(\d+):(\d+)/g)];
  if(matches.length===0) return null;
  const raw=parseInt(matches[matches.length-1][1],10);
  const line=raw-WORKER_PREAMBLE_LINES;
  return line>0?line:null;
}
function runInWorker(code:string,timeoutMs=3000,input=''):Promise<{ok:boolean;logs:string[];error?:string;line?:number|null}>{
  return new Promise((resolve)=>{
    let done=false;
    // NOTE: exactly WORKER_PREAMBLE_LINES lines before user code — keep in sync with extractErrorLine offset
    const wrapped=`self.fetch=undefined;self.importScripts=undefined;self.XMLHttpRequest=undefined;
const __logs=[];
self.console={log:(...a)=>__logs.push(a.map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')),error:(...a)=>__logs.push('ERR: '+a.map(String).join(' ')),warn:(...a)=>__logs.push('WARN: '+a.map(String).join(' '))};
try{
${code}
self.postMessage({ok:true,logs:__logs});
}catch(e){ self.postMessage({ok:false,logs:__logs,error:(e&&e.message)||String(e),stack:(e&&e.stack)||''}); }`;
    let worker:Worker; let url:string;
    try{ const blob=new Blob([wrapped],{type:'application/javascript'}); url=URL.createObjectURL(blob); worker=new Worker(url); }
    catch(e:any){ resolve({ok:false,logs:[],error:'Could not start execution sandbox: '+(e?.message||e)}); return; }
    const finish=(res:any)=>{ if(done)return; done=true; clearTimeout(timer); try{worker.terminate()}catch{}; try{URL.revokeObjectURL(url)}catch{}; resolve({...res,line:res.stack?extractErrorLine(res.stack):null}); };
    const timer=setTimeout(()=>finish({ok:false,logs:[],error:'Execution timed out (possible infinite loop).'}),timeoutMs);
    worker.onmessage=(e)=>finish(e.data);
    worker.onerror=(e)=>finish({ok:false,logs:[],error:e.message,stack:e.filename?`:${e.lineno}:${e.colno}`:''});
  });
}
function CodeEditorDrawer({q,qType,p,testCases,theme,userId,onClose,onSaveCode,onSaveCode2,onMethod2Passed,onSaveLang,onLangSubmitted,onSubmitSolved,onToggleStatus,onAttempt,ov,onEditBuiltin,animations=true}:{q:any;onAttempt?:()=>void;ov?:QOverride;onEditBuiltin?:()=>void;qType:'dsa'|'placement'|'custom';p?:ProgressRow;testCases:TestCase[];theme:Theme;userId:string;onClose:()=>void;onSaveCode:(code:string)=>void;onSaveCode2:(code:string,opts?:{clear?:boolean})=>void;onMethod2Passed:(code:string)=>Promise<void>;onSaveLang:(lang:ExtraLang,code:string,opts?:{clear?:boolean})=>void;onLangSubmitted:(lang:ExtraLang,code:string)=>Promise<void>;onSubmitSolved:(code:string)=>void;onToggleStatus?:(k:'solved'|'hint_used'|'solution_seen')=>void;animations?:boolean}){
  const storageKey=`${qType}_editor_${userId}_${q.id}`;      // Method 1 local draft (unchanged)
  const storageKey2=`${qType}_editor2_${userId}_${q.id}`;    // Method 2 local draft
  const examples=testCases.slice(0,3);
  const sampleCase=testCases[0];
  const description=ov?.description?.trim()&&qType!=='custom'?ov.description:qType==='dsa'?DSA_DESCRIPTIONS[Number(q.id)]:qType==='placement'?PLACEMENT_DESCRIPTIONS[Number(q.id)]:(q.statement||'');
  // examples SHOWN on screen (your edited ones, or the originals). The test cases that judge your code are never changed by an edit.
  const exTexts=ov?.examples?.length?ov.examples:examples.map(ex=>({input:JSON.stringify(ex.input),output:JSON.stringify(ex.expected)}));
  const howSteps=useMemo(()=>qType==='custom'?[]:parseHowSteps(qType==='dsa'?DSA_HOW[Number(q.id)]:PLACEMENT_HOW[Number(q.id)]),[qType,q.id]);
  const starter1=useMemo(()=>starterCodeFor(q,sampleCase,1),[qType,q.id]);
  const starter2=useMemo(()=>starterCodeFor(q,sampleCase,2),[qType,q.id]);
  type Out={ok:boolean;logs:string[];error?:string;line?:number|null};
  const [method,setMethod]=useState<1|2>(1);               // Method 1 is always the default
  const [code1,setCode1]=useState<string>('');
  const [code2,setCode2]=useState<string>('');
  const [loaded,setLoaded]=useState(false);
  const [out,setOut]=useState<{1:Out|null;2:Out|null}>({1:null,2:null});          // each method keeps its own output
  const [lastRun,setLastRun]=useState<{1:string|null;2:string|null}>({1:null,2:null});
  const [running,setRunning]=useState(false);
  // Custom input (stdin) for the program: one box per language, remembered per question on this device.
  type StdinMap={javascript:string;java:string;python:string};
  const stdinKey=`${qType}_stdin_${userId}_${q.id}`;
  const [stdin,setStdin]=useState<StdinMap>({javascript:'',java:'',python:''});
  useEffect(()=>{ try{ const raw=localStorage.getItem(stdinKey); if(raw){ const v=JSON.parse(raw); setStdin({javascript:String(v.javascript||''),java:String(v.java||''),python:String(v.python||'')}); } }catch{} },[stdinKey]);
  useEffect(()=>{ try{ if(stdin.javascript||stdin.java||stdin.python) localStorage.setItem(stdinKey,JSON.stringify(stdin)); else localStorage.removeItem(stdinKey); }catch{} },[stdin,stdinKey]);
  const [submitting2,setSubmitting2]=useState(false);
  const [notice2,setNotice2]=useState('');
  const [saveState,setSaveState]=useState<'saved'|'saving'>('saved');
  const [hintIndex,setHintIndex]=useState(0);
  const [confirmReset,setConfirmReset]=useState(false);
  const [clipMsg,setClipMsg]=useState('');
  const hints=useMemo(()=>{ const base=hintsFor(q); return ov?.hint?.trim()?[ov.hint.trim(),...base]:base; },[q,ov]);
  const hintShown=Math.min(hintIndex,hints.length);   // always valid, even if the number of hints changes
  useEffect(()=>{ setHintIndex(0); },[hints.join('\u0001')]);   // a hint was added / edited: start the progressive hints again
  const editorRef=useRef<any>(null);
  const skip1Ref=useRef(true), skip2Ref=useRef(true);
  const runRef=useRef<()=>void>(()=>{});
  // ---- Java / Python tabs: their own code, local drafts, outputs and submit status. JavaScript Method 1 / 2 are untouched. ----
  const storageKeyJ=`${qType}_editorJ_${userId}_${q.id}`, storageKeyP=`${qType}_editorP_${userId}_${q.id}`;
  const starterJ=useMemo(()=>starterLangCode(q,sampleCase,'java'),[qType,q.id]);
  const starterP=useMemo(()=>starterLangCode(q,sampleCase,'python'),[qType,q.id]);
  const [lang,setLang]=useState<Lang>('javascript');            // JavaScript (Method 1) is always the default
  const [codeJ,setCodeJ]=useState<string>('');
  const [codeP,setCodeP]=useState<string>('');
  const [outL,setOutL]=useState<{java:RunOut|null;python:RunOut|null}>({java:null,python:null});
  const [lastRunL,setLastRunL]=useState<{java:string|null;python:string|null}>({java:null,python:null});
  const [submittingL,setSubmittingL]=useState(false);
  const [runNote,setRunNote]=useState('');
  const skipJRef=useRef(true), skipPRef=useRef(true);
  // Resolve the starting code of BOTH methods ONCE per question: server copy (any device) vs this browser's own
  // unsynced draft — the newer one wins. Never falls back to the starter while a saved copy exists.
  useEffect(()=>{
    const read=(key:string)=>{ try{ const raw=localStorage.getItem(key); return raw?JSON.parse(raw):null; }catch{ return null; } };
    const pick=(serverCode:string|null|undefined,serverTs:string|null|undefined,draft:any,starter:string)=>{
      if(serverCode && draft?.code) return (serverTs && draft.updatedAt && new Date(serverTs)>new Date(draft.updatedAt))?serverCode:draft.code;
      if(serverCode) return serverCode;
      if(draft?.code) return draft.code;
      return starter;
    };
    skip1Ref.current=true; skip2Ref.current=true;
    setCode1(pick(p?.code,p?.code_updated_at,read(storageKey),starter1));
    setCode2(pick(p?.code2,p?.code2_updated_at,read(storageKey2),starter2));
    setOut({1:null,2:null}); setLastRun({1:null,2:null}); setHintIndex(0); setMethod(1);
    setLoaded(true);
  },[storageKey]);
  useEffect(()=>{
    const read=(key:string)=>{ try{ const raw=localStorage.getItem(key); return raw?JSON.parse(raw):null; }catch{ return null; } };
    skipJRef.current=true; skipPRef.current=true;
    setCodeJ(pickCode(p?.java_code,p?.java_updated_at,read(storageKeyJ),starterJ));
    setCodeP(pickCode(p?.python_code,p?.python_updated_at,read(storageKeyP),starterP));
    setOutL({java:null,python:null}); setLastRunL({java:null,python:null}); setLang('javascript');
  },[storageKey]);
  // Java / Python autosave (own draft + own database columns). Only real edits are saved, never an untouched starter.
  useEffect(()=>{
    if(!loaded) return;
    if(skipJRef.current){ skipJRef.current=false; return; }
    setSaveState('saving');
    const t=setTimeout(()=>{
      try{ localStorage.setItem(storageKeyJ,JSON.stringify({code:codeJ,updatedAt:new Date().toISOString()})); }catch{}
      if(codeJ.trim() && codeJ.trim()!==starterJ.trim()) onSaveLang('java',codeJ);
      setSaveState('saved');
    },700);
    return ()=>clearTimeout(t);
  },[codeJ,loaded,storageKeyJ]);
  useEffect(()=>{
    if(!loaded) return;
    if(skipPRef.current){ skipPRef.current=false; return; }
    setSaveState('saving');
    const t=setTimeout(()=>{
      try{ localStorage.setItem(storageKeyP,JSON.stringify({code:codeP,updatedAt:new Date().toISOString()})); }catch{}
      if(codeP.trim() && codeP.trim()!==starterP.trim()) onSaveLang('python',codeP);
      setSaveState('saved');
    },700);
    return ()=>clearTimeout(t);
  },[codeP,loaded,storageKeyP]);
  // Method 1 autosave (existing behaviour)
  useEffect(()=>{
    if(!loaded) return;
    if(skip1Ref.current){ skip1Ref.current=false; return; }
    setSaveState('saving');
    const t=setTimeout(()=>{
      try{ localStorage.setItem(storageKey,JSON.stringify({code:code1,updatedAt:new Date().toISOString()})); }catch{}
      if(code1.trim()) onSaveCode(code1);
      setSaveState('saved');
    },700);
    return ()=>clearTimeout(t);
  },[code1,loaded,storageKey]);
  // Method 2 autosave (own draft + own database column). Only real edits are saved; an empty or untouched
  // starter is never written over a saved solution.
  useEffect(()=>{
    if(!loaded) return;
    if(skip2Ref.current){ skip2Ref.current=false; return; }
    setSaveState('saving');
    const t=setTimeout(()=>{
      try{ localStorage.setItem(storageKey2,JSON.stringify({code:code2,updatedAt:new Date().toISOString()})); }catch{}
      if(code2.trim() && code2.trim()!==starter2.trim()) onSaveCode2(code2);
      setSaveState('saved');
    },700);
    return ()=>clearTimeout(t);
  },[code2,loaded,storageKey2]);

  const runLang=async()=>{
    const l=lang as ExtraLang; const c=l==='java'?codeJ:codeP;
    setRunning(true); setOutL(o=>({...o,[l]:null})); setRunNote('');
    const res=await runLanguage(l,c,setRunNote,stdin[l]);
    setOutL(o=>({...o,[l]:res})); setLastRunL(x=>({...x,[l]:c})); setRunning(false); setRunNote('');
  };
  // Java / Python Submit: same rules as JavaScript Method 2 — run the code, show the real output / error, save it and
  // mark this version as submitted. A wrong answer or an error never blocks it. (If the code could not be executed at all —
  // offline, runner not set up — it is saved but NOT marked submitted.)
  const submitLang=async()=>{
    if(submittingL||running||submitting2) return;
    onAttempt?.();
    const l=lang as ExtraLang; const c=l==='java'?codeJ:codeP; const st=l==='java'?starterJ:starterP; const name=`${LANG_LABEL[l]} Method`;
    if(!c.trim()){ setNotice2(`Write your ${name} solution first.`); setTimeout(()=>setNotice2(''),2200); return; }
    setSubmittingL(true); setOutL(o=>({...o,[l]:null})); setRunNote('');
    try{
      const res=await runLanguage(l,c,setRunNote,stdin[l]);
      setOutL(o=>({...o,[l]:res})); setLastRunL(x=>({...x,[l]:c})); setRunNote('');
      if(res.infra){
        if(c.trim()!==st.trim()) onSaveLang(l,c);
        setNotice2(`Couldn't run your code, so ${name} was not marked as submitted. Your code is saved.`); setTimeout(()=>setNotice2(''),4500);
      } else await onLangSubmitted(l,c);
    } finally { setSubmittingL(false); }
  };
  const code=method===1?code1:code2;
  const run=async()=>{
    if(running||submitting2||submittingL) return;
    onAttempt?.();
    if(lang!=='javascript'){ await runLang(); return; }
    const m=method, c=m===1?code1:code2;            // runs ONLY the selected method's code
    setRunning(true); setOut(o=>({...o,[m]:null}));
    const res=await runInWorker(c,3000,stdin.javascript);
    setOut(o=>({...o,[m]:res})); setLastRun(l=>({...l,[m]:c})); setRunning(false);
  };
  runRef.current=run;
  // Method 2 Submit: completely independent of Method 1 and of the test cases. It simply executes the code,
  // shows the real output / console.log lines / runtime error, and saves the code. A wrong answer or a
  // runtime error never blocks it - there is no expected output to compare with.
  const submit2=async()=>{
    if(submitting2||running) return;
    onAttempt?.();
    const c=code2;
    if(!c.trim()){ setNotice2('Write your Method 2 solution first.'); setTimeout(()=>setNotice2(''),2200); return; }
    setSubmitting2(true);
    try{
      const res=await runInWorker(c,3000,stdin.javascript);
      setOut(o=>({...o,2:res})); setLastRun(l=>({...l,2:c}));
      await onMethod2Passed(c);   // saves the code + marks this version as submitted (whatever the output was)
    } finally { setSubmitting2(false); }
  };
  const doReset=()=>{
    setConfirmReset(false);
    const now=new Date().toISOString();
    if(lang!=='javascript'){
      const l=lang as ExtraLang; const st=l==='java'?starterJ:starterP;
      if((l==='java'?codeJ:codeP)!==st) (l==='java'?skipJRef:skipPRef).current=true;
      (l==='java'?setCodeJ:setCodeP)(st);
      setOutL(o=>({...o,[l]:null})); setLastRunL(x=>({...x,[l]:null}));
      try{ localStorage.setItem(l==='java'?storageKeyJ:storageKeyP,JSON.stringify({code:st,updatedAt:now})); }catch{}
      onSaveLang(l,'',{clear:true});               // explicit reset: clears the saved solution and its submitted tick
      return;
    }
    if(method===1){
      skip1Ref.current=true; setCode1(starter1); setOut(o=>({...o,1:null})); setLastRun(l=>({...l,1:null}));
      try{ localStorage.setItem(storageKey,JSON.stringify({code:starter1,updatedAt:now})); }catch{}
    } else {
      skip2Ref.current=true; setCode2(starter2); setOut(o=>({...o,2:null})); setLastRun(l=>({...l,2:null}));
      try{ localStorage.setItem(storageKey2,JSON.stringify({code:starter2,updatedAt:now})); }catch{}
      onSaveCode2('',{clear:true});                 // explicit reset: clears the saved Method 2 solution and its tick
    }
  };
  // ---- mobile-friendly clipboard tools (use Monaco's own selection/edit API) ----
  const say=(m:string)=>{ setClipMsg(m); setTimeout(()=>setClipMsg(''),2600); };
  const selAll=()=>{ const ed=editorRef.current; const model=ed?.getModel?.(); if(!ed||!model) return; ed.focus(); ed.setSelection(model.getFullModelRange()); say('Selected all code'); };
  const selectedText=()=>{ const ed=editorRef.current; const model=ed?.getModel?.(); const sel=ed?.getSelection?.(); return (model&&sel&&!sel.isEmpty())?model.getValueInRange(sel):''; };
  const doCopy=async()=>{
    const ed=editorRef.current; const model=ed?.getModel?.(); if(!ed||!model) return;
    const sel=selectedText(); const text=sel||model.getValue();
    try{ await navigator.clipboard.writeText(text); say(sel?'Copied selection':'Copied all code'); }
    catch{ ed.focus(); if(!sel) ed.setSelection(model.getFullModelRange()); let ok=false; try{ ok=document.execCommand('copy'); }catch{} say(ok?'Copied':'Clipboard blocked — long-press the selection and choose Copy'); }
  };
  const doCut=async()=>{
    const ed=editorRef.current; if(!ed) return;
    const sel=selectedText(); if(!sel){ say('Select some code first, then tap Cut'); return; }
    try{ await navigator.clipboard.writeText(sel); ed.executeEdits('toolbar',[{range:ed.getSelection(),text:'',forceMoveMarkers:true}]); ed.pushUndoStop(); ed.focus(); say('Cut'); }
    catch{ say('Clipboard blocked — nothing was cut'); }
  };
  const doPaste=async()=>{
    const ed=editorRef.current; if(!ed) return;
    try{
      const text=await navigator.clipboard.readText();
      if(!text){ say('Clipboard is empty'); return; }
      ed.executeEdits('toolbar',[{range:ed.getSelection(),text,forceMoveMarkers:true}]); ed.pushUndoStop(); ed.focus(); say('Pasted');
    }catch{ ed.focus(); say('Browser blocked clipboard access — long-press in the editor and choose Paste'); }
  };
  // Explicit Save for whichever tab is open (autosave keeps working too).
  const saveNow=()=>{
    const now=new Date().toISOString();
    let c:string, key:string, starter:string, doSave:(x:string)=>void, label:string;
    if(lang==='java'){ c=codeJ; key=storageKeyJ; starter=starterJ; doSave=(x)=>onSaveLang('java',x); label='Java Method'; }
    else if(lang==='python'){ c=codeP; key=storageKeyP; starter=starterP; doSave=(x)=>onSaveLang('python',x); label='Python Method'; }
    else if(method===1){ c=code1; key=storageKey; starter=''; doSave=(x)=>onSaveCode(x); label='Method 1'; }
    else { c=code2; key=storageKey2; starter=starter2; doSave=(x)=>onSaveCode2(x); label='Method 2'; }
    try{ localStorage.setItem(key,JSON.stringify({code:c,updatedAt:now})); }catch{}
    if(c.trim() && c.trim()!==starter.trim()){ doSave(c); say(`${label} saved`); } else say('Nothing to save yet — write some code first');
    setSaveState('saved');
  };
  const beforeMount=(monaco:any)=>{ Object.values(MONACO_THEME_MAP).forEach(t=>monaco.editor.defineTheme(t.name,{base:t.base,inherit:true,rules:[],colors:t.colors})); const ts=monaco.languages?.typescript ?? monaco.typescript; ts?.javascriptDefaults?.setDiagnosticsOptions?.({noSemanticValidation:false,noSyntaxValidation:false}); };
  const monacoThemeName=MONACO_THEME_MAP[theme]?.name||'dph-sepia';

  // ---- status ----
  const matched1=qType==='custom' ? !!(out[1]?.ok && code1===lastRun[1]) : (out[1]?.ok && sampleCase && code1===lastRun[1] ? outputMatchesExpected(out[1]!.logs,sampleCase.expected) : false);
  const matched2=!!(out[2]?.ok && code2===lastRun[2]);   // Method 2: 'ran without errors' only - no expected-output check
  const matchedL=lang!=='javascript' && !!(outL[lang]?.ok && (lang==='java'?codeJ:codeP)===lastRunL[lang]);   // Java / Python: 'ran without errors' only
  const matched=lang!=='javascript'?matchedL:(method===1?matched1:matched2);
  const m2Saved=code2.trim()!=='' && code2.trim()!==starter2.trim();
  const m2Passed=m2Saved && !!p?.code2_passed_hash && p.code2_passed_hash===hashCode(code2);
  const m2Stale=!!p?.code2_passed_hash && !m2Passed;           // passed once, but the code has changed since
  const m2Status:'empty'|'saved'|'stale'|'passed'=m2Passed?'passed':m2Stale?'stale':m2Saved?'saved':'empty';
  const m2Title={empty:'Method 2 is empty',saved:'Method 2 saved — not submitted yet',stale:'Code changed since last submit',passed:'Method 2 submitted'}[m2Status];
  const jStatus=langStatus(codeJ,starterJ,p?.java_passed_hash), pStatus=langStatus(codeP,starterP,p?.python_passed_hash);
  const langTitle=(name:string,st:string)=>(({empty:`${name} is empty`,saved:`${name} saved — not submitted yet`,stale:'Code changed since last submit',passed:`${name} submitted`}) as Record<string,string>)[st];
  const shownCode=lang==='java'?codeJ:lang==='python'?codeP:code;
  const activeOut:RunOut|null=lang==='javascript'?out[method]:outL[lang];
  const [mobileView,setMobileView]=useState<'problem'|'code'>('problem');
  const [focusEd,setFocusEd]=useFlag('dph_editor_focus',false);   // hide the problem panel on desktop → editor full width
  return <div className="overlay editor-overlay"><div className="editor-modal" data-mobile-view={mobileView} data-focus={focusEd?'1':'0'}>
    <button className="mobile-view-toggle" onClick={()=>setMobileView(v=>v==='problem'?'code':'problem')}>
      {mobileView==='problem' ? <><Code2 size={15}/> Open Code Editor</> : <><ArrowLeft size={15}/> View Problem</>}
    </button>
    <button className="close editor-modal-close" onClick={onClose}><X size={18}/></button>
    <div className="editor-left">
      <div className="eyebrow">Q{qType==='custom'?q.serial:q.id} · {q.difficulty?.toUpperCase()}</div>
      <h2>{q.title}</h2>
      {onEditBuiltin && <button type="button" className="notes-btn edit-q-btn" onClick={onEditBuiltin}><Pencil size={14}/> Edit question</button>}
      <div className="chips editor-left-chips">{qType==='placement'&&<PriorityBadge priority={q.priority}/>}{(q.topic||q.section)&&<Badge>{q.topic||q.section}</Badge>}{q.pattern&&<Badge>{q.pattern}</Badge>}{q.source&&<Badge tone="purple">{q.source}</Badge>}</div>
      <div className="editor-tracker"><StatusPill qkey={REV.qkeyFor(qType,String(q.id))}/>{onToggleStatus&&<StatusButtons p={p} onToggle={onToggleStatus}/>}</div>
      {qType!=='custom' && description && <p className="editor-description">{description}</p>}
      {qType==='custom' && <CustomProblemView q={q} p={p} onReveal={onToggleStatus}/>}
      <WhatToDo steps={howSteps}/>
      {exTexts.length===0 && qType!=='custom' && <div className="info-box"><span className="ghost">No sample examples available for this question yet.</span></div>}
      {exTexts.map((ex,i)=><div className="info-box example-box" key={i}>
        <div className="info-label">EXAMPLE {i+1}</div>
        <div className="example-line"><strong>Input:</strong> <code>{ex.input}</code></div>
        <div className="example-line"><strong>Output:</strong> <code>{ex.output}</code></div>
      </div>)}
      <div className="info-box hint-preview-box"><div className="info-label"><Lightbulb size={13}/> HINT AVAILABLE</div><p>{hints[0]}</p></div>
    </div>
    <div className="editor-right">
      <div className="editor-tabs-row">
        <div className="method-tabs" role="tablist" aria-label="Solution method">
          <select className="editor-lang lang-select" value={lang} aria-label="Language" onChange={(e)=>setLang(e.target.value as Lang)}>
            <option value="javascript">JavaScript</option><option value="java">Java</option><option value="python">Python</option>
          </select>
          <button role="tab" aria-selected={lang==='javascript'&&method===1} className={`method-tab ${lang==='javascript'&&method===1?'on':''}`} onClick={()=>{ setLang('javascript'); setMethod(1); }}>Method 1{p?.solved&&<span className="m-ico ok" title="Solved" aria-label="Solved"><Check size={12}/></span>}</button>
          <button role="tab" aria-selected={lang==='javascript'&&method===2} className={`method-tab ${lang==='javascript'&&method===2?'on':''}`} onClick={()=>{ setLang('javascript'); setMethod(2); }}>Method 2
            <span className={`m-ico m-${m2Status}`} title={m2Title} aria-label={m2Title}>{m2Status==='passed'?<Check size={12}/>:m2Status==='stale'?'!':null}</span>
          </button>
          <button role="tab" aria-selected={lang==='java'} className={`method-tab ${lang==='java'?'on':''}`} onClick={()=>setLang('java')}>Java Method
            <span className={`m-ico m-${jStatus}`} title={langTitle('Java Method',jStatus)} aria-label={langTitle('Java Method',jStatus)}>{jStatus==='passed'?<Check size={12}/>:jStatus==='stale'?'!':null}</span>
          </button>
          <button role="tab" aria-selected={lang==='python'} className={`method-tab ${lang==='python'?'on':''}`} onClick={()=>setLang('python')}>Python Method
            <span className={`m-ico m-${pStatus}`} title={langTitle('Python Method',pStatus)} aria-label={langTitle('Python Method',pStatus)}>{pStatus==='passed'?<Check size={12}/>:pStatus==='stale'?'!':null}</span>
          </button>
        </div>
        <div className="editor-row-actions">
          <button type="button" className="editor-focus-toggle" onClick={()=>setFocusEd()} aria-pressed={focusEd} title={focusEd?'Show the problem again':'Hide the problem — editor full width'}>{focusEd?<PanelLeftOpen size={15}/>:<PanelLeftClose size={15}/>} {focusEd?'Show problem':'Full editor'}</button>
          <button className="primary" disabled={running||submitting2||submittingL} onClick={run}><Play size={15}/> {running?'Running…':'Run Code'}</button>
        </div>
      </div>
      <div className="editor-tools" role="toolbar" aria-label="Editor tools">
        <button className="thought-btn" onClick={selAll}>Select all</button>
        <button className="thought-btn" onClick={doCopy}><Copy size={13}/> Copy</button>
        <button className="thought-btn" onClick={doCut}>Cut</button>
        <button className="thought-btn" onClick={doPaste}>Paste</button>
        {clipMsg && <span className="clip-msg" role="status">{clipMsg}</span>}
      </div>
      <div className="editor-shell">
        {loaded ? <MonacoEditor
          height="100%"
          language={lang}
          theme={monacoThemeName}
          path={lang==='java'?`${qType}-${q.id}-java.java`:lang==='python'?`${qType}-${q.id}-python.py`:`${qType}-${q.id}-m${method}.js`}
          value={shownCode}
          beforeMount={beforeMount}
          onMount={(editor:any)=>{ editorRef.current=editor; editor.addCommand(2048|3,()=>runRef.current()); }}
          onChange={(v:string|undefined)=>{ const val=v||''; const uri=String(editorRef.current?.getModel?.()?.uri||''); if(uri.endsWith('-java.java')) setCodeJ(val); else if(uri.endsWith('-python.py')) setCodeP(val); else if(uri.endsWith('-m2.js')) setCode2(val); else setCode1(val); }}
          options={{minimap:{enabled:false},fontSize:13,tabSize:lang==='javascript'?2:4,automaticLayout:true,scrollBeyondLastLine:false,wordWrap:'on',padding:{top:8,bottom:8},smoothScrolling:animations,cursorSmoothCaretAnimation:animations?'on':'off',cursorBlinking:animations?'blink':'solid'}}
        /> : <div className="editor-loading">Loading your saved code…</div>}
      </div>
      {lang!=='javascript' && (lang==='java'?jStatus:pStatus)==='stale' && <div className="method-note" role="status">{LANG_LABEL[lang]} Method changed after your last submit — submit again to save this version.</div>}
      {lang==='javascript' && method===2 && m2Stale && <div className="method-note" role="status">Method 2 changed after your last submit — submit again to save this version.</div>}
      {notice2 && <div className="method-note warn" role="status">{notice2}</div>}
      <div className="editor-io-panel editor-stdin-panel">
        <div className="editor-io-label">CUSTOM INPUT (STDIN) · {lang==='java'?'READ WITH SCANNER(SYSTEM.IN)':lang==='python'?'READ WITH INPUT()':'READ WITH READLINE / FS.READFILESYNC(0)'}</div>
        <textarea className="editor-io-box editor-stdin" value={stdin[lang as keyof StdinMap]} maxLength={20000} spellCheck={false} aria-label="Custom input"
          onChange={(e)=>{ const v=e.target.value; setStdin(s=>({...s,[lang]:v})); }}
          placeholder={lang==='java'?'Type the input here, one value or line per line — e.g.\n5\nAda':lang==='python'?'Type the input here, one line per input() call — e.g.\n5\nAda':'Type the input here — e.g.\n5\nAda'}/>
      </div>
      <div className="editor-io-panel">
        <div className="editor-io-label">OUTPUT · {lang==='javascript'?`METHOD ${method}`:`${LANG_LABEL[lang].toUpperCase()} METHOD`} {matched && <span className="match-tick"><Check size={13}/> {lang!=='javascript'||qType==='custom'?'Ran successfully':method===1?'Matches expected output':'Ran successfully'}</span>}</div>
        <div className="editor-io-box editor-output">
          {!activeOut && <span className="ghost">{(running||submittingL)&&runNote?runNote:'Run your code to see output here.'}</span>}
          {activeOut && activeOut.ok && <><div className={`output-status ${matched?'ok':''}`}>{matched?<><Check size={13}/> Code executed successfully</>:'Code executed'}</div>{activeOut.logs.length===0?<div className="ghost">{lang==='java'?'(no output — use System.out.println() to print your answer)':lang==='python'?'(no output — use print() to print your answer)':'(no console output — use console.log to print your answer)'}</div>:activeOut.logs.map((l,i)=><div key={i}>{l}</div>)}</>}
          {activeOut && !activeOut.ok && <><div className="output-status err">⚠ {activeOut.error}{activeOut.line?` (around line ${activeOut.line} in your code)`:''}</div>{activeOut.logs.map((l,i)=><div key={i}>{l}</div>)}</>}
        </div>
      </div>
      <div className="smart-hint-panel"><div className="info-label"><Lightbulb size={13}/> SMART HINT</div><p>{hintShown===0?'Click "Show next hint" below for a progressive hint — it won\'t give away the full solution.':hints[hintShown-1]}</p></div>
      <div className="editor-hint-row">
        <span className="save-line">{saveState==='saving'?'Saving…':'Saved ✓'}</span>
        <div className="editor-hint-actions">
          <button className="primary run-sticky" disabled={running||submitting2||submittingL} onClick={run}><Play size={14}/> Run</button>
          <button className="notes-btn" onClick={saveNow}><Save size={14}/> Save</button>
          {hintShown<hints.length && <button className="notes-btn" onClick={()=>{ if(hintShown===0 && onToggleStatus && !p?.hint_used && !p?.solution_seen) onToggleStatus('hint_used'); setHintIndex(hintShown+1); }}><Lightbulb size={14}/> Show next hint ({hintShown}/{hints.length})</button>}
          {!confirmReset && <button className="notes-btn" onClick={()=>setConfirmReset(true)}><RotateCcw size={14}/> Reset Code</button>}
          {confirmReset && <span className="reset-confirm">Reset {lang!=='javascript'?`your ${LANG_LABEL[lang]}`:method===2?'Method 2':'your'} code? <button className="notes-btn" onClick={()=>setConfirmReset(false)}>Cancel</button><button className="danger-btn" onClick={doReset}>Reset</button></span>}
          {lang!=='javascript'
            ? <button className="primary submit-btn submit2" disabled={submittingL||running} title="Runs your code, shows its output and saves it" onClick={submitLang}>{submittingL?<><span className="mini-spin"/> Running…</>:<><Check size={15}/> Submit</>}</button>
            : method===1
            ? <button className="primary submit-btn" disabled={!matched1} title={matched1?'Mark this question solved':'Run your code and match the expected output first'} onClick={()=>onSubmitSolved(code1)}><Check size={15}/> Submit</button>
            : <button className="primary submit-btn submit2" disabled={submitting2||running} title="Runs Method 2, shows its output and saves it" onClick={submit2}>{submitting2?<><span className="mini-spin"/> Running…</>:<><Check size={15}/> Submit</>}</button>}
        </div>
      </div>
      <RevisionPanel qkey={REV.qkeyFor(qType,String(q.id))} className="in-editor-bottom"/>
    </div>
  </div></div>;
}


function AddQuestion({onClose,onSave}:any){
  const [f,setF]=useState<QForm>(EMPTY_QFORM); const [saving,setSaving]=useState(false);
  const submit=async()=>{ if(!f.title.trim()||saving) return; setSaving(true); await onSave(qFormPayload(f)); setSaving(false); };
  return <div className="overlay"><aside className="drawer add-drawer"><div className="drawer-head"><div><div className="eyebrow">CUSTOM PRACTICE</div><h2>Add question</h2></div><button className="close" onClick={onClose}><X size={18}/></button></div>
    <QuestionFields f={f} setF={setF}/>
    <button className="primary wide" disabled={!f.title.trim()||saving} onClick={submit}>{saving?<><span className="mini-spin"/> Saving…</>:<><Plus size={17}/> Save Question</>}</button></aside></div>;
}
function AddCoveredQuestion({onClose,onSave}:any){
  const [f,setF]=useState<QForm>(EMPTY_QFORM);
  const [saving,setSaving]=useState(false);
  const submit=async()=>{ if(!f.title.trim()||saving) return; setSaving(true); await onSave(qFormPayload(f)); setSaving(false); };
  return <div className="overlay"><aside className="drawer add-drawer"><div className="drawer-head"><div><div className="eyebrow">COVERED QUESTION</div><h2>Add question</h2></div><button className="close" onClick={onClose}><X size={18}/></button></div>
    <QuestionFields f={f} setF={setF}/>
    <button className="primary wide" disabled={!f.title.trim()||saving} onClick={submit}>{saving?<><span className="mini-spin"/> Saving…</>:<><Plus size={17}/> Save Question</>}</button></aside></div>;
}
function EditQuestion({q,onClose,onSave,onDelete}:any){
  const [f,setF]=useState<QForm>(()=>qFormFrom(q));
  return <div className="overlay"><aside className="drawer add-drawer"><div className="drawer-head"><div><div className="eyebrow">CUSTOM PRACTICE</div><h2>Edit question</h2></div><button className="close" onClick={onClose}><X size={18}/></button></div>
    <QuestionFields f={f} setF={setF}/>
    <div className="edit-footer"><button className="danger-btn" onClick={onDelete}>Delete</button><button className="primary" disabled={!f.title.trim()} onClick={()=>onSave({...qFormPayload(f),updated_at:new Date().toISOString()})}>Save changes</button></div></aside></div>;
}
function Login({supa}:any){const [mode,setMode]=useState<'login'|'register'|'reset'>('login');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [name,setName]=useState('');const [msg,setMsg]=useState('');const submit=async()=>{setMsg('');let r:any;if(mode==='register')r=await supa.auth.signUp({email,password,options:{data:{display_name:name||'Student'}}});else if(mode==='reset')r=await supa.auth.resetPasswordForEmail(email,{redirectTo:`${location.origin}/update-password`});else r=await supa.auth.signInWithPassword({email,password});setMsg(r.error?.message|| (mode==='reset'?'Reset email sent. Check your inbox.':mode==='register'?'Account created — check email verification if enabled.':''));};return <div className="auth-screen"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark"><Sparkles size={17}/></div><div><strong>DSA Progress Hub</strong><small>DSA + Placement workspace</small></div></div><div className="auth-tabs"><button className={mode==='login'?'on':''} onClick={()=>setMode('login')}>Login</button><button className={mode==='register'?'on':''} onClick={()=>setMode('register')}>Register</button><button className={mode==='reset'?'on':''} onClick={()=>setMode('reset')}>Reset</button></div>{mode==='register'&&<input placeholder="Display name" value={name} onChange={e=>setName(e.target.value)}/>}<input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/>{mode!=='reset'&&<input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)}/>}<button className="primary wide" onClick={submit}>{mode==='login'?'Login':mode==='register'?'Create account':'Send reset email'}</button>{msg&&<p className="auth-msg">{msg}</p>}<p className="auth-foot">Your official DSA (355) and Placement (281) progress are stored separately.</p></div></div>}
function AuthRequired({onRefresh}:{onRefresh:()=>void}){return <div className="auth-screen"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark"><Sparkles size={17}/></div><div><strong>DSA Progress Hub</strong><small>Supabase connection required</small></div></div><h2>Connect your database</h2><p>Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> from your Supabase project, then reload.</p><button className="primary wide" onClick={onRefresh}><RefreshCw size={17}/> Reload</button></div></div>}

// The structured question fields (and Covered Questions) need the v28 columns; say so clearly instead of showing a raw database error.
function questionDbError(msg:string):string{
  return /\b(kind|input_format|output_format|example|hint|solution)\b/i.test(msg||'')
    ? 'Questions need the new database columns — run supabase/schema.sql in the Supabase SQL editor first'
    : (msg||'Could not save the question');
}
