# DSA Progress Hub

A production-ready Next.js + Supabase dashboard for two independent practice tracks:

- Official DSA syllabus: 355 questions
- Company Placement track: 281 questions (Unthinkable Solutions LLP • Daffodil Software)
- My Questions: user-scoped custom practice, excluded from official counts

## Run

1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. Copy `.env.example` to `.env.local` and fill the Supabase URL + anon key.
4. Install dependencies with `npm install`.
5. Seed official question tables using the service-role key:

```bash
NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed
```

6. Start with `npm run dev`.

## Important architecture

Official question records are bundled from the supplied prompt files and also seeded into their own Supabase tables. Progress, notes and activity are user-scoped. DSA, Placement and My Questions use separate progress/count/activity storage and never share official totals.

## Included UX

Authentication, session persistence, theme toggle, dashboard stats, separate DSA/Placement charts, 364-day activity heatmaps, combined recent activity labels, multi-filter search, solved/hint/solution status controls, private autosaving notes, question detail drawer, My Questions add/edit/delete, and responsive mobile sidebar.

## Source fidelity

`lib/dsaQuestions.json` contains the 355 DSA rows and `lib/placementQuestions.json` contains the 281 Placement rows extracted field-for-field from the provided prompt files. No questions are generated outside those source lists for the official modules.

## Code editor: JavaScript, Java and Python

The editor has a **language dropdown** and four tabs: `Method 1` and `Method 2` (JavaScript, unchanged), `Java Method` and `Python Method`.
Every tab has Run, Save, Reset and Submit. Each question keeps its own code per language — they never overwrite each other.

| Language | Where it runs | Needs |
|---|---|---|
| JavaScript | your browser (Web Worker) | nothing |
| Python | your browser — real CPython via Pyodide (WebAssembly), served from `public/pyodide` | nothing (works offline after the first run / "Save for offline") |
| Java | the server route `app/api/run/route.ts` (a browser cannot run a JVM) | a Java runner — see below |

**Database:** run the updated `supabase/schema.sql` once (it only adds `java_*` / `python_*` columns with `add column if not exists`; nothing existing is changed).

**Java runner (pick one):**
1. *On your own computer:* install a JDK (11+), make sure `javac` and `java` work in a terminal, then `npm run dev`. Dev mode runs Java with your local JDK automatically.
2. *On a public website:* point `EXEC_API_URL` at a sandboxed Piston-compatible runner (see `.env.example`). Do **not** enable `ALLOW_LOCAL_EXEC=true` on a public server — that runs students' code on your machine without a sandbox.
If neither is set, the Java tab shows a clear "not set up" message and JavaScript / Python keep working. The route only accepts signed-in users.

**Submit** (Java / Python) works like JavaScript Method 2: it runs the code, shows the real output or error, saves it and marks the version as submitted (the tick). It never blocks on wrong output. Programs have no keyboard input (`input()` / `Scanner(System.in)` get an empty stdin) — put sample values in variables, as the starter code does.

## Technical Round (Computer Networks, OOPS, Operating System, DBMS, HR Round)

Sidebar → **Technical Round** → subject cards → category cards → question cards → full question details.
- The five JSON files in `lib/technical/` are the only source of questions and answers (nothing is rewritten). Categories are read from the data, subcategories and `code` are shown only when they are not null.
- Answers are rendered as Markdown (tables, bold, lists, code blocks, line breaks) by `components/TechMarkdown.tsx`.
- Every question has a 3-level revision tracker (1 tick → 2 ticks → 3 ticks = completed), a bookmark and personal notes.
- Saved in Supabase table `technical_progress` (one row per user + subject + question id, saved with upsert, row level security, so it survives refresh, logout/login and other devices). **Run the updated `supabase/schema.sql` once.**
- **Progress** page: new "Technical Round Progress" section (overall, per subject and per category). **Bookmarks / Notes** page: a Technical Round section lists bookmarked / noted questions.
- To replace a question file later, overwrite the JSON in `lib/technical/` keeping the same structure.

### More subjects, and your own courses (Technical Round)
- Five more built-in subjects (JavaScript, Node.js & Express, HTML, CSS, React) come from their JSON files in `lib/technical/` and work exactly like the first five.
- **Add course** (Technical Round page) creates your own course: name, description and icon. Inside any course (built-in or yours) **Create category** adds your own categories, and inside any category **Add question** adds your own questions (custom ID, title, English + Hinglish answer, optional code and subcategory). Your own courses / categories / questions can be edited and deleted; the built-in JSON content cannot be changed.
- Everything has the same cards, details, 3-level revisions, notes, bookmarks and Progress tracking. It is saved per user in Supabase (`technical_courses`, `technical_categories`, `technical_questions`, plus `technical_progress`). **Run the updated `supabase/schema.sql` once.**



## v28 — Structured questions, DSA Theory, Smart Revision

**Run `supabase/schema.sql` once in the Supabase SQL editor** (it is safe to re-run). It adds the new question columns and the `question_tracker` table.

### Structured My Questions / Covered Questions
Both Add forms (and Edit) now have: Question title · Difficulty · Topic / Category · Pattern · Problem statement · Input · Output · Example · Hint · Solution / Explanation · Source · Link (tags are still available). Opening a question shows them as separate, clearly labelled blocks (Hint and Solution stay hidden until you press *Show*; showing one records a "hint viewed" / "solution viewed", never a solve). The new columns are additive, so every existing question keeps working — open it and press **Edit** to fill in the new fields.

