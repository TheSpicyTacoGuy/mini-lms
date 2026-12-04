-- Migration 0001: Application roles, user_roles table, triggers, and RBAC helper

create type public.app_role as enum ('student', 'admin');

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_roles is 'Application RBAC role assigned to each user.';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_user_roles_updated_at
  before update on public.user_roles
  for each row
  execute function public.set_updated_at();

-- Provision a least-privileged role for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- SECURITY DEFINER lets RLS read user_roles without recursing into that table's
-- own policies; the empty search_path prevents object hijacking.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.user_roles enable row level security;

create policy "Users can view their own role"
  on public.user_roles
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete on table public.user_roles from anon, authenticated;
