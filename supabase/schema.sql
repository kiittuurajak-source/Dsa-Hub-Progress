create extension if not exists pgcrypto;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student',
  email text,
  avatar_initials text not null default 'ST',
  theme text not null default 'light' check (theme in ('light','dark')),
  created_at timestamptz not null default now()
);

create table if not exists dsa_questions (
  id integer primary key,
  section text not null,
  title text not null,
  difficulty text not null check (difficulty in ('Easy','Medium','Hard')),
  pattern text not null
);
create table if not exists placement_questions (
  id integer primary key,
  topic text not null,
  title text not null,
  difficulty text not null check (difficulty in ('Easy','Medium')),
  pattern text not null,
  source text not null,
  priority text not null default 'Unranked' check (priority in ('TOP PRIORITY','HIGH','MEDIUM','LOW','Unranked'))
);

create table if not exists dsa_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id integer not null references dsa_questions(id) on delete cascade,
  solved boolean not null default false,
  hint_used boolean not null default false,
  solution_seen boolean not null default false,
  solved_at timestamptz,
  last_viewed_at timestamptz,
  code text,
  code_updated_at timestamptz,
  code2 text,
  code2_updated_at timestamptz,
  code2_passed_hash text,
  code2_passed_at timestamptz,
  primary key (user_id, question_id)
);
create table if not exists dsa_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id integer not null references dsa_questions(id) on delete cascade,
  note_text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create table if not exists activity_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  dsa_solved_count integer not null default 0,
  primary key (user_id, date)
);

create table if not exists placement_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id integer not null references placement_questions(id) on delete cascade,
  solved boolean not null default false,
  hint_used boolean not null default false,
  solution_seen boolean not null default false,
  solved_at timestamptz,
  last_viewed_at timestamptz,
  code text,
  code_updated_at timestamptz,
  code2 text,
  code2_updated_at timestamptz,
  code2_passed_hash text,
  code2_passed_at timestamptz,
  primary key (user_id, question_id)
);
create table if not exists placement_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id integer not null references placement_questions(id) on delete cascade,
  note_text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create table if not exists placement_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  placement_solved_count integer not null default 0,
  primary key (user_id, date)
);

create table if not exists custom_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  difficulty text not null check (difficulty in ('Easy','Medium','Hard')),
  topic text not null default '',
  pattern text not null default '',
  statement text not null default '',
  source text,
  link text,
  tags text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists custom_question_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references custom_questions(id) on delete cascade,
  solved boolean not null default false,
  hint_used boolean not null default false,
  solution_seen boolean not null default false,
  solved_at timestamptz,
  last_viewed_at timestamptz,
  code text,
  code_updated_at timestamptz,
  code2 text,
  code2_updated_at timestamptz,
  code2_passed_hash text,
  code2_passed_at timestamptz,
  primary key (user_id, question_id)
);
create table if not exists custom_question_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references custom_questions(id) on delete cascade,
  note_text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- safe to re-run: adds the priority column if this table already existed from an earlier version
alter table placement_questions add column if not exists priority text not null default 'Unranked';
-- safe to re-run: adds the code-editor persistence columns if these tables already existed from an earlier version
alter table dsa_progress add column if not exists code text;
alter table dsa_progress add column if not exists code_updated_at timestamptz;
alter table placement_progress add column if not exists code text;
alter table placement_progress add column if not exists code_updated_at timestamptz;
alter table custom_question_progress add column if not exists code text;
alter table custom_question_progress add column if not exists code_updated_at timestamptz;
-- Method 2 (alternative solution) columns
alter table dsa_progress add column if not exists code2 text;
alter table dsa_progress add column if not exists code2_updated_at timestamptz;
alter table dsa_progress add column if not exists code2_passed_hash text;
alter table dsa_progress add column if not exists code2_passed_at timestamptz;
alter table placement_progress add column if not exists code2 text;
alter table placement_progress add column if not exists code2_updated_at timestamptz;
alter table placement_progress add column if not exists code2_passed_hash text;
alter table placement_progress add column if not exists code2_passed_at timestamptz;
alter table custom_question_progress add column if not exists code2 text;
alter table custom_question_progress add column if not exists code2_updated_at timestamptz;
alter table custom_question_progress add column if not exists code2_passed_hash text;
alter table custom_question_progress add column if not exists code2_passed_at timestamptz;

