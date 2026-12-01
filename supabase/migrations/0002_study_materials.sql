-- =============================================================================
-- StudyFlow — Study Materials Upload, Organization, Lineage & Alarm Columns
-- Run this migration after 0001_initial_schema.sql in Supabase SQL Editor.
-- =============================================================================

-- 0. Ensure Distraction Alarm preference columns exist
alter table public.preferences
  add column if not exists distraction_alarm_enabled boolean not null default true,
  add column if not exists distraction_alarm_sound_enabled boolean not null default true,
  add column if not exists distraction_alarm_sensitivity text not null default 'medium'
    check (distraction_alarm_sensitivity in ('low', 'medium', 'high'));

-- 1. Study Materials Library Metadata
create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  folder text not null default 'General',
  title text not null,
  file_name text not null,
  file_extension text not null check (file_extension in ('pdf', 'docx', 'pptx', 'txt', 'md')),
  mime_type text not null default 'application/octet-stream',
  file_size_bytes bigint not null check (file_size_bytes >= 0),
  storage_path text,
  status text not null default 'uploaded' check (status in ('uploaded', 'extracting', 'ready', 'organized', 'error')),
  error_message text,
  page_or_slide_count integer,
  word_count integer not null default 0,
  processing_origin text not null default 'local' check (processing_origin in ('local', 'gemini')),
  summary text not null default '',
  key_topics jsonb not null default '[]'::jsonb,
  glossary_terms jsonb not null default '[]'::jsonb,
  formulas jsonb not null default '[]'::jsonb,
  exam_topics jsonb not null default '[]'::jsonb,
  last_studied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Extracted / Organized Sections (with Page/Slide Source References)
create table if not exists public.study_material_sections (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.study_materials(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  section_index integer not null default 0,
  title text not null,
  source_ref text not null default 'Section 1',
  content text not null default '',
  summary text not null default '',
  key_terms jsonb not null default '[]'::jsonb,
  formulas jsonb not null default '[]'::jsonb,
  is_exam_relevant boolean not null default false,
  studied boolean not null default false,
  origin text not null default 'local' check (origin in ('local', 'gemini'))
);

-- 3. Source Material Lineage Columns on Existing Tables
alter table public.notes
  add column if not exists source_material_id uuid references public.study_materials(id) on delete set null,
  add column if not exists source_reference text,
  add column if not exists generated_by text not null default 'manual' check (generated_by in ('manual', 'local_organizer', 'gemini'));

alter table public.flashcards
  add column if not exists source_material_id uuid references public.study_materials(id) on delete set null,
  add column if not exists source_reference text,
  add column if not exists difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  add column if not exists generated_by text not null default 'manual' check (generated_by in ('manual', 'local_organizer', 'gemini'));

alter table public.quizzes
  add column if not exists source_material_id uuid references public.study_materials(id) on delete set null,
  add column if not exists generated_by text not null default 'manual' check (generated_by in ('manual', 'local_organizer', 'gemini'));

alter table public.quiz_questions
  add column if not exists source_reference text;

-- Expand quiz_questions.question_type check constraint for identification & short_answer
alter table public.quiz_questions drop constraint if exists quiz_questions_question_type_check;
alter table public.quiz_questions
  add constraint quiz_questions_question_type_check
  check (question_type in ('mcq', 'true_false', 'identification', 'short_answer'));

alter table public.tasks
  add column if not exists source_material_id uuid references public.study_materials(id) on delete set null,
  add column if not exists source_reference text,
  add column if not exists linked_exam_id uuid references public.examinations(id) on delete set null;

-- 4. Indexes & RLS
create index if not exists idx_materials_user_updated on public.study_materials(user_id, updated_at desc);
create index if not exists idx_material_sections_material on public.study_material_sections(material_id, section_index);

alter table public.study_materials enable row level security;
alter table public.study_material_sections enable row level security;

create policy "study_materials_all_own" on public.study_materials
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "study_material_sections_all_own" on public.study_material_sections
  for all using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id and exists (
      select 1 from public.study_materials
      where id = material_id and user_id = auth.uid()
    )
  );

-- Replace sections in one transaction and serialize replacements for the same document.
create or replace function public.replace_study_material_sections(
  p_material_id uuid,
  p_sections jsonb
)
returns setof public.study_material_sections
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform id from public.study_materials
    where id = p_material_id and user_id = auth.uid()
    for update;
  if not found then
    raise exception 'Study material is unavailable' using errcode = '42501';
  end if;

  delete from public.study_material_sections
    where material_id = p_material_id and user_id = auth.uid();

  return query
    insert into public.study_material_sections
      (material_id, user_id, section_index, title, source_ref, content,
       summary, key_terms, formulas, is_exam_relevant, studied, origin)
    select p_material_id, auth.uid(), section_index, title, source_ref, content,
      summary, key_terms, formulas, is_exam_relevant, studied, origin
    from jsonb_to_recordset(p_sections) as section(
      section_index integer, title text, source_ref text, content text,
      summary text, key_terms jsonb, formulas jsonb, is_exam_relevant boolean,
      studied boolean, origin text
    )
    returning *;
end;
$$;

revoke execute on function public.replace_study_material_sections(uuid, jsonb) from public;
grant execute on function public.replace_study_material_sections(uuid, jsonb) to authenticated;

-- 5. Private Supabase Storage Bucket for Uploaded Files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials',
  'study-materials',
  false,
  26214400,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/markdown',
    'application/octet-stream'
  ]
)
on conflict (id) do nothing;

create policy "study_materials_bucket_select_own" on storage.objects
  for select using (
    bucket_id = 'study-materials' and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "study_materials_bucket_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'study-materials' and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "study_materials_bucket_delete_own" on storage.objects
  for delete using (
    bucket_id = 'study-materials' and auth.uid()::text = (storage.foldername(name))[1]
  );
