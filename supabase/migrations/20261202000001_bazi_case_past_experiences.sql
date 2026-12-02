-- ============================================================
-- YiTatro bazi_cases: add optional manual past_experiences field
-- Additive migration preserving existing owner RLS and grants
-- ============================================================

alter table public.bazi_cases
  add column if not exists past_experiences text;

alter table public.bazi_cases
  drop constraint if exists bazi_cases_past_experiences_len;

alter table public.bazi_cases
  add constraint bazi_cases_past_experiences_len
  check (past_experiences is null or char_length(past_experiences) <= 1000);
