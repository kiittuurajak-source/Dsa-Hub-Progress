'use client';
// Java DSA Lab — the module opened from the sidebar. Dashboard with 7 cards, each opening its own hub, plus the Java Revision Tracker.
// Progress lives in its own Supabase tables and is completely separate from DSA / Placement / Technical Round statistics.
import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Bookmark, Boxes, Brain, CalendarClock, Check, Compass, Gauge, Layers, RefreshCw, Target, TerminalSquare, BookText, WifiOff } from 'lucide-react';
import { ARRSTR, COMPLEXITY, LOGIC, OOPS, PATTERNS, type LabBank, type LabGroup, type LabKind, type LabPhase, type LabQuestion } from '@/lib/javalab/data';
import { applyContent, customQKey, newContentId, questionIndex } from '@/lib/javalab/content';
import { ROADMAP, roadmapKey } from '@/lib/javalab/roadmap';
import { activitySeries, activityStreak, bankStats, complexityStats, hasNotes, topicStats } from '@/lib/javalab/stats';
import { buildReminders, type Reminder, type TrackerRow } from '@/lib/revision';
import type { ContentRow, ItemRow } from '@/lib/javalab/sync';
import { RevisionPage, RevisionProvider, type RevisionCtx } from '@/components/RevisionTracker';
import { useJavaLabStore, type JavaLabStore } from './useJavaLabStore';
import { AskDialog, Bar, BarChart, Chip, Empty, LabBoundary, Ring } from './ui';
import { GroupFormModal, QuestionFormModal, type QuestionFormResult } from './ContentForms';
import { QuestionBrowser, QuestionRow, type BrowserActions } from './QuestionBrowser';
import { QuestionDrawer } from './QuestionDrawer';
import { JavaEditor, type MonacoKit, type RunLang, type RunOut } from './JavaEditor';
import { ComplexityPractice } from './ComplexityPractice';
import { GuideView, guideKeys } from './GuideView';
import { RoadmapHub } from './RoadmapHub';
import { PatternHub } from './PatternHub';
import { RoughEditor } from './RoughEditor';
import { NotesView } from './NotesView';
import { buildNotes, notesKey } from '@/lib/javalab/notes';

type View = 'home' | 'logic' | 'arrays' | 'complexity' | 'guide' | 'roadmap' | 'patterns' | 'oops' | 'revision' | 'saved' | 'rough' | 'notes';
const TITLES: Record<View, string> = { home: 'Java DSA Lab', logic: 'Logic Mastery', arrays: 'Arrays & Strings Practice Hub', complexity: 'Complexity Analysis – Practice Set', guide: 'Time Complexity Master Guide', roadmap: 'DSA Learning Hub', patterns: 'DSA Pattern Identification', oops: 'Java OOPS – Interview Preparation Hub', revision: 'Java Revision Tracker', saved: 'Bookmarks & Notes', rough: 'Java Editor – Rough Practice', notes: 'Java Notes' };

function SyncPill({ store }: { store: JavaLabStore }) {
  const s = store.sync;
  const text = s === 'saved' ? 'All changes saved' : s === 'saving' ? 'Saving…' : s === 'offline' ? 'Offline — saved on this device, will sync' : s === 'setup' ? 'Database setup needed' : `Could not save${store.syncError ? `: ${store.syncError}` : ''}`;
  return <span className={`jl-sync s-${s}`} role="status">{s === 'offline' ? <WifiOff size={13} /> : s === 'saved' ? <Check size={13} /> : null}{text}</span>;
}