-- Java / Python solutions (separate from JavaScript Method 1 `code` and Method 2 `code2`)
alter table dsa_progress add column if not exists java_code text;
alter table dsa_progress add column if not exists java_updated_at timestamptz;
alter table dsa_progress add column if not exists java_passed_hash text;
alter table dsa_progress add column if not exists java_passed_at timestamptz;
alter table dsa_progress add column if not exists python_code text;
alter table dsa_progress add column if not exists python_updated_at timestamptz;
alter table dsa_progress add column if not exists python_passed_hash text;
alter table dsa_progress add column if not exists python_passed_at timestamptz;
alter table placement_progress add column if not exists java_code text;
alter table placement_progress add column if not exists java_updated_at timestamptz;
alter table placement_progress add column if not exists java_passed_hash text;
alter table placement_progress add column if not exists java_passed_at timestamptz;
alter table placement_progress add column if not exists python_code text;
alter table placement_progress add column if not exists python_updated_at timestamptz;
alter table placement_progress add column if not exists python_passed_hash text;
alter table placement_progress add column if not exists python_passed_at timestamptz;
alter table custom_question_progress add column if not exists java_code text;
alter table custom_question_progress add column if not exists java_updated_at timestamptz;
alter table custom_question_progress add column if not exists java_passed_hash text;
alter table custom_question_progress add column if not exists java_passed_at timestamptz;
alter table custom_question_progress add column if not exists python_code text;
alter table custom_question_progress add column if not exists python_updated_at timestamptz;
alter table custom_question_progress add column if not exists python_passed_hash text;
alter table custom_question_progress add column if not exists python_passed_at timestamptz;

alter table profiles enable row level security;
alter table dsa_progress enable row level security;
alter table dsa_notes enable row level security;
alter table activity_log enable row level security;
alter table placement_progress enable row level security;
alter table placement_notes enable row level security;
alter table placement_activity enable row level security;
alter table custom_questions enable row level security;
alter table custom_question_progress enable row level security;
alter table custom_question_notes enable row level security;
alter table dsa_questions enable row level security;
alter table placement_questions enable row level security;

drop policy if exists profiles_self on profiles;
create policy profiles_self on profiles for all using (auth.uid()=id) with check (auth.uid()=id);
drop policy if exists dsa_questions_read on dsa_questions;
create policy dsa_questions_read on dsa_questions for select using (true);
drop policy if exists placement_questions_read on placement_questions;
create policy placement_questions_read on placement_questions for select using (true);

drop policy if exists dsa_progress_self on dsa_progress;
create policy dsa_progress_self on dsa_progress for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists dsa_notes_self on dsa_notes;
create policy dsa_notes_self on dsa_notes for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists activity_self on activity_log;
create policy activity_self on activity_log for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists placement_progress_self on placement_progress;
create policy placement_progress_self on placement_progress for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists placement_notes_self on placement_notes;
create policy placement_notes_self on placement_notes for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists placement_activity_self on placement_activity;
create policy placement_activity_self on placement_activity for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists custom_questions_self on custom_questions;
create policy custom_questions_self on custom_questions for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists custom_progress_self on custom_question_progress;
create policy custom_progress_self on custom_question_progress for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists custom_notes_self on custom_question_notes;
create policy custom_notes_self on custom_question_notes for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

create index if not exists dsa_progress_user_idx on dsa_progress(user_id);
create index if not exists placement_progress_user_idx on placement_progress(user_id);
create index if not exists custom_questions_user_idx on custom_questions(user_id);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles(id,email,display_name,avatar_initials)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name','Student'),upper(left(coalesce(new.raw_user_meta_data->>'display_name','Student'),2)))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Covered Questions (stored in custom_questions, told apart by `kind`) and a per-account heatmap start date
alter table custom_questions add column if not exists kind text not null default 'custom';
alter table profiles add column if not exists heatmap_start date;

-- ============================================================================================================
-- Technical Round (Computer Networks, OOPS, Operating System, DBMS, HR Round)
-- One row per user + subject + question id. Revisions (0-3), bookmark and personal notes are saved here.
-- `completed` is derived by the database: true once the 3rd revision is reached.
-- ============================================================================================================
create table if not exists technical_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 40),
  question_id integer not null,
  revision_count smallint not null default 0 check (revision_count between 0 and 3),
  completed boolean generated always as (revision_count >= 3) stored,
  bookmarked boolean not null default false,
  notes text not null default '',
  revised_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, subject, question_id)
);
alter table technical_progress enable row level security;
drop policy if exists technical_progress_self on technical_progress;
create policy technical_progress_self on technical_progress for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- ============================================================================================================
-- Technical Round: your own courses, categories and questions (created on the website, stored per user).
-- The built-in subjects (JSON files) are never touched. A "subject" key is either a built-in key (e.g. 'oops')
-- or the id of one of your courses; technical_progress (revisions, bookmarks, notes) uses the same key + question id.
-- ============================================================================================================
create table if not exists technical_courses (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 40),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  icon text not null default 'book',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table if not exists technical_categories (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 40),
  subject text not null check (char_length(subject) between 1 and 40),
  name text not null check (char_length(name) between 1 and 160),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table if not exists technical_questions (
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 40),
  question_id integer not null check (question_id > 0),
  category_id text,
  builtin_category text,
  subcategory text,
  question text not null check (char_length(question) between 1 and 1000),
  english text not null default '',
  hinglish text not null default '',
  code_language text,
  code_snippet text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, subject, question_id),
  foreign key (user_id, category_id) references technical_categories(user_id, id) on delete cascade,
  check ((category_id is not null) <> (builtin_category is not null))
);
alter table technical_courses enable row level security;
alter table technical_categories enable row level security;
alter table technical_questions enable row level security;
drop policy if exists technical_courses_self on technical_courses;
create policy technical_courses_self on technical_courses for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists technical_categories_self on technical_categories;
create policy technical_categories_self on technical_categories for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists technical_questions_self on technical_questions;
create policy technical_questions_self on technical_questions for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- ============================================================================================================
-- v28 (1/2): structured questions for My Questions & Covered Questions.
-- Extra fields are additive: every existing question keeps working and simply has these fields empty.
-- ============================================================================================================
alter table custom_questions add column if not exists input_format text not null default '';
alter table custom_questions add column if not exists output_format text not null default '';
alter table custom_questions add column if not exists example text not null default '';
alter table custom_questions add column if not exists hint text not null default '';
alter table custom_questions add column if not exists solution text not null default '';

