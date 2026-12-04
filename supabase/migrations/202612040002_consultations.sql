-- Migration 0002: Consultations table, integrity constraints, indexes, and RLS policies

create type public.consultation_status as enum ('scheduled', 'completed', 'cancelled');

create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 100),
  last_name text not null check (char_length(btrim(last_name)) between 1 and 100),
  reason text not null check (char_length(btrim(reason)) between 1 and 1000),
  scheduled_at timestamptz not null,
  status public.consultation_status not null default 'scheduled',
  completed_at timestamptz null,
  cancelled_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Keep status and its audit timestamps consistent in the database itself.
  constraint consultations_status_timestamps_chk check (
    (status = 'scheduled' and completed_at is null and cancelled_at is null)
    or (status = 'completed' and completed_at is not null and cancelled_at is null)
    or (status = 'cancelled' and cancelled_at is not null and completed_at is null)
  )
);

comment on table public.consultations is 'Student consultation bookings managed via API Route Handlers and RLS.';

create trigger set_consultations_updated_at
  before update on public.consultations
  for each row
  execute function public.set_updated_at();

create index idx_consultations_student_scheduled
  on public.consultations (student_id, scheduled_at desc);

create index idx_consultations_status_scheduled
  on public.consultations (status, scheduled_at desc);

create index idx_consultations_scheduled_at
  on public.consultations (scheduled_at desc);

alter table public.consultations enable row level security;

-- Admins can read every row, but there is deliberately no admin UPDATE policy,
-- so the admin view stays read-only even through direct PostgREST calls.
create policy "Students view own consultations and admins view all"
  on public.consultations
  for select
  to authenticated
  using (student_id = (select auth.uid()) or public.is_admin());

create policy "Students can book own consultations"
  on public.consultations
  for insert
  to authenticated
  with check (student_id = (select auth.uid()));

create policy "Students can update own consultations"
  on public.consultations
  for update
  to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));

-- Cancellations are soft, so clients never need DELETE on consultations.
revoke delete on table public.consultations from anon, authenticated;