export function JavaLab({ supa, userId, kit, runJava, runLang }: { supa: any; userId?: string; kit: MonacoKit; runJava: (code: string, input: string) => Promise<RunOut>; runLang: RunLang }) {
  const store = useJavaLabStore(supa, userId);
  const [view, setView] = useState<View>('home');
  const [drawerQ, setDrawerQ] = useState<LabQuestion | null>(null);
  const [editorQ, setEditorQ] = useState<LabQuestion | null>(null);
  const st = store.state;
  // the built-in data with the student's own categories / questions and edits laid over it
  const rows = useMemo(() => Object.values(st.content) as ContentRow[], [st.content]);
  const logicBank = useMemo(() => applyContent(LOGIC, rows), [rows]);
  const arrBank = useMemo(() => applyContent(ARRSTR, rows), [rows]);
  const oopsBank = useMemo(() => applyContent(OOPS, rows), [rows]);
  const index = useMemo(() => questionIndex([logicBank, arrBank, oopsBank]), [logicBank, arrBank, oopsBank]);
  store.resolverRef.current = (k: string) => index[k];
  const bankOf = (k: LabKind): LabBank => (k === 'logic' ? logicBank : k === 'arr' ? arrBank : oopsBank);
  type FormState = { mode: 'add' | 'edit'; kind: LabKind; phaseId?: string; groupId?: string; q?: LabQuestion };
  const [form, setForm] = useState<FormState | null>(null);
  const [groupForm, setGroupForm] = useState<{ kind: LabKind; phase: LabPhase; group?: LabGroup } | null>(null);
  const [ask, setAsk] = useState<{ title: string; text?: string; yes: string; danger?: boolean; run: () => void } | null>(null);
  const listFor = (q: LabQuestion): LabQuestion[] => { const b = bankOf(q.kind); return q.isTask ? b.phases.flatMap((p) => p.tasks) : b.questions; };

  const openQ = (q: LabQuestion) => { setDrawerQ(q); };
  const openEditor = (q: LabQuestion) => { setDrawerQ(null); setEditorQ(q); };
  const fresh = (q: LabQuestion) => index[q.qkey] || q;   // always show the latest version of an edited question
  const rev: RevisionCtx = useMemo(() => ({ ...store.revBase, open: (qkey: string) => { const q = index[qkey]; if (q) { if (q.kind === 'oops') setDrawerQ(q); else { setDrawerQ(null); setEditorQ(q); } } } }), [store.revBase, index]);

  // ---- statistics (all from saved rows) ----
  const logic = useMemo(() => bankStats(logicBank, st.items, st.topics), [logicBank, st.items, st.topics]);
  const arrs = useMemo(() => bankStats(arrBank, st.items, st.topics), [arrBank, st.items, st.topics]);
  const oops = useMemo(() => bankStats(oopsBank, st.items, st.topics), [oopsBank, st.items, st.topics]);
  const cx = useMemo(() => complexityStats(COMPLEXITY, st.complexity), [st.complexity]);
  const noteCats = useMemo(() => buildNotes(Object.values(st.content) as any[]), [st.content]);
  const notes = useMemo(() => topicStats(noteCats.flatMap((c) => c.topics.map((t) => notesKey(t.id))), st.topics), [noteCats, st.topics]);
  const guide = useMemo(() => topicStats(guideKeys(), st.topics), [st.topics]);
  const road = useMemo(() => topicStats(ROADMAP.map((t) => roadmapKey(t.id)), st.topics), [st.topics]);
  const pats = useMemo(() => topicStats(PATTERNS.map((p) => `pattern:${p.id}`), st.topics), [st.topics]);
  const reminders: Reminder[] = useMemo(() => buildReminders(Object.values(st.tracker) as TrackerRow[], store.today, store.revBase.resolve), [st.tracker, store.today, store.revBase.resolve]);
  const late = reminders.filter((r) => r.state === 'overdue').length, due = reminders.filter((r) => r.state === 'due').length, soon = reminders.length - late - due;
  const series = useMemo(() => activitySeries(st.activity, 14, store.today), [st.activity, store.today]);
  const streak = activityStreak(st.activity, store.today);
  const solvedAll = logic.overall.solved + arrs.overall.solved; const codingTotal = logic.overall.total + arrs.overall.total;
  const marked = (Object.values(st.items) as ItemRow[]).filter((i) => i.bookmarked && index[i.qkey]); const noted = (Object.values(st.items) as ItemRow[]).filter((i) => hasNotes(i) && index[i.qkey]);
  const topicsDone = guide.learned + road.learned + pats.learned, topicsTotal = guide.total + road.total + pats.total;

  // ---- adding and editing (every edit asks for permission first) ----
  const actions: Record<LabKind, BrowserActions> = (['logic', 'arr', 'oops'] as LabKind[]).reduce((acc, kind) => { acc[kind] = {
    addQuestion: (phase, group) => setForm({ mode: 'add', kind, phaseId: phase.id, groupId: group?.id }),
    addGroup: (phase) => setGroupForm({ kind, phase }),
    editGroup: (phase, group) => setAsk({ title: 'Edit this category?', text: `You are about to rename “${group.title}”.`, yes: 'Yes, edit', run: () => setGroupForm({ kind, phase, group }) }),
    deleteGroup: (phase, group) => setAsk({ title: 'Delete this category?', text: `“${group.title}” and the ${group.questions.length} question${group.questions.length === 1 ? '' : 's'} you added in it will be removed.`, yes: 'Yes, delete', danger: true, run: () => { group.questions.forEach((q) => { store.removeContent(q.id); store.clearTracker([q.qkey]); }); store.removeContent(group.id); } }),
  }; return acc; }, {} as Record<LabKind, BrowserActions>);
  const askEdit = (q: LabQuestion) => setAsk({ title: `Edit this ${q.isTask ? 'task' : 'question'}?`, text: `“${q.title}”${q.custom ? '' : ' — the original stays safe; your version is shown instead and you can reset it any time.'}`, yes: 'Yes, edit', run: () => { setDrawerQ(null); setForm({ mode: 'edit', kind: q.kind, q }); } });
  const askDelete = (q: LabQuestion) => setAsk({ title: 'Delete this question?', text: `“${q.title}” will be removed from your lab.`, yes: 'Yes, delete', danger: true, run: () => { store.removeContent(q.id); store.clearTracker([q.qkey]); setDrawerQ(null); } });
  const saveQuestion = (r: QuestionFormResult) => {
    const f = form!; const bank = bankOf(f.kind);
    if (f.mode === 'edit' && f.q) {
      const q = f.q;
      if (q.custom) store.saveContent({ id: q.id, type: 'question', bank: q.kind, phase_id: q.phaseId, group_id: q.groupId, title: r.title, body: r.body });
      else store.saveContent({ id: q.qkey, type: 'override', bank: q.kind, phase_id: q.phaseId, group_id: q.groupId, title: r.title, body: r.body });
      setForm(null); store.say('Saved ✓'); return;
    }
    let groupId = r.groupId;
    if (r.newGroupTitle) { groupId = newContentId(); store.saveContent({ id: groupId, type: 'group', bank: f.kind, phase_id: r.phaseId, group_id: '', title: r.newGroupTitle, body: {} }); }
    const id = newContentId();
    store.saveContent({ id, type: 'question', bank: f.kind, phase_id: r.phaseId, group_id: groupId, title: r.title, body: r.body });
    void bank; setForm(null); store.say('Added ✓');
  };
  const saveGroup = (title: string) => {
    const g = groupForm!;
    if (g.group) { if (g.group.custom) store.saveContent({ id: g.group.id, type: 'group', bank: g.kind, phase_id: g.phase.id, group_id: '', title, body: {} }); else store.saveContent({ id: `group:${g.group.id}`, type: 'override', bank: g.kind, phase_id: g.phase.id, group_id: g.group.id, title, body: {} }); }
    else store.saveContent({ id: newContentId(), type: 'group', bank: g.kind, phase_id: g.phase.id, group_id: '', title, body: {} });
    setGroupForm(null); store.say('Saved ✓');
  };

  const roughCount = rows.filter((r) => r.type === 'snippet' && r.bank === 'rough' && !r.deleted).length;
  const cards: { id: View; icon: React.ReactNode; title: string; sub: string; line: string; pct: number; tone: 'accent' | 'good' | 'info' | 'purple' | 'hint'; noBar?: boolean }[] = [
    { id: 'logic', icon: <Brain size={22} />, title: 'Logic Mastery', sub: `${logicBank.phases.length} phases · ${logicBank.questions.length} questions`, line: `${logic.overall.solved}/${logic.overall.total} solved · ${logic.overall.attempted} attempted`, pct: logic.overall.pct, tone: 'accent' },
    { id: 'arrays', icon: <Layers size={22} />, title: 'Arrays & Strings Practice Hub', sub: `${arrBank.phases.length} phases · ${arrBank.questions.length} questions`, line: `${arrs.overall.solved}/${arrs.overall.total} solved · ${arrs.tasks.done}/${arrs.tasks.total} operation tasks`, pct: arrs.overall.pct, tone: 'good' },
    { id: 'complexity', icon: <Gauge size={22} />, title: 'Complexity Analysis – Practice Set', sub: '25 questions · pick the Big-O', line: `${cx.answered}/${cx.total} answered · accuracy ${cx.accuracy}%`, pct: Math.round((cx.answered / cx.total) * 100), tone: 'info' },
    { id: 'guide', icon: <BookOpen size={22} />, title: 'Time Complexity Master Guide', sub: 'Hinglish guide · tables · flowcharts', line: `${guide.learned}/${guide.total} parts read`, pct: guide.pct, tone: 'hint' },
    { id: 'roadmap', icon: <Compass size={22} />, title: 'DSA Learning Hub', sub: '21 topics · 2 phases', line: `${road.learned}/${road.total} topics completed`, pct: road.pct, tone: 'purple' },
    { id: 'patterns', icon: <Target size={22} />, title: 'DSA Pattern Identification', sub: '15 patterns · decision trees', line: `${pats.learned}/${pats.total} learned · ${pats.revised} revised`, pct: pats.pct, tone: 'good' },
    { id: 'oops', icon: <Boxes size={22} />, title: 'Java OOPS – Interview Preparation Hub', sub: `${oopsBank.phases.length} stages · ${oopsBank.phases.reduce((n, p) => n + p.groups.length, 0)} categories · ${oopsBank.questions.length} questions`, line: `${oops.overall.solved}/${oops.overall.total} completed`, pct: oops.overall.pct, tone: 'accent' },
    { id: 'notes', icon: <BookText size={22} />, title: 'Java Notes', sub: `${noteCats.length} categories · English + Hinglish · edit & add your own`, line: `${notes.learned}/${notes.total} topics read`, pct: notes.pct, tone: 'purple' },
    { id: 'rough', icon: <TerminalSquare size={22} />, title: 'Java Editor – Rough Practice', sub: 'Scratch pad · run, save with a name, edit later', line: `${roughCount} saved snippet${roughCount === 1 ? '' : 's'}`, pct: 0, tone: 'info', noBar: true },
  ];

  const body = (() => {
    if (view === 'logic') return <QuestionBrowser bank={logicBank} actions={actions.logic} store={store} onOpen={openQ} coding title="Logic Mastery" intro="Build programming logic phase by phase — from simple conditions to full problem solving." />;
    if (view === 'arrays') return <QuestionBrowser bank={arrBank} actions={actions.arr} store={store} onOpen={openQ} coding title="Arrays & Strings Practice Hub" intro="Phase-wise and category-wise array and string practice with operation checklists." />;
    if (view === 'oops') return <QuestionBrowser bank={oopsBank} actions={actions.oops} store={store} onOpen={openQ} coding={false} title="Java OOPS – Interview Preparation Hub" intro="English and Hinglish answers with Java code examples, stage by stage." />;
    if (view === 'notes') return <NotesView store={store} />;
    if (view === 'rough') return <RoughEditor store={store} kit={kit} runJava={runJava} userId={userId} />;
    if (view === 'complexity') return <ComplexityPractice store={store} />;
    if (view === 'guide') return <GuideView store={store} />;
    if (view === 'roadmap') return <RoadmapHub store={store} />;
    if (view === 'patterns') return <PatternHub store={store} />;
    if (view === 'revision') return <RevisionPage title="Java Revision Tracker" eyebrow="JAVA DSA LAB" intro="Every Java DSA Lab question you open is scheduled for revision on day 5, 10 and 15. The 2nd revision shows up after the 1st is done, the 3rd after the 2nd. Tick each revision and say how it went." />;
    if (view === 'saved') return <div className="jl-saved">
      <div className="jl-hero"><div className="jl-hero-text"><h2>Bookmarks &amp; Notes</h2><p>Your bookmarked Java DSA Lab questions and the questions you wrote notes for.</p></div></div>
      <section className="jl-group"><div className="jl-group-head"><h3>Bookmarked ({marked.length})</h3></div>{marked.length === 0 ? <Empty>No bookmarks yet — use the bookmark icon on any question.</Empty> : <ul className="jl-rows">{marked.map((i) => { const q = index[i.qkey]; return <QuestionRow key={q.qkey} q={q} store={store} onOpen={openQ} coding={q.kind !== 'oops' || !!q.isTask} />; })}</ul>}</section>
      <section className="jl-group"><div className="jl-group-head"><h3>With personal notes ({noted.length})</h3></div>{noted.length === 0 ? <Empty>No notes yet — open a question and write your own notes.</Empty> : <ul className="jl-rows">{noted.map((i) => { const q = index[i.qkey]; return <li key={q.qkey} className="jl-notecard"><button type="button" onClick={() => openQ(q)}><strong>{q.title}</strong><span className="jl-muted">{q.module} · {q.groupTitle}</span><p>{i.notes.slice(0, 220)}{i.notes.length > 220 ? '…' : ''}</p></button></li>; })}</ul>}</section>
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
        {view === 'home' ? (store.loading ? <div className="jl-skeleton" aria-busy="true" aria-label="Loading your Java DSA Lab">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div> : <div className="jl-home">
          <section className="jl-overview">
            <div className="jl-overview-main"><Ring pct={codingTotal ? Math.round((solvedAll / codingTotal) * 100) : 0} size={92} label="Coding questions solved" />
              <div><h2>Your Java DSA Lab</h2><p><b>{solvedAll}</b> of {codingTotal} coding questions solved · <b>{oops.overall.solved}</b>/{oops.overall.total} OOPS questions · <b>{topicsDone}</b>/{topicsTotal} topics learned</p>
                <p className="jl-muted">{streak > 0 ? `🔥 ${streak}-day study streak` : 'Start a study streak today'} · these numbers are separate from your DSA, Placement and Technical Round progress.</p></div></div>
            <div className="jl-overview-side"><div className="jl-mini"><b>{marked.length}</b><span>bookmarked</span></div><div className="jl-mini"><b>{noted.length}</b><span>with notes</span></div><button type="button" className="jl-btn" onClick={() => setView('saved')}><Bookmark size={14} /> Bookmarks &amp; notes</button></div>
          </section>
          <div className="jl-cards-grid big">{cards.map((c) => <button key={c.id} type="button" className={`jl-card t-${c.tone}`} onClick={() => setView(c.id)}>
            <span className="jl-card-icon">{c.icon}</span><strong>{c.title}</strong><span className="jl-muted">{c.sub}</span>{c.noBar ? <span className="jl-card-spacer" /> : <Bar pct={c.pct} tone={c.tone} />}<span className="jl-card-line">{c.line}</span><span className="jl-card-go">Open →</span></button>)}</div>
          <div className="jl-dash-row">
            <section className="jl-panelbox"><div className="jl-panelbox-head"><h3>Learning activity · last 14 days</h3><span className="jl-muted">{(() => { const n = series.reduce((a, d) => a + d.count, 0); return `${n} action${n === 1 ? '' : 's'}`; })()}</span></div>
              <BarChart data={series.map((d) => ({ label: d.day, value: d.count, sub: d.day.slice(8) }))} height={120} />
              <span className="jl-muted">Each solve, revision tick, complexity answer and learned topic counts as one action.</span></section>
            <section className="jl-panelbox"><div className="jl-panelbox-head"><h3><CalendarClock size={16} /> Java revisions</h3></div>
              <div className="jl-revsum"><div className={late ? 'bad' : ''}><b>{late}</b><span>overdue</span></div><div className={due ? 'warn' : ''}><b>{due}</b><span>due today</span></div><div><b>{soon}</b><span>upcoming</span></div></div>
              <button type="button" className="jl-btn primary" onClick={() => setView('revision')}>Open Java Revision Tracker</button></section>
            <section className="jl-panelbox"><div className="jl-panelbox-head"><h3>Progress by module</h3></div>
              <div className="jl-modbars">{cards.filter((c) => !c.noBar).map((c) => <div key={c.id}><span>{c.title.replace(' – Interview Preparation Hub', '').replace(' Practice Hub', '').replace(' – Practice Set', '')}</span><Bar pct={c.pct} tone={c.tone} /><b>{c.pct}%</b></div>)}</div></section>
          </div>
        </div>) : body}
      </LabBoundary>
      {drawerQ && <QuestionDrawer key={drawerQ.qkey} q={fresh(drawerQ)} list={listFor(fresh(drawerQ))} store={store} onClose={() => setDrawerQ(null)} onNavigate={setDrawerQ} onEditor={openEditor} onEdit={askEdit} onDelete={askDelete} />}
      {editorQ && <JavaEditor key={editorQ.qkey} q={fresh(editorQ)} store={store} kit={kit} runLang={runLang} onClose={() => setEditorQ(null)} />}
      {form && <QuestionFormModal mode={form.mode} bank={bankOf(form.kind)} question={form.q ? fresh(form.q) : undefined} phaseId={form.phaseId} groupId={form.groupId} onSave={saveQuestion} onClose={() => setForm(null)}
        onReset={form.q && form.q.edited ? () => { const q = form.q!; setAsk({ title: 'Reset to the original?', text: 'Your edits to this question will be thrown away.', yes: 'Yes, reset', danger: true, run: () => { store.removeContent(q.qkey); setForm(null); } }); } : undefined} />}
      {groupForm && <GroupFormModal heading={groupForm.group ? 'Rename category' : 'Add a category'} title={groupForm.group?.title} onSave={saveGroup} onClose={() => setGroupForm(null)} />}
      {ask && <AskDialog title={ask.title} text={ask.text} yes={ask.yes} danger={ask.danger} onYes={() => { const a = ask; setAsk(null); a.run(); }} onNo={() => setAsk(null)} />}
    </div>
  </RevisionProvider>;
}
export default JavaLab;
