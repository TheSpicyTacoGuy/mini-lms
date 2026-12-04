-- 100,000-row scalability benchmark for the local Supabase database.
-- Everything runs inside one transaction and is rolled back at the end.

\set ON_ERROR_STOP on
\pset pager off
\timing on

begin;

do $$
begin
  if not exists (
    select 1 from auth.users
    where id = '11111111-1111-4111-8111-111111111111'
  ) then
    raise exception 'Seeded student is missing. Run: npx supabase db reset --yes';
  end if;
end
$$;

\echo '=== insert 100000 rows ==='
insert into public.consultations (student_id, first_name, last_name, reason, scheduled_at)
select
  '11111111-1111-4111-8111-111111111111'::uuid,
  'Bench' || g,
  'User' || g,
  'Benchmark reason ' || g || ' for scalability testing',
  now() + (g || ' minutes')::interval
from generate_series(1, 100000) g;
analyze public.consultations;

\echo '=== exact count ==='
explain (analyze, buffers) select count(*) from public.consultations;

\echo '=== admin search with trigram indexes (default plan) ==='
explain (analyze, buffers)
select id from public.consultations
where first_name ilike '%99999%'
   or last_name ilike '%99999%'
   or reason ilike '%99999%';

\echo '=== admin search with a forced sequential scan ==='
set local enable_bitmapscan = off;
set local enable_indexscan = off;
explain (analyze, buffers)
select id from public.consultations
where first_name ilike '%99999%'
   or last_name ilike '%99999%'
   or reason ilike '%99999%';
reset enable_bitmapscan;
reset enable_indexscan;

\echo '=== list page at offset 50000 ==='
explain (analyze, buffers)
select id from public.consultations
order by scheduled_at desc
limit 20 offset 50000;

\echo '=== student RLS plan ==='
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111"}';
set local role authenticated;
explain (analyze, buffers) select id from public.consultations limit 20;
reset role;

\echo '=== admin RLS count ==='
set local request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333"}';
set local role authenticated;
explain (analyze, buffers) select count(*) from public.consultations;
reset role;

rollback;

\echo '=== rolled back; no data changed ==='
