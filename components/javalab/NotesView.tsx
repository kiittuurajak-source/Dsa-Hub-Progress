'use client';
// Java Notes: the Core Java notes (English + Hinglish) shown category-wise — category boxes → topic cards with definition,
// Hinglish explanation, syntax, example + output, dry run, important points, common mistakes. Read / Revised tracking per topic.
import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, BookOpenCheck, BookText, Check, Code2, Info, Lightbulb, ListChecks, Minus, Pencil, Plus, Search, Table2, TriangleAlert } from 'lucide-react';
import { CHECKLIST_KEY, NOTES_ACCURACY, NOTES_CHECKLIST, NOTES_COVERAGE, NOTES_INFO, NOTES_READING, NOTES_ROADMAP, NOTES_TABLES, buildNotes, notesKey, type NoteCategory, type NoteTopic } from '@/lib/javalab/notes';
import { topicStats } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { Bar, CodeBlock, Empty, humanize } from './ui';
import { newContentId } from '@/lib/javalab/content';
import type { ContentRow } from '@/lib/javalab/sync';
import { CategoryModal, TopicEditorModal, type TopicFormResult } from './NotesEditor';

type Lang = 'both' | 'en' | 'hi';
type Page = 'home' | 'tables' | 'checklist' | 'about' | string;   // string = a category id
const SIZES = [15, 16.5, 18.5, 20.5];

function usePref(key: string, dflt: string): [string, (v: string) => void] {
  const [v, setV] = useState(dflt);
  React.useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(s); } catch { /* blocked */ } }, [key]);
  return [v, (n: string) => { setV(n); try { localStorage.setItem(key, n); } catch { /* ignore */ } }];
}
const pagesText = (p: number[]) => (p.length ? (p.length === 1 ? `PDF page ${p[0]}` : `PDF pages ${p[0]}–${p[p.length - 1]}`) : '');