-- ============================================================================================================
-- v28 (2/2): Smart Revision & Question Tracking.
-- ONE row per user + question (qkey):  'dsa:<id>' · 'placement:<id>' · 'custom:<uuid>' (My + Covered) · 'tech:<subject>:<id>'.
-- Solved / hint / solution state stays in the existing progress tables (shared by every screen); this table holds the
-- first-activity date, the fixed Day 5 / 10 / 15 schedule and the three independent revision ticks.
-- ============================================================================================================
create table if not exists question_tracker (
  user_id uuid not null references auth.users(id) on delete cascade,
  qkey text not null check (char_length(qkey) between 3 and 120),
  module text not null default '',
  title text not null default '',
  category text not null default '',
  first_seen_at timestamptz not null default now(),
  rev1_due date not null,
  rev2_due date not null,
  rev3_due date not null,
  rev1_done_at timestamptz,
  rev2_done_at timestamptz,
  rev3_done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, qkey)
);
create index if not exists question_tracker_user_idx on question_tracker (user_id);
-- The original schedule can never be reset or moved, whichever device / request writes the row.
create or replace function question_tracker_keep_schedule() returns trigger language plpgsql as $$
begin
  new.first_seen_at := old.first_seen_at;
  new.rev1_due := old.rev1_due;
  new.rev2_due := old.rev2_due;
  new.rev3_due := old.rev3_due;
  return new;
end $$;
drop trigger if exists question_tracker_keep_schedule on question_tracker;
create trigger question_tracker_keep_schedule before update on question_tracker for each row execute function question_tracker_keep_schedule();
alter table question_tracker enable row level security;
drop policy if exists question_tracker_self on question_tracker;
create policy question_tracker_self on question_tracker for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- ============================================================================================================
-- v29: edit the built-in DSA / Placement questions (name, description, examples, hint).
-- The built-in data is never changed: your edits are stored per user here and shown instead of the original.
-- "Reset" simply deletes the row. qkey = 'dsa:<id>' or 'placement:<id>'.
-- ============================================================================================================
create table if not exists question_overrides (
  user_id uuid not null references auth.users(id) on delete cascade,
  qkey text not null check (char_length(qkey) between 3 and 60),
  title text not null default '',
  description text not null default '',
  hint text not null default '',
  examples jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, qkey)
);
alter table question_overrides enable row level security;
drop policy if exists question_overrides_self on question_overrides;
create policy question_overrides_self on question_overrides for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- ============================================================================================================
-- v32: how each revision went (solved on my own / used a hint / saw the solution), saved per revision.
-- ============================================================================================================
alter table question_tracker add column if not exists rev1_mode text check (rev1_mode in ('solved','hint','seen'));
alter table question_tracker add column if not exists rev2_mode text check (rev2_mode in ('solved','hint','seen'));
alter table question_tracker add column if not exists rev3_mode text check (rev3_mode in ('solved','hint','seen'));

-- v33: a question is shown as "Seen" (red) only after a real attempt (Run code / Submit), not when it is merely opened.
alter table question_tracker add column if not exists attempted_at timestamptz;

-- v38: Technical Revision page (dates + archive). Technical Round revisions stay in technical_progress.
alter table technical_progress add column if not exists rev_started_on date;
alter table technical_progress add column if not exists rev_archived boolean not null default false;

-- v39: Archive on the Revision page (Clear moves a question to the Archive instead of deleting its schedule and ticks).
alter table question_tracker add column if not exists archived_at timestamptz;

