-- Preserve whole-minute defaults for existing accounts while allowing exact durations.
alter table public.preferences
  add column if not exists focus_duration_seconds integer
    check (focus_duration_seconds between 1 and 10800),
  add column if not exists short_break_duration_seconds integer
    check (short_break_duration_seconds between 1 and 3600),
  add column if not exists long_break_duration_seconds integer
    check (long_break_duration_seconds between 1 and 5400);
