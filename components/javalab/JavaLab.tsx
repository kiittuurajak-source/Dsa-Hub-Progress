'use client';
// Java DSA Lab — the module opened from the sidebar. Dashboard with 7 cards, each opening its own hub, plus the Java Revision Tracker.
// Progress lives in its own Supabase tables and is completely separate from DSA / Placement / Technical Round statistics.
import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Bookmark, Boxes, Brain, CalendarClock, Check, Compass, Gauge, Layers, RefreshCw, Target, WifiOff } from 'lucide-react';
import { ARRSTR, COMPLEXITY, LOGIC, OOPS, PATTERNS, QUESTION_BY_KEY, type LabQuestion } from '@/lib/javalab/data';
import { ROADMAP, roadmapKey } from '@/lib/javalab/roadmap';
import { activitySeries, activityStreak, bankStats, complexityStats, hasNotes, topicStats } from '@/lib/javalab/stats';
import { buildReminders, type Reminder, type TrackerRow } from '@/lib/revision';
import type { ItemRow } from '@/lib/javalab/sync';
import { RevisionPage, RevisionProvider, type RevisionCtx } from '@/components/RevisionTracker';
import { useJavaLabStore, type JavaLabStore } from './useJavaLabStore';
import { Bar, BarChart, Chip, Empty, LabBoundary, Ring } from './ui';
import { QuestionBrowser, QuestionRow } from './QuestionBrowser';
import { QuestionDrawer } from './QuestionDrawer';
import { JavaEditor, type MonacoKit, type RunOut } from './JavaEditor';
import { ComplexityPractice } from './ComplexityPractice';
import { GuideView, guideKeys } from './GuideView';
import { RoadmapHub } from './RoadmapHub';
import { PatternHub } from './PatternHub';

type View = 'home' | 'logic' | 'arrays' | 'complexity' | 'guide' | 'roadmap' | 'patterns' | 'oops' | 'revision' | 'saved';
const TITLES: Record<View, string> = { home: 'Java DSA Lab', logic: 'Logic Mastery', arrays: 'Arrays & Strings Practice Hub', complexity: 'Complexity Analysis – Practice Set', guide: 'Time Complexity Master Guide', roadmap: 'DSA Learning Hub', patterns: 'DSA Pattern Identification', oops: 'Java OOPS – Interview Preparation Hub', revision: 'Java Revision Tracker', saved: 'Bookmarks & Notes' };

function SyncPill({ store }: { store: JavaLabStore }) {
  const s = store.sync;
  const text = s === 'saved' ? 'All changes saved' : s === 'saving' ? 'Saving…' : s === 'offline' ? 'Offline — saved on this device, will sync' : s === 'setup' ? 'Database setup needed' : `Could not save${store.syncError ? `: ${store.syncError}` : ''}`;
  return <span className={`jl-sync s-${s}`} role="status">{s === 'offline' ? <WifiOff size={13} /> : s === 'saved' ? <Check size={13} /> : null}{text}</span>;
}