### DSA Theory (Technical Round)
`lib/technical/dsa_interview_questions.json` is registered as a new Technical Round subject, **DSA Theory** — 15 categories created from the file, 154 questions with the exact English / Hinglish answers and code. Bookmarks, notes, revisions and Supabase saving work exactly like the other subjects; the existing subjects are untouched.

### Smart Revision & Question Tracking
- One tracker row per user + question (`question_tracker`, key `dsa:<id>` · `placement:<id>` · `custom:<uuid>` (My + Covered) · `tech:<subject>:<id>`), so the same question shows the same status and ticks in the list, the detail view, the Code Editor, the Technical Round page and the Dashboard.
- Tracking starts on the first activity (open, attempt, hint, solution or solve — even if never solved). The schedule is fixed at day 5 / 10 / 15 and cannot be reset (the database itself refuses to move it).
- Three independent ticks per question. Colours: red = seen · yellow = hint / solution viewed · green = independently solved once · purple = all 3 revisions done. Solved state lives in the existing progress tables, so a hint or solution view can never count as a solve.
- Dashboard → **Upcoming Revisions** (directly under the Activity heatmap): overdue first, then due today, then upcoming; *Open* and *Complete* buttons; completed revisions disappear.
- Technical Round: the existing revision button and the new ticks are the same record (`technical_progress.revision_count` always equals the ticks done).
- Colours come from theme variables (`--danger`, `--hint`, `--good`, `--purple`, …) so all 11 themes restyle everything automatically.
- Logic tests with simulated dates: `npm run test:revision`.


## Custom input (stdin) in the code editor
Every language has a **Custom input** box above the output. Its text is passed to the program when you press Run (and Submit):
- **Java** — `Scanner(System.in)` (sent to the server runner with the code).
- **Python** — `input()` / `sys.stdin`; one line per `input()` call, `EOFError` when the input is used up.
- **JavaScript** — `require('fs').readFileSync(0,'utf8')`, `readline` (`rl.on('line')`, `rl.question`, `for await … of rl`), `readline/promises`, `process.stdin.on('data'/'end')` and `prompt()`.

The box is remembered per question on this device. Limit: 20,000 characters. Tests: `npm run test:stdin` (the Java test needs a JDK with `javac` on PATH).


## Java DSA Lab (sidebar → Java DSA Lab)
A self-contained section with 7 hubs, all built from the 7 supplied JSON files (`lib/javalab/data/`): **Logic Mastery** (6 phases · 280 questions), **Arrays & Strings Practice Hub** (6 phases · 210 questions + 72 operation tasks), **Complexity Analysis – Practice Set** (25 questions, selectable Big-O answers, accuracy), **Time Complexity Master Guide**, **DSA Learning Hub** (21-topic roadmap + decision diagrams), **DSA Pattern Identification** (15 patterns + confusion zone) and **Java OOPS – Interview Preparation Hub** (8 stages · 12 categories · 140 questions).

- **Run the SQL once:** the `v50: Java DSA Lab` block at the end of `supabase/schema.sql` creates `java_lab_items`, `java_lab_tracker`, `java_lab_complexity`, `java_lab_topics` and `java_lab_activity` (row level security: each user only sees their own rows). Until it is run the lab still works and keeps everything on the device; a banner explains the missing step.
- **Separate statistics:** the lab has its own tables and its own numbers — your DSA, Placement and Technical Round progress, revision and Revision pages are untouched.
- **Java editor:** Monaco (same themes / offline copy as the other editors) with Java colouring, suggestions and snippets, Run, Save, Reset, Submit, custom input (stdin), output and error panels, autosave and restore per question. It uses the existing `/api/run` Java runner (`EXEC_API_KEY`). *Submit* runs the program and marks the question **Solved** only if it compiles and runs without an error.
- **Java Revision Tracker:** Day 5 / 10 / 15, three ordered ticks (with "solved / hint / solution"), overdue / due today / upcoming, archive — the same engine as the main Revision page, saved in `java_lab_tracker`.
- **Sync:** every change is saved immediately on the device and uploaded to Supabase; changes made offline are queued and uploaded when the connection returns. The lab re-reads your account on open, on focus and when it comes back online, so PC and phone stay in step.
- **Diagrams:** the flowcharts in the guide and the roadmap are drawn by a small built-in engine (`lib/javalab/mermaid.ts`) — zoom, drag, fullscreen, click a box to follow its path.
- Tests: `npm run test:javalab`.


### Java DSA Lab — v51 changes
- **Mark solved / completed / Submit** always asks *how*: on my own (green) · with a hint (yellow) · after seeing the solution (red). The colour stays on the question's chip. Opening or running a question never schedules a revision or shows "Seen" — the Day 5 / 10 / 15 schedule starts when you mark the question.
- **Arrays & Strings phases 1 and 3:** every operation task is now a full practice item (Java editor, notes, bookmark, revision), not just a checkbox.
- **Add and edit:** every hub can take new categories and questions (same fields and layout as the built-in ones). Any question, task or category can be edited — an edit first asks *Yes / No*. Built-in content is never changed: your version is stored in `java_lab_content` and "Reset to original" brings the original back. "What to do / What not to do" stay hidden until you press *Show*, like a hint.
- Run the **`v51`** block of `supabase/schema.sql` (adds `java_lab_items.solve_mode` and the `java_lab_content` table).