function Section({ icon, label, tone, children }: { icon?: React.ReactNode; label: string; tone?: string; children: React.ReactNode }) {
  return <div className={`jn-sec${tone ? ` ${tone}` : ''}`}><div className="jn-sec-label">{icon}{label}</div>{children}</div>;
}
function Bullets({ items, tone }: { items: string[]; tone?: 'good' | 'warn' }) {
  return <ul className={`jn-bullets${tone ? ` ${tone}` : ''}`}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

type Tab = 'learn' | 'code' | 'points';
function TopicReader({ c, t, idx, store, lang, tab, setTab, onPick, onEdit }: { onEdit: () => void; c: NoteCategory; t: NoteTopic; idx: number; store: JavaLabStore; lang: Lang; tab: Tab; setTab: (t: Tab) => void; onPick: (i: number) => void }) {
  const row = store.state.topics[notesKey(t.id)]; const read = !!row?.learned, rev = !!row?.revised;
  const hasCode = !!(t.syntax || t.code || t.dryRun.length); const hasPts = t.points.length + t.mistakes.length > 0;
  const cur: Tab = tab === 'code' && !hasCode ? 'learn' : tab === 'points' && !hasPts ? 'learn' : tab;
  const n = c.topics.length;
  const showEn = (lang === 'both' || lang === 'en') && !!t.english, showHi = (lang === 'both' || lang === 'hi') && !!t.hinglish;
  const markRead = () => store.setTopic(notesKey(t.id), { learned: !read });
  const readNext = () => { if (!read) store.setTopic(notesKey(t.id), { learned: true }); if (idx < n - 1) onPick(idx + 1); };
  return <article className="jn-doc" id="jn-doc">
    <header className="jn-doc-head">
      <div className="jn-doc-title"><span className="jn-eyebrow">{c.title} · Topic {idx + 1} of {n}</span><h3>{t.title}</h3>
        <div className="jn-pills">{read && <em className="jn-pill good"><BookOpenCheck size={13} /> Read</em>}{rev && <em className="jn-pill info"><Check size={13} /> Revised</em>}{t.custom && <em className="jn-pill mine">★ My topic</em>}{t.edited && <em className="jn-pill mine">Edited</em>}{t.pages.length > 0 && <span className="jn-src">{pagesText(t.pages)}</span>}</div></div>
      <div className="jn-foot-actions">
        <button type="button" className="jl-btn" onClick={onEdit}><Pencil size={14} /> Edit</button>
        <button type="button" className={`jl-btn${read ? ' primary' : ''}`} aria-pressed={read} onClick={markRead}>{read ? '✓ Read' : 'Mark as read'}</button>
        <button type="button" className={`jl-btn${rev ? ' primary' : ''}`} aria-pressed={rev} onClick={() => store.setTopic(notesKey(t.id), { revised: !rev })}>{rev ? '✓ Revised' : 'Mark revised'}</button>
      </div>
    </header>
    <div className="jn-tabs" role="tablist" aria-label="Topic sections">
      <button type="button" role="tab" aria-selected={cur === 'learn'} className={cur === 'learn' ? 'on' : ''} onClick={() => setTab('learn')}><BookOpen size={15} /> Samjho</button>
      {hasCode && <button type="button" role="tab" aria-selected={cur === 'code'} className={cur === 'code' ? 'on' : ''} onClick={() => setTab('code')}><Code2 size={15} /> Code &amp; Example</button>}
      {hasPts && <button type="button" role="tab" aria-selected={cur === 'points'} className={cur === 'points' ? 'on' : ''} onClick={() => setTab('points')}><ListChecks size={15} /> Points &amp; Mistakes<small>{t.points.length + t.mistakes.length}</small></button>}
    </div>
    <div className="jn-panel" role="tabpanel">
      {cur === 'learn' && <>
        <div className={`jn-two${showEn && showHi ? '' : ' one'}`}>
          {showEn && <Section label="In simple English" tone="en"><p className="jn-p">{t.english}</p></Section>}
          {showHi && <Section label="Hinglish me samjho" tone="hi"><p className="jn-p">{t.hinglish}</p></Section>}
        </div>
        {t.why && <Section icon={<Lightbulb size={14} />} label="Why it matters" tone="why"><p className="jn-p">{t.why}</p></Section>}
        {t.extra && <Section icon={<Info size={14} />} label="Extra note" tone="why"><p className="jn-p">{t.extra}</p></Section>}
        {!showEn && !showHi && <Empty>{t.english || t.hinglish ? 'Is topic me is language ka text nahi hai — language switch badlo.' : 'Is topic me abhi explanation nahi hai — upar Edit dabake jodo.'}</Empty>}
      </>}
      {cur === 'code' && <>
        {t.syntax && <Section label="Syntax"><CodeBlock code={t.syntax} title="SYNTAX" /></Section>}
        {t.code && <Section label="Example"><CodeBlock code={t.code} title="EXAMPLE" />{t.output && <div className="jn-output"><span>OUTPUT</span><pre>{t.output}</pre></div>}</Section>}
        {t.dryRun.length > 0 && <Section label="Dry run — step by step"><ol className="jn-steps">{t.dryRun.map((x, i) => <li key={i}>{x}</li>)}</ol></Section>}
      </>}
      {cur === 'points' && <div className={`jn-two${t.points.length && t.mistakes.length ? '' : ' one'}`}>
        {t.points.length > 0 && <Section icon={<Check size={14} />} label="Important points" tone="pts"><Bullets items={t.points} tone="good" /></Section>}
        {t.mistakes.length > 0 && <Section icon={<TriangleAlert size={14} />} label="Common mistakes" tone="warn"><Bullets items={t.mistakes} tone="warn" /></Section>}
      </div>}
    </div>
    <footer className="jn-doc-nav">
      <button type="button" className="jl-btn" disabled={idx === 0} onClick={() => onPick(idx - 1)}><ArrowLeft size={15} /> Previous</button>
      <span className="jn-src">{idx + 1} / {n}</span>
      {idx < n - 1 ? <button type="button" className="jl-btn primary" onClick={readNext}>{read ? 'Next topic' : 'Mark read & next'} <ArrowRight size={15} /></button> : <button type="button" className={`jl-btn${read ? ' primary' : ''}`} onClick={markRead}>{read ? '✓ Category topic read' : 'Mark as read'}</button>}
    </footer>
  </article>;
}

function CatBox({ c, store, onOpen }: { c: NoteCategory; store: JavaLabStore; onOpen: () => void }) {
  const st = topicStats(c.topics.map((t) => notesKey(t.id)), store.state.topics);
  return <button type="button" className={`jn-cat${st.total > 0 && st.learned === st.total ? ' done' : ''}`} onClick={onOpen}>
    <span className="jn-cat-no">{String(c.no).padStart(2, '0')}</span>
    <strong>{c.title}</strong>
    <p>{c.overview}</p>
    <div className="jn-cat-foot"><Bar pct={st.pct} tone="good" /><span><b>{st.learned}</b>/{st.total} read · {c.topics.length} topic{c.topics.length === 1 ? '' : 's'}</span></div>
  </button>;
}

export function NotesView({ store }: { store: JavaLabStore }) {
  const [page, setPage] = useState<Page>('home');
  const [q, setQ] = useState('');
  const [lang, setLang] = usePref('dph_notes_lang', 'both');
  const [sizeI, setSizeI] = usePref('dph_notes_fs', '1');
  const fs = SIZES[Math.min(SIZES.length - 1, Math.max(0, Number(sizeI) || 0))];
  const [selMap, setSelMap] = useState<Record<string, number>>({});   // chosen topic (index) per category
  const [tab, setTab] = useState<Tab>('learn');
  const topics = store.state.topics;
  const cats = useMemo(() => buildNotes(Object.values(store.state.content) as ContentRow[]), [store.state.content]);   // built-in notes + your edits / topics / categories
  const [form, setForm] = useState<null | { kind: 'topic'; mode: 'add' | 'edit'; catId: string; topic?: NoteTopic } | { kind: 'cat'; mode: 'add' | 'edit'; cat?: NoteCategory }>(null);
  const main = cats.filter((c) => c.group === 'main'), supp = cats.filter((c) => c.group === 'supp'), mine = cats.filter((c) => c.group === 'mine');
  const all = cats.flatMap((c) => c.topics.map((t) => notesKey(t.id)));
  const st = topicStats(all, topics);
  const lc = (l: Lang) => (lang === l ? ' on' : '');
  const setSize = (d: number) => setSizeI(String(Math.min(SIZES.length - 1, Math.max(0, (Number(sizeI) || 0) + d))));
  const go = (p: Page, topicIdx?: number) => { setPage(p); setQ(''); if (topicIdx !== undefined) setSelMap((m) => ({ ...m, [p]: topicIdx })); setTab('learn'); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); };
  const pick = (cid: string, i: number) => { setSelMap((m) => ({ ...m, [cid]: i })); setTab('learn'); setTimeout(() => document.getElementById('jn-doc')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); };

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(); if (!s) return [];
    return cats.flatMap((c) => c.topics.filter((t) => t.search.includes(s)).map((t) => ({ c, t })));
  }, [q, cats]);

  const langSeg = (
<div className="jn-seg" role="group" aria-label="Language"><button type="button" className={`${lc('both')}`} onClick={() => setLang('both')}>English + Hinglish</button><button type="button" className={`${lc('en')}`} onClick={() => setLang('en')}>English</button><button type="button" className={`${lc('hi')}`} onClick={() => setLang('hi')}>Hinglish</button></div>
  );
  const sizeCtl = (
<div className="jn-size" role="group" aria-label="Text size"><button type="button" onClick={() => setSize(-1)} aria-label="Smaller text" disabled={Number(sizeI) <= 0}><Minus size={14} /></button><span>Aa</span><button type="button" onClick={() => setSize(1)} aria-label="Bigger text" disabled={Number(sizeI) >= SIZES.length - 1}><Plus size={14} /></button></div>
  );
  const toolbar = <div className="jn-toolbar">
    <label className="jl-search wide"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the notes (static, constructor, HashMap, thread …)" aria-label="Search the notes" /></label>
    {langSeg}
    {sizeCtl}
  </div>;
  const saveTopic = (mode: 'add' | 'edit', topic: NoteTopic | undefined, r: TopicFormResult) => {
    const body = { english: r.english, hinglish: r.hinglish, why: r.why, syntax: r.syntax, code: r.code, output: r.output, dryRun: r.dryRun, points: r.points, mistakes: r.mistakes, extra: r.extra, n: topic?.order ?? Date.now() };
    if (mode === 'edit' && topic && !topic.custom) { store.saveContent({ id: `note-edit:${topic.id}`, type: 'note', bank: 'notes', phase_id: 'edit', group_id: topic.cat, title: r.title, body }); }
    else { const id = topic?.custom ? topic.rowId! : `note-new:${newContentId()}`; store.saveContent({ id, type: 'note', bank: 'notes', phase_id: 'topic', group_id: r.cat, title: r.title, body });
      if (!topic) { setSelMap((m) => ({ ...m, [r.cat]: 9999 })); setPage(r.cat); setTab('learn'); } }
    setForm(null); store.say(mode === 'add' ? 'Topic added' : 'Topic saved');
  };
  const toolbarLite = <div className="jn-toolbar lite">{langSeg}{sizeCtl}</div>;
  const back = (label = 'All categories') => <button type="button" className="jl-btn jn-back" onClick={() => go('home')}><ArrowLeft size={15} /> {label}</button>;
  let body: React.ReactNode;

  if (q.trim()) {
    body = <>{toolbar}<div className="jn-count">{hits.length} topic{hits.length === 1 ? '' : 's'} match “{q.trim()}”</div>
      {hits.length === 0 ? <Empty>Nothing in the notes matches “{q.trim()}”.</Empty>
        : <div className="jn-results">{hits.slice(0, 60).map(({ c, t }) => <button key={t.id} type="button" className="jn-result" onClick={() => go(c.id, c.topics.indexOf(t))}><span className="jn-cat-no">{c.group === 'main' ? String(c.no).padStart(2, '0') : '+'}</span><span><strong>{t.title}</strong><small>{c.title}</small><em>{(lang === 'hi' ? t.hinglish : t.english).slice(0, 150)}…</em></span>{topics[notesKey(t.id)]?.learned && <Check size={16} />}</button>)}</div>}</>;
  } else if (page === 'tables') {
    body = <>{back()}<div className="jn-pagehead"><h2><Table2 size={22} /> Quick revision tables</h2><p>One-glance comparison tables — perfect the night before an interview.</p></div>
      {NOTES_TABLES.map((t) => { const cols = t.rows[0] ? Object.keys(t.rows[0]) : [];
        return <section key={t.id} className="jn-tablebox"><h3>{t.title}</h3><div className="jn-tablewrap"><table><thead><tr>{cols.map((c) => <th key={c}>{humanize(c)}</th>)}</tr></thead>
          <tbody>{t.rows.map((r, i) => <tr key={i}>{cols.map((c, j) => <td key={c}>{j === 0 ? <b>{r[c]}</b> : /example|code/i.test(c) ? <code>{r[c]}</code> : r[c]}</td>)}</tr>)}</tbody></table></div></section>; })}</>;
  } else if (page === 'checklist') {
    const row = topics[CHECKLIST_KEY]; const checks = row?.checks || {}; const done = NOTES_CHECKLIST.filter((_, i) => checks[String(i)]).length;
    body = <>{back()}<div className="jn-pagehead"><h2><ListChecks size={22} /> Final revision checklist</h2><p>Ask yourself each question honestly. Tick it only when you can answer without looking.</p></div>
      <div className="jn-cat-foot big"><Bar pct={NOTES_CHECKLIST.length ? Math.round((done / NOTES_CHECKLIST.length) * 100) : 0} tone="good" /><span><b>{done}</b>/{NOTES_CHECKLIST.length} ready</span></div>
      <ul className="jn-check">{NOTES_CHECKLIST.map((x, i) => { const on = !!checks[String(i)];
        return <li key={i}><label className={on ? 'on' : ''}><input type="checkbox" checked={on} onChange={() => store.setTopic(CHECKLIST_KEY, { checks: { ...checks, [String(i)]: !on } })} /><span>{x}</span></label></li>; })}</ul></>;
  } else if (page === 'about') {
    const rg = NOTES_READING;
    body = <>{back()}<div className="jn-pagehead"><h2><Info size={22} /> About these notes &amp; how to read</h2></div>
      <Section label="About"><p className="jn-p">{NOTES_INFO.purpose}</p><p className="jn-p">{NOTES_INFO.how_to_read}</p></Section>
      {rg.recommended_order && <Section label="Recommended order"><ol className="jn-steps">{rg.recommended_order.map((x: string, i: number) => <li key={i}>{x}</li>)}</ol></Section>}
      {rg.how_to_practice_each_topic && <Section label="How to practise each topic"><Bullets items={rg.how_to_practice_each_topic} tone="good" /></Section>}
      {rg.coding_conventions && <Section label="Coding conventions used"><Bullets items={rg.coding_conventions} /></Section>}
      {NOTES_ACCURACY.length > 0 && <Section icon={<TriangleAlert size={14} />} label="Accuracy &amp; version notes" tone="warn"><Bullets items={NOTES_ACCURACY} tone="warn" /></Section>}
      {NOTES_ROADMAP.length > 0 && <Section label="Original roadmap"><div className="jn-roadmap">{NOTES_ROADMAP.map((r) => <div key={r.number}><b>{r.number}. {r.title}</b><ul>{r.subtopics.map((s, i) => <li key={i}>{s}</li>)}</ul></div>)}</div></Section>}
      {NOTES_COVERAGE.length > 0 && <Section label="Source coverage"><div className="jn-tablewrap"><table><thead><tr><th>Topic</th><th>Status in the source PDF</th></tr></thead><tbody>{NOTES_COVERAGE.map((r, i) => <tr key={i}><td><b>{r.topic}</b></td><td>{r.status}</td></tr>)}</tbody></table></div></Section>}
      <p className="jn-src">Source: {NOTES_INFO.source_file}{NOTES_INFO.source_document_pages ? ` · ${NOTES_INFO.source_document_pages} pages` : ''}</p></>;
  } else if (page !== 'home') {
    const c = cats.find((x) => x.id === page);
    if (!c) body = <>{back()}<Empty>This category could not be found.</Empty></>;
    else { const cs = topicStats(c.topics.map((t) => notesKey(t.id)), topics); const si = Math.min(selMap[c.id] ?? 0, Math.max(0, c.topics.length - 1)); const t = c.topics[si];
      const badge = c.group === 'main' ? String(c.no).padStart(2, '0') : c.group === 'mine' ? '★' : '+';
      body = <>{back()}<div className="jn-pagehead"><span className="jn-cat-no big">{badge}</span><div><h2>{c.title}</h2>{c.overview && <p>{c.overview}</p>}<span className="jn-src">{pagesText(c.pages)}</span></div>
          <div className="jn-head-actions"><button type="button" className="jl-btn primary" onClick={() => setForm({ kind: 'topic', mode: 'add', catId: c.id })}><Plus size={15} /> Add topic</button>{c.custom && <button type="button" className="jl-btn" onClick={() => setForm({ kind: 'cat', mode: 'edit', cat: c })}><Pencil size={14} /> Edit category</button>}</div></div>
        <div className="jn-cat-foot big"><Bar pct={cs.pct} tone="good" /><span><b>{cs.learned}</b>/{cs.total} read</span></div>
        {toolbarLite}
        {!t ? <Empty>This category has no topics yet — tap “Add topic” to write your first one (syntax, example code, points …).</Empty> :
        <div className={`jn-reader${c.topics.length === 1 ? ' solo' : ''}`}>
          {c.topics.length > 1 && <nav className="jn-rail" aria-label="Topics in this category"><div className="jn-rail-title">Topics</div>{c.topics.map((x, i) => { const r = topics[notesKey(x.id)];
            return <button key={x.id} type="button" className={`${i === si ? 'on' : ''}${r?.learned ? ' read' : ''}`} onClick={() => pick(c.id, i)} aria-current={i === si}><span>{r?.learned ? <Check size={12} /> : i + 1}</span><b>{x.title}</b></button>; })}</nav>}
          <TopicReader c={c} t={t} idx={si} store={store} lang={lang as Lang} tab={tab} setTab={setTab} onPick={(i) => pick(c.id, i)} onEdit={() => setForm({ kind: 'topic', mode: 'edit', catId: c.id, topic: t })} />
        </div>}</>; }
  } else {
    body = <>
      <div className="jl-hero"><div className="jl-hero-text"><h2>Java Notes</h2><p>Core Java ke saare topics category-wise — simple English + Hinglish, syntax, examples with output, common mistakes aur quick revision.</p>
        <span className="jl-countline"><b>{st.learned}</b>/{st.total} topics read ({st.pct}%) · {st.revised} revised</span></div></div>
      <Bar pct={st.pct} tone="good" label="Notes read" />
      {toolbar}
      <h3 className="jn-h">Core Java — {main.length} categories</h3>
      <div className="jn-grid">{main.map((c) => <CatBox key={c.id} c={c} store={store} onOpen={() => go(c.id)} />)}</div>
      <h3 className="jn-h">Extra topics</h3>
      <div className="jn-grid">{supp.map((c) => <CatBox key={c.id} c={c} store={store} onOpen={() => go(c.id)} />)}</div>
      <h3 className="jn-h">My notes &amp; categories</h3>
      <div className="jn-grid">{mine.map((c) => <CatBox key={c.id} c={c} store={store} onOpen={() => go(c.id)} />)}
        <button type="button" className="jn-cat add" onClick={() => setForm({ kind: 'cat', mode: 'add' })}><span className="jn-cat-no"><Plus size={16} /></span><strong>New category</strong><p>Make your own category and write your own topics — with syntax, example code, output and points.</p></button></div>
      <h3 className="jn-h">Revision tools</h3>
      <div className="jn-grid tools">
        <button type="button" className="jn-cat tool" onClick={() => go('tables')}><span className="jn-cat-no"><Table2 size={16} /></span><strong>Quick revision tables</strong><p>{NOTES_TABLES.length} comparison tables: data types, loops, String types, collections, throw vs throws and more.</p></button>
        <button type="button" className="jn-cat tool" onClick={() => go('checklist')}><span className="jn-cat-no"><ListChecks size={16} /></span><strong>Final revision checklist</strong><p>{NOTES_CHECKLIST.length} self-test questions — {NOTES_CHECKLIST.filter((_, i) => topics[CHECKLIST_KEY]?.checks?.[String(i)]).length} ticked.</p></button>
        <button type="button" className="jn-cat tool" onClick={() => go('about')}><span className="jn-cat-no"><BookText size={16} /></span><strong>About &amp; reading guide</strong><p>Recommended order, how to practise, accuracy notes and the original roadmap.</p></button>
      </div></>;
  }
  const modal = !form ? null : form.kind === 'topic'
    ? <TopicEditorModal mode={form.mode} cats={cats} catId={form.catId} topic={form.topic} onClose={() => setForm(null)}
        onSave={(r) => saveTopic(form.mode, form.topic, r)}
        onReset={form.topic?.edited ? () => { store.removeContent(`note-edit:${form.topic!.id}`); setForm(null); store.say('Original restored'); } : undefined}
        onDelete={form.topic?.custom ? () => { store.removeContent(form.topic!.rowId!); setSelMap((m) => ({ ...m, [form.catId]: Math.max(0, (m[form.catId] ?? 0) - 1) })); setForm(null); store.say('Topic deleted'); } : undefined} />
    : <CategoryModal mode={form.mode} cat={form.cat} onClose={() => setForm(null)}
        onSave={(title, overview) => { const id = form.cat?.rowId || `note-cat:${newContentId()}`; store.saveContent({ id, type: 'note', bank: 'notes', phase_id: 'category', group_id: '', title, body: { overview, n: Date.now() } }); setForm(null); if (!form.cat) go(id); store.say('Category saved'); }}
        onDelete={form.cat ? () => { form.cat!.topics.forEach((t) => t.rowId && store.removeContent(t.rowId)); store.removeContent(form.cat!.rowId!); setForm(null); go('home'); store.say('Category deleted'); } : undefined} />;
  return <div className="jn" style={{ ['--jn-fs' as any]: `${fs}px` }}>{body}{modal}</div>;
}
export default NotesView;
