-- Phase 1: roster only. No employee records, coaching data, or passwords.
-- All roster mutations and reads use the trusted server function.
create schema if not exists private;
revoke all on schema private from public;
create table public.coaching_leaders (
  user_id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null check (char_length(full_name) between 1 and 160),
  email text not null unique check (email = lower(email)),
  role text not null check (role in ('manager','supervisor','qa')),
  active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.coaching_leaders enable row level security;
revoke all on public.coaching_leaders from public, anon, authenticated;
grant select, insert, update on public.coaching_leaders to service_role;
-- Future record policies must call this helper on EVERY protected request.
-- A revoked or pending leader cannot access protected records even with an old JWT.
create or replace function private.coaching_role()
returns text language sql stable security definer set search_path = ''
as $$
 select l.role from public.coaching_leaders l
 where l.user_id = (select auth.uid()) and l.active and not l.must_change_password
   and l.email = lower(coalesce((select auth.jwt())->>'email',''));
$$;
revoke all on function private.coaching_role() from public, anon;
grant execute on function private.coaching_role() to authenticated;
comment on function private.coaching_role() is 'Phase 2 must use this live roster check plus record assignment and authorship policies; no coaching records exist in Phase 1.';
