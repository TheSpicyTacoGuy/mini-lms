-- Scalability: trigram indexes for admin search and an RLS initplan for the admin check.

create extension if not exists pg_trgm with schema extensions;

-- The admin search uses ILIKE '%term%' across these three columns. GIN trigram
-- indexes keep those patterns index-backed as the table grows.
create index if not exists idx_consultations_first_name_trgm
  on public.consultations using gin (first_name gin_trgm_ops);

create index if not exists idx_consultations_last_name_trgm
  on public.consultations using gin (last_name gin_trgm_ops);

create index if not exists idx_consultations_reason_trgm
  on public.consultations using gin (reason gin_trgm_ops);

-- Wrap is_admin() in a scalar subquery so Postgres plans it once per query as an
-- InitPlan, rather than evaluating the function for every row.
drop policy if exists "Students view own consultations and admins view all"
  on public.consultations;

create policy "Students view own consultations and admins view all"
  on public.consultations
  for select
  to authenticated
  using (
    student_id = (select auth.uid())
    or (select public.is_admin())
  );
