'use client';
// Java Notes: the Core Java notes (English + Hinglish) shown category-wise — category boxes → topic cards with definition,
// Hinglish explanation, syntax, example + output, dry run, important points, common mistakes. Read / Revised tracking per topic.
import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpenCheck, Check, ChevronDown, ChevronRight, ListChecks, Minus, Plus, Search, Table2, TriangleAlert, Info, Lightbulb, BookText } from 'lucide-react';
import { CHECKLIST_KEY, NOTES_ACCURACY, NOTES_CATEGORIES, NOTES_CHECKLIST, NOTES_COVERAGE, NOTES_INFO, NOTES_READING, NOTES_ROADMAP, NOTES_TABLES, notesKey, type NoteCategory, type NoteTopic } from '@/lib/javalab/notes';
import { topicStats } from '@/lib/javalab/stats';
import type { JavaLabStore } from './useJavaLabStore';
import { Bar, CodeBlock, Empty, humanize } from './ui';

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

function TopicCard({ t, store, lang, open, onToggle, tag }: { t: NoteTopic; store: JavaLabStore; lang: Lang; open: boolean; onToggle: () => void; tag?: string }) {
  const row = store.state.topics[notesKey(t.id)]; const read = !!row?.learned, rev = !!row?.revised;
  return <article className={`jn-topic${open ? ' open' : ''}${read ? ' read' : ''}`} id={`note-${t.id}`}>
    <button type="button" className="jn-topic-head" onClick={onToggle} aria-expanded={open}>
      {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
      <span className="jn-topic-title">{t.title}{tag && <small>{tag}</small>}</span>
      {read && <em className="jn-pill good"><BookOpenCheck size={13} /> Read</em>}{rev && <em className="jn-pill info"><Check size={13} /> Revised</em>}
    </button>
    {open && <div className="jn-topic-body">
      {(lang === 'both' || lang === 'en') && t.english && <Section label="In simple English" tone="en"><p className="jn-p">{t.english}</p></Section>}
      {(lang === 'both' || lang === 'hi') && t.hinglish && <Section label="Hinglish me samjho" tone="hi"><p className="jn-p">{t.hinglish}</p></Section>}
      {t.why && <Section icon={<Lightbulb size={14} />} label="Why it matters" tone="why"><p className="jn-p">{t.why}</p></Section>}
      {t.syntax && <Section label="Syntax"><CodeBlock code={t.syntax} title="SYNTAX" /></Section>}
      {t.code && <Section label="Example"><CodeBlock code={t.code} title="EXAMPLE" />{t.output && <div className="jn-output"><span>OUTPUT</span><pre>{t.output}</pre></div>}</Section>}
      {t.dryRun.length > 0 && <Section label="Dry run — step by step"><ol className="jn-steps">{t.dryRun.map((x, i) => <li key={i}>{x}</li>)}</ol></Section>}
      {t.points.length > 0 && <Section icon={<Check size={14} />} label="Important points" tone="pts"><Bullets items={t.points} tone="good" /></Section>}
      {t.mistakes.length > 0 && <Section icon={<TriangleAlert size={14} />} label="Common mistakes" tone="warn"><Bullets items={t.mistakes} tone="warn" /></Section>}
      {t.extra && <Section icon={<Info size={14} />} label="Extra note" tone="why"><p className="jn-p">{t.extra}</p></Section>}
      <div className="jn-topic-foot">
        <span className="jn-src">{pagesText(t.pages)}</span>
        <div className="jn-foot-actions">
          <button type="button" className={`jl-btn${read ? ' primary' : ''}`} aria-pressed={read} onClick={() => store.setTopic(notesKey(t.id), { learned: !read })}>{read ? '✓ Marked as read' : 'Mark as read'}</button>
          <button type="button" className={`jl-btn${rev ? ' primary' : ''}`} aria-pressed={rev} onClick={() => store.setTopic(notesKey(t.id), { revised: !rev })}>{rev ? '✓ Revised' : 'Mark revised'}</button>
        </div>
      </div>
    </div>}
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
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const topics = store.state.topics;
  const main = NOTES_CATEGORIES.filter((c) => c.group === 'main'), supp = NOTES_CATEGORIES.filter((c) => c.group === 'supp');
  const all = NOTES_CATEGORIES.flatMap((c) => c.topics.map((t) => notesKey(t.id)));
  const st = topicStats(all, topics);
  const lc = (l: Lang) => (lang === l ? ' on' : '');
  const setSize = (d: number) => setSizeI(String(Math.min(SIZES.length - 1, Math.max(0, (Number(sizeI) || 0) + d))));
  const toggle = (id: string, dflt = false) => setOpenIds((o) => ({ ...o, [id]: !(id in o ? o[id] : dflt) }));
  const isOpen = (id: string, dflt = false) => (id in openIds ? openIds[id] : dflt);
  const go = (p: Page) => { setPage(p); setQ(''); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); };

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(); if (!s) return [];
    return NOTES_CATEGORIES.flatMap((c) => c.topics.filter((t) => t.search.includes(s)).map((t) => ({ c, t })));
  }, [q]);

  const toolbar = <div className="jn-toolbar">
    <label className="jl-search wide"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the notes (static, constructor, HashMap, thread …)" aria-label="Search the notes" /></label>
    <div className="jn-seg" role="group" aria-label="Language"><button type="button" className={`${lc('both')}`} onClick={() => setLang('both')}>English + Hinglish</button><button type="button" className={`${lc('en')}`} onClick={() => setLang('en')}>English</button><button type="button" className={`${lc('hi')}`} onClick={() => setLang('hi')}>Hinglish</button></div>
    <div className="jn-size" role="group" aria-label="Text size"><button type="button" onClick={() => setSize(-1)} aria-label="Smaller text" disabled={Number(sizeI) <= 0}><Minus size={14} /></button><span>Aa</span><button type="button" onClick={() => setSize(1)} aria-label="Bigger text" disabled={Number(sizeI) >= SIZES.length - 1}><Plus size={14} /></button></div>
  </div>;

  const back = (label = 'All categories') => <button type="button" className="jl-btn jn-back" onClick={() => go('home')}><ArrowLeft size={15} /> {label}</button>;
  let body: React.ReactNode;

  if (q.trim()) {
    body = <>{toolbar}<div className="jn-count">{hits.length} topic{hits.length === 1 ? '' : 's'} match “{q.trim()}”</div>
      {hits.length === 0 ? <Empty>Nothing in the notes matches “{q.trim()}”.</Empty>
        : <div className="jn-topics">{hits.slice(0, 60).map(({ c, t }) => <TopicCard key={t.id} t={t} store={store} lang={lang as Lang} tag={c.title} open={isOpen(t.id)} onToggle={() => toggle(t.id)} />)}</div>}</>;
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
    const c = NOTES_CATEGORIES.find((x) => x.id === page);
    if (!c) body = <>{back()}<Empty>This category could not be found.</Empty></>;
    else { const cs = topicStats(c.topics.map((t) => notesKey(t.id)), topics); const allOpen = c.topics.every((t) => isOpen(t.id, c.topics.length === 1));
      body = <>{back()}<div className="jn-pagehead"><span className="jn-cat-no big">{c.group === 'main' ? String(c.no).padStart(2, '0') : '+'}</span><div><h2>{c.title}</h2><p>{c.overview}</p><span className="jn-src">{pagesText(c.pages)}</span></div></div>
        <div className="jn-cat-foot big"><Bar pct={cs.pct} tone="good" /><span><b>{cs.learned}</b>/{cs.total} read</span>
          <button type="button" className="jl-btn" onClick={() => setOpenIds((o) => ({ ...o, ...Object.fromEntries(c.topics.map((t) => [t.id, !allOpen])) }))}>{allOpen ? 'Collapse all' : 'Expand all'}</button></div>
        {c.topics.length > 1 && <nav className="jn-index" aria-label="Topics in this category">{c.topics.map((t, i) => <button key={t.id} type="button" onClick={() => { setOpenIds((o) => ({ ...o, [t.id]: true })); setTimeout(() => document.getElementById(`note-${t.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); }}><span>{i + 1}</span>{t.title}{topics[notesKey(t.id)]?.learned && <Check size={12} />}</button>)}</nav>}
        <div className="jn-topics">{c.topics.map((t) => <TopicCard key={t.id} t={t} store={store} lang={lang as Lang} open={isOpen(t.id, c.topics.length === 1)} onToggle={() => toggle(t.id, c.topics.length === 1)} />)}</div></>; }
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
      <h3 className="jn-h">Revision tools</h3>
      <div className="jn-grid tools">
        <button type="button" className="jn-cat tool" onClick={() => go('tables')}><span className="jn-cat-no"><Table2 size={16} /></span><strong>Quick revision tables</strong><p>{NOTES_TABLES.length} comparison tables: data types, loops, String types, collections, throw vs throws and more.</p></button>
        <button type="button" className="jn-cat tool" onClick={() => go('checklist')}><span className="jn-cat-no"><ListChecks size={16} /></span><strong>Final revision checklist</strong><p>{NOTES_CHECKLIST.length} self-test questions — {NOTES_CHECKLIST.filter((_, i) => topics[CHECKLIST_KEY]?.checks?.[String(i)]).length} ticked.</p></button>
        <button type="button" className="jn-cat tool" onClick={() => go('about')}><span className="jn-cat-no"><BookText size={16} /></span><strong>About &amp; reading guide</strong><p>Recommended order, how to practise, accuracy notes and the original roadmap.</p></button>
      </div></>;
  }
  return <div className="jn" style={{ ['--jn-fs' as any]: `${fs}px` }}>{body}</div>;
}
export default NotesView;
