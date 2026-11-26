-- =============================================================================
-- StudyFlow — AI Study Assistant Initial PostgreSQL Schema & RLS Policies
-- Run this migration in your Supabase SQL Editor (Dashboard -> SQL Editor).
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default 'Student',
  education_level text not null default 'High School',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. User Preferences (1:1 with auth.users)
create table if not exists public.preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  focus_minutes integer not null default 25 check (focus_minutes between 1 and 180),
  short_break_minutes integer not null default 5 check (short_break_minutes between 1 and 60),
  long_break_minutes integer not null default 15 check (long_break_minutes between 1 and 90),
  long_break_interval integer not null default 4 check (long_break_interval between 2 and 10),
  daily_goal_minutes integer not null default 120 check (daily_goal_minutes between 10 and 720),
  sound_notifications boolean not null default true,
  browser_notifications boolean not null default false,
  webcam_monitoring_default boolean not null default false,
  ml_feature_flags jsonb not null default '{
    "faceDetection": true,
    "eyeTracking": true,
    "blinkDetection": true,
    "headPose": true,
    "drowsinessIndicator": true,
    "handDetection": true,
    "phoneDetection": true
  }'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code text not null default '',
  color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

-- 4. Tasks & Assignments
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  description text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  completed boolean not null default false,
  due_date date,
  is_assignment boolean not null default false,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- 5. Examinations (for Exam Countdowns & Calendar)
create table if not exists public.examinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  exam_date date not null,
  location text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 6. Study Sessions (stores aggregate/derived monitoring summaries only, never video)
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  session_type text not null check (session_type in ('focus', 'short_break', 'long_break')),
  planned_duration_seconds integer not null check (planned_duration_seconds > 0),
  actual_duration_seconds integer not null check (actual_duration_seconds >= 0),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  completed boolean not null default true,
  monitoring_enabled boolean not null default false,
  monitoring_summary jsonb
);

-- 7. Notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  content text not null default '',
  tags text[] not null default '{}',
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Flashcards
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic text not null default 'General',
  front text not null,
  back text not null,
  times_reviewed integer not null default 0,
  correct_count integer not null default 0,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. Quizzes
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 10. Quiz Questions
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_type text not null check (question_type in ('mcq', 'true_false')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  correct_answer text not null,
  explanation text not null default '',
  order_index integer not null default 0
);

-- 11. Quiz Attempts
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score integer not null check (score >= 0),
  total_questions integer not null check (total_questions > 0),
  answers jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now()
);

-- =============================================================================
-- Performance Indexes
-- =============================================================================
create index if not exists idx_subjects_user on public.subjects(user_id);
create index if not exists idx_tasks_user_due on public.tasks(user_id, due_date);
create index if not exists idx_exams_user_date on public.examinations(user_id, exam_date);
create index if not exists idx_sessions_user_started on public.study_sessions(user_id, started_at desc);
create index if not exists idx_notes_user_updated on public.notes(user_id, updated_at desc);
create index if not exists idx_flashcards_user_topic on public.flashcards(user_id, topic);
create index if not exists idx_quizzes_user on public.quizzes(user_id);
create index if not exists idx_quiz_questions_quiz on public.quiz_questions(quiz_id, order_index);
create index if not exists idx_quiz_attempts_quiz on public.quiz_attempts(quiz_id, completed_at desc);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.subjects enable row level security;
alter table public.tasks enable row level security;
alter table public.examinations enable row level security;
alter table public.study_sessions enable row level security;
alter table public.notes enable row level security;
alter table public.flashcards enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;

-- Profiles policies (owner id = auth.uid())
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- Helper macro pattern: user_id = auth.uid() for all user-owned tables
create policy "preferences_all_own" on public.preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "subjects_all_own" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "tasks_all_own" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "examinations_all_own" on public.examinations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "study_sessions_all_own" on public.study_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notes_all_own" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "flashcards_all_own" on public.flashcards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "quizzes_all_own" on public.quizzes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "quiz_questions_all_own" on public.quiz_questions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "quiz_attempts_all_own" on public.quiz_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =============================================================================
-- Automatic Profile & Preferences Creation on Sign-up
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', 'Student')
  )
  on conflict (id) do nothing;

  insert into public.preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
