-- ============================================================
-- YiTatro 八字命理云端案例表（手动保存 / 更新，跨设备同步）
-- 遵循 owner RLS：仅登录用户本人可读写改删自己的案例
-- ============================================================

create table if not exists public.bazi_cases (
  id           text primary key default (gen_random_uuid()::text),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null,
  question     text,
  summary      text not null default '',
  full_content text not null,
  bazi_input   jsonb,
  chat_history jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists bazi_cases_user_updated_idx
  on public.bazi_cases (user_id, updated_at desc);

alter table public.bazi_cases enable row level security;

create policy "bazi_cases: select own"
  on public.bazi_cases for select
  to authenticated
  using (auth.uid() = user_id);

create policy "bazi_cases: insert own"
  on public.bazi_cases for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "bazi_cases: update own"
  on public.bazi_cases for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "bazi_cases: delete own"
  on public.bazi_cases for delete
  to authenticated
  using (auth.uid() = user_id);