export function JavaLab({ supa, userId, kit, runJava }: { supa: any; userId?: string; kit: MonacoKit; runJava: (code: string, input: string) => Promise<RunOut> }) {
  const store = useJavaLabStore(supa, userId);
  const [view, setView] = useState<View>('home');
  const [drawerQ, setDrawerQ] = useState<LabQuestion | null>(null);
  const [editorQ, setEditorQ] = useState<LabQuestion | null>(null);
  const st = store.state;

  const openQ = (q: LabQuestion) => { setDrawerQ(q); };
  const openEditor = (q: LabQuestion) => { setDrawerQ(null); setEditorQ(q); };
  const rev: RevisionCtx = useMemo(() => ({ ...store.revBase, open: (qkey: string) => { const q = QUESTION_BY_KEY[qkey]; if (q) { if (q.kind === 'oops') setDrawerQ(q); else { setDrawerQ(null); setEditorQ(q); } } } }), [store.revBase]);

  // ---- statistics (all from saved rows) ----
  const logic = useMemo(() => bankStats(LOGIC, st.items, st.topics), [st.items, st.topics]);
  const arrs = useMemo(() => bankStats(ARRSTR, st.items, st.topics), [st.items, st.topics]);
  const oops = useMemo(() => bankStats(OOPS, st.items, st.topics), [st.items, st.topics]);
  const cx = useMemo(() => complexityStats(COMPLEXITY, st.complexity), [st.complexity]);
  const guide = useMemo(() => topicStats(guideKeys(), st.topics), [st.topics]);
  const road = useMemo(() => topicStats(ROADMAP.map((t) => roadmapKey(t.id)), st.topics), [st.topics]);
  const pats = useMemo(() => topicStats(PATTERNS.map((p) => `pattern:${p.id}`), st.topics), [st.topics]);
  const reminders: Reminder[] = useMemo(() => buildReminders(Object.values(st.tracker) as TrackerRow[], store.today, store.revBase.resolve), [st.tracker, store.today, store.revBase.resolve]);
  const late = reminders.filter((r) => r.state === 'overdue').length, due = reminders.filter((r) => r.state === 'due').length, soon = reminders.length - late - due;
  const series = useMemo(() => activitySeries(st.activity, 14, store.today), [st.activity, store.today]);
  const streak = activityStreak(st.activity, store.today);
  const solvedAll = logic.overall.solved + arrs.overall.solved; const codingTotal = logic.overall.total + arrs.overall.total;
  const marked = (Object.values(st.items) as ItemRow[]).filter((i) => i.bookmarked && QUESTION_BY_KEY[i.qkey]); const noted = (Object.values(st.items) as ItemRow[]).filter((i) => hasNotes(i) && QUESTION_BY_KEY[i.qkey]);
  const topicsDone = guide.learned + road.learned + pats.learned, topicsTotal = guide.total + road.total + pats.total;

  const cards: { id: View; icon: React.ReactNode; title: string; sub: string; line: string; pct: number; tone: 'accent' | 'good' | 'info' | 'purple' | 'hint' }[] = [
    { id: 'logic', icon: <Brain size={22} />, title: 'Logic Mastery', sub: '6 phases · 280 questions', line: `${logic.overall.solved}/${logic.overall.total} solved · ${logic.overall.attempted} attempted`, pct: logic.overall.pct, tone: 'accent' },
    { id: 'arrays', icon: <Layers size={22} />, title: 'Arrays & Strings Practice Hub', sub: '6 phases · 210 questions', line: `${arrs.overall.solved}/${arrs.overall.total} solved · ${arrs.tasks.done}/${arrs.tasks.total} operation tasks`, pct: arrs.overall.pct, tone: 'good' },
    { id: 'complexity', icon: <Gauge size={22} />, title: 'Complexity Analysis – Practice Set', sub: '25 questions · pick the Big-O', line: `${cx.answered}/${cx.total} answered · accuracy ${cx.accuracy}%`, pct: Math.round((cx.answered / cx.total) * 100), tone: 'info' },
    { id: 'guide', icon: <BookOpen size={22} />, title: 'Time Complexity Master Guide', sub: 'Hinglish guide · tables · flowcharts', line: `${guide.learned}/${guide.total} parts read`, pct: guide.pct, tone: 'hint' },
    { id: 'roadmap', icon: <Compass size={22} />, title: 'DSA Learning Hub', sub: '21 topics · 2 phases', line: `${road.learned}/${road.total} topics completed`, pct: road.pct, tone: 'purple' },
    { id: 'patterns', icon: <Target size={22} />, title: 'DSA Pattern Identification', sub: '15 patterns · decision trees', line: `${pats.learned}/${pats.total} learned · ${pats.revised} revised`, pct: pats.pct, tone: 'good' },
    { id: 'oops', icon: <Boxes size={22} />, title: 'Java OOPS – Interview Preparation Hub', sub: '8 stages · 12 categories · 140 questions', line: `${oops.overall.solved}/${oops.overall.total} completed`, pct: oops.overall.pct, tone: 'accent' },
  ];

  const body = (() => {
    if (view === 'logic') return <QuestionBrowser bank={LOGIC} store={store} onOpen={openQ} coding title="Logic Mastery" intro="Build programming logic phase by phase — from simple conditions to full problem solving." />;
    if (view === 'arrays') return <QuestionBrowser bank={ARRSTR} store={store} onOpen={openQ} coding title="Arrays & Strings Practice Hub" intro="Phase-wise and category-wise array and string practice with operation checklists." />;
    if (view === 'oops') return <QuestionBrowser bank={OOPS} store={store} onOpen={openQ} coding={false} title="Java OOPS – Interview Preparation Hub" intro="English and Hinglish answers with Java code examples, stage by stage." />;
    if (view === 'complexity') return <ComplexityPractice store={store} />;
    if (view === 'guide') return <GuideView store={store} />;
    if (view === 'roadmap') return <RoadmapHub store={store} />;
    if (view === 'patterns') return <PatternHub store={store} />;
    if (view === 'revision') return <RevisionPage title="Java Revision Tracker" eyebrow="JAVA DSA LAB" intro="Every Java DSA Lab question you open is scheduled for revision on day 5, 10 and 15. The 2nd revision shows up after the 1st is done, the 3rd after the 2nd. Tick each revision and say how it went." />;
    if (view === 'saved') return <div className="jl-saved">
      <div className="jl-hero"><div className="jl-hero-text"><h2>Bookmarks &amp; Notes</h2><p>Your bookmarked Java DSA Lab questions and the questions you wrote notes for.</p></div></div>
      <section className="jl-group"><div className="jl-group-head"><h3>Bookmarked ({marked.length})</h3></div>{marked.length === 0 ? <Empty>No bookmarks yet — use the bookmark icon on any question.</Empty> : <ul className="jl-rows">{marked.map((i) => { const q = QUESTION_BY_KEY[i.qkey]; return <QuestionRow key={q.qkey} q={q} store={store} onOpen={openQ} coding={q.kind !== 'oops'} />; })}</ul>}</section>
      <section className="jl-group"><div className="jl-group-head"><h3>With personal notes ({noted.length})</h3></div>{noted.length === 0 ? <Empty>No notes yet — open a question and write your own notes.</Empty> : <ul className="jl-rows">{noted.map((i) => { const q = QUESTION_BY_KEY[i.qkey]; return <li key={q.qkey} className="jl-notecard"><button type="button" onClick={() => openQ(q)}><strong>{q.title}</strong><span className="jl-muted">{q.module} · {q.groupTitle}</span><p>{i.notes.slice(0, 220)}{i.notes.length > 220 ? '…' : ''}</p></button></li>; })}</ul>}</section>
    </div>;
    return null;
  })();

  return <RevisionProvider value={rev}>
    <div className="jl-root">
      <div className="jl-topbar">
        {view !== 'home' ? <button type="button" className="jl-btn" onClick={() => setView('home')}><ArrowLeft size={15} /> Java DSA Lab</button> : <span className="jl-eyebrow">JAVA DSA LAB</span>}
        <h1 className="jl-title">{TITLES[view]}</h1>
        <div className="jl-topbar-right"><SyncPill store={store} /><button type="button" className="jl-icon" onClick={() => store.reload()} aria-label="Refresh from your account" title="Refresh from your account"><RefreshCw size={16} /></button></div>
      </div>
      {store.sync === 'setup' && <div className="jl-banner" role="alert"><b>One-time database setup needed.</b> Run the new SQL from <code>supabase/schema.sql</code> (the “v50: Java DSA Lab” block) in the Supabase SQL editor. Until then your work is kept on this device only.</div>}
      {store.notice && <div className="jl-toast" role="status">{store.notice}</div>}
      <LabBoundary key={view}>
        {view === 'home' ? (store.loading ? <div className="jl-skeleton" aria-busy="true" aria-label="Loading your Java DSA Lab">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div> : <div className="jl-home">
          <section className="jl-overview">
            <div className="jl-overview-main"><Ring pct={codingTotal ? Math.round((solvedAll / codingTotal) * 100) : 0} size={92} label="Coding questions solved" />
              <div><h2>Your Java DSA Lab</h2><p><b>{solvedAll}</b> of {codingTotal} coding questions solved · <b>{oops.overall.solved}</b>/{oops.overall.total} OOPS questions · <b>{topicsDone}</b>/{topicsTotal} topics learned</p>
                <p className="jl-muted">{streak > 0 ? `🔥 ${streak}-day study streak` : 'Start a study streak today'} · these numbers are separate from your DSA, Placement and Technical Round progress.</p></div></div>
            <div className="jl-overview-side"><div className="jl-mini"><b>{marked.length}</b><span>bookmarked</span></div><div className="jl-mini"><b>{noted.length}</b><span>with notes</span></div><button type="button" className="jl-btn" onClick={() => setView('saved')}><Bookmark size={14} /> Bookmarks &amp; notes</button></div>
          </section>
          <div className="jl-cards-grid big">{cards.map((c) => <button key={c.id} type="button" className={`jl-card t-${c.tone}`} onClick={() => setView(c.id)}>
            <span className="jl-card-icon">{c.icon}</span><strong>{c.title}</strong><span className="jl-muted">{c.sub}</span><Bar pct={c.pct} tone={c.tone} /><span className="jl-card-line">{c.line}</span><span className="jl-card-go">Open →</span></button>)}</div>
          <div className="jl-dash-row">
            <section className="jl-panelbox"><div className="jl-panelbox-head"><h3>Learning activity · last 14 days</h3><span className="jl-muted">{(() => { const n = series.reduce((a, d) => a + d.count, 0); return `${n} action${n === 1 ? '' : 's'}`; })()}</span></div>
              <BarChart data={series.map((d) => ({ label: d.day, value: d.count, sub: d.day.slice(8) }))} height={120} />
              <span className="jl-muted">Each solve, revision tick, complexity answer and learned topic counts as one action.</span></section>
            <section className="jl-panelbox"><div className="jl-panelbox-head"><h3><CalendarClock size={16} /> Java revisions</h3></div>
              <div className="jl-revsum"><div className={late ? 'bad' : ''}><b>{late}</b><span>overdue</span></div><div className={due ? 'warn' : ''}><b>{due}</b><span>due today</span></div><div><b>{soon}</b><span>upcoming</span></div></div>
              <button type="button" className="jl-btn primary" onClick={() => setView('revision')}>Open Java Revision Tracker</button></section>
            <section className="jl-panelbox"><div className="jl-panelbox-head"><h3>Progress by module</h3></div>
              <div className="jl-modbars">{cards.map((c) => <div key={c.id}><span>{c.title.replace(' – Interview Preparation Hub', '').replace(' Practice Hub', '').replace(' – Practice Set', '')}</span><Bar pct={c.pct} tone={c.tone} /><b>{c.pct}%</b></div>)}</div></section>
          </div>
        </div>) : body}
      </LabBoundary>
      {drawerQ && <QuestionDrawer key={drawerQ.qkey} q={drawerQ} store={store} onClose={() => setDrawerQ(null)} onNavigate={setDrawerQ} onEditor={openEditor} />}
      {editorQ && <JavaEditor key={editorQ.qkey} q={editorQ} store={store} kit={kit} runJava={runJava} onClose={() => setEditorQ(null)} />}
    </div>
  </RevisionProvider>;
}
export default JavaLab;