-- ============================================================================================================
-- v50: Java DSA Lab. Completely separate from the DSA / Placement / Technical Round tables (own tables, own statistics).
-- Every row belongs to one user; RLS lets a user read and write only their own rows.
-- ============================================================================================================
-- one row per question: status, bookmark, personal notes, the Java code and the custom input
create table if not exists java_lab_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  qkey text not null check (char_length(qkey) between 3 and 120),
  status text not null default 'todo' check (status in ('todo','attempted','solved')),
  bookmarked boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 20000),
  code text not null default '' check (char_length(code) <= 100000),
  stdin text not null default '' check (char_length(stdin) <= 20000),
  solved_at timestamptz,
  last_opened_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, qkey)
);
-- Java revision tracker: same shape as question_tracker (Day 5 / 10 / 15, three independent ticks)
create table if not exists java_lab_tracker (
  user_id uuid not null references auth.users(id) on delete cascade,
  qkey text not null check (char_length(qkey) between 3 and 120),
  module text not null default '',
  title text not null default '',
  category text not null default '',
  first_seen_at timestamptz not null default now(),
  rev1_due date not null,
  rev2_due date not null,
  rev3_due date not null,
  rev1_done_at timestamptz,
  rev2_done_at timestamptz,
  rev3_done_at timestamptz,
  rev1_mode text check (rev1_mode in ('solved','hint','seen')),
  rev2_mode text check (rev2_mode in ('solved','hint','seen')),
  rev3_mode text check (rev3_mode in ('solved','hint','seen')),
  attempted_at timestamptz,
  archived_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, qkey)
);
drop trigger if exists java_lab_tracker_keep_schedule on java_lab_tracker;
create trigger java_lab_tracker_keep_schedule before update on java_lab_tracker for each row execute function question_tracker_keep_schedule();
-- Complexity practice: the answer the student selected (accuracy is calculated from these rows)
create table if not exists java_lab_complexity (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null check (char_length(question_id) between 2 and 40),
  selected text not null check (char_length(selected) <= 120),
  correct boolean not null,
  attempts int not null default 1 check (attempts >= 1),
  first_try_correct boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
-- Learning-hub topics: roadmap topics, patterns, guide sections and the Arrays/Strings operation checklists
create table if not exists java_lab_topics (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (char_length(key) between 3 and 120),
  learned boolean not null default false,
  revised boolean not null default false,
  checks jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
-- Learning activity: number of study actions per day
create table if not exists java_lab_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  count int not null default 0 check (count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table java_lab_items enable row level security;
alter table java_lab_tracker enable row level security;
alter table java_lab_complexity enable row level security;
alter table java_lab_topics enable row level security;
alter table java_lab_activity enable row level security;
drop policy if exists java_lab_items_self on java_lab_items;
create policy java_lab_items_self on java_lab_items for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists java_lab_tracker_self on java_lab_tracker;
create policy java_lab_tracker_self on java_lab_tracker for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists java_lab_complexity_self on java_lab_complexity;
create policy java_lab_complexity_self on java_lab_complexity for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists java_lab_topics_self on java_lab_topics;
create policy java_lab_topics_self on java_lab_topics for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists java_lab_activity_self on java_lab_activity;
create policy java_lab_activity_self on java_lab_activity for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- ============================================================================================================
-- v51: Java DSA Lab — how a question was solved (on my own / with a hint / after seeing the solution), plus the student's own
-- categories, questions and edits of the built-in ones. Built-in data is never changed: edits are stored here and shown instead.
-- ============================================================================================================
alter table java_lab_items add column if not exists solve_mode text check (solve_mode in ('solved','hint','seen'));
create table if not exists java_lab_content (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (char_length(id) between 3 and 140),          -- custom question / custom category id, or the id of the built-in item that was edited
  type text not null check (type in ('question','group','override')),
  bank text not null check (bank in ('logic','arr','oops')),
  phase_id text not null default '',
  group_id text not null default '',
  title text not null default '' check (char_length(title) <= 400),
  body jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table java_lab_content enable row level security;
drop policy if exists java_lab_content_self on java_lab_content;
create policy java_lab_content_self on java_lab_content for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- ============================================================================================================
-- v52 / v53 — Java DSA Lab: "Rough Practice" snippets (type 'snippet', bank 'rough') and editable Java Notes
-- (type 'note', bank 'notes'). Only widens the two check constraints on java_lab_content; nothing existing changes.
-- Run it ONCE in the Supabase SQL editor (safe to run again).
-- ============================================================================================================
alter table java_lab_content drop constraint if exists java_lab_content_type_check;
alter table java_lab_content add constraint java_lab_content_type_check check (type in ('question','group','override','snippet','note'));
alter table java_lab_content drop constraint if exists java_lab_content_bank_check;
alter table java_lab_content add constraint java_lab_content_bank_check check (bank in ('logic','arr','oops','rough','notes'));
