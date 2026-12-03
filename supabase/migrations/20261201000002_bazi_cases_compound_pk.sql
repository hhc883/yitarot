-- ============================================================
-- YiTatro bazi_cases: owner-scoped compound primary key & least-privilege grants
-- 1. Replace single-column PK (id) with compound PK (user_id, id)
-- 2. Revoke anon/public grants and grant explicit CRUD to authenticated
-- ============================================================

alter table public.bazi_cases
  drop constraint if exists bazi_cases_pkey;

alter table public.bazi_cases
  add constraint bazi_cases_pkey primary key (user_id, id);

revoke all on table public.bazi_cases
  from public, anon;

grant select, insert, update, delete on table public.bazi_cases
  to authenticated;
