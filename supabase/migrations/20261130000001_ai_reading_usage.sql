-- Tracks completed model-backed readings and follow-ups (one row per completed
-- request, rather than total provider invocations) independently of credit
-- deductions (which can be waived, refunded, or bundled) and report storage
-- (which can be skipped, deleted, or persisted separately).

create table if not exists public.ai_reading_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module text not null check (module in ('tarot', 'bazi', 'liuyao', 'meihua', 'qimen', 'liuren', 'ziwei')),
  kind text not null check (kind in ('reading', 'follow_up')),
  completed_at timestamptz not null default now()
);

create index if not exists ai_reading_usage_completed_at_idx
  on public.ai_reading_usage (completed_at desc);

create index if not exists ai_reading_usage_user_completed_at_idx
  on public.ai_reading_usage (user_id, completed_at desc);

alter table public.ai_reading_usage enable row level security;

revoke all on table public.ai_reading_usage
  from public, anon, authenticated, service_role;

grant select, insert on table public.ai_reading_usage
  to service_role;

create or replace function public.admin_ai_reading_usage(
  p_days integer default 0,
  p_search text default null,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_days integer;
  v_page integer;
  v_page_size integer;
  v_offset bigint;
  v_search_lower text;
  v_result jsonb;
begin
  v_days := case
    when p_days is null or p_days <= 0 then 0
    else least(p_days, 3650)
  end;

  v_page := greatest(coalesce(p_page, 1), 1);
  v_page_size := least(greatest(coalesce(p_page_size, 20), 1), 100);
  v_offset := (v_page::bigint - 1) * v_page_size::bigint;
  v_search_lower := pg_catalog.lower(pg_catalog.left(pg_catalog.btrim(coalesce(p_search, '')), 200));

  with filtered_events as (
    select
      u.user_id,
      u.kind,
      u.completed_at
    from public.ai_reading_usage as u
    left join public.profiles as p
      on p.id = u.user_id
    where
      (
        v_days = 0
        or u.completed_at >= pg_catalog.now() - pg_catalog.make_interval(days => v_days)
      )
      and (
        v_search_lower = ''
        or pg_catalog.strpos(pg_catalog.lower(coalesce(p.email, '')), v_search_lower) > 0
        or pg_catalog.strpos(pg_catalog.lower(coalesce(p.display_name, '')), v_search_lower) > 0
        or pg_catalog.strpos(pg_catalog.lower(u.user_id::text), v_search_lower) > 0
      )
  ),
  grouped_users as (
    select
      fe.user_id,
      count(*) filter (where fe.kind = 'reading')::bigint as readings,
      count(*) filter (where fe.kind = 'follow_up')::bigint as follow_ups,
      max(fe.completed_at) as last_used_at
    from filtered_events as fe
    group by fe.user_id
  ),
  totals as (
    select
      count(*)::bigint as total_users,
      coalesce(sum(gu.readings), 0)::bigint as total_readings,
      coalesce(sum(gu.follow_ups), 0)::bigint as total_follow_ups
    from grouped_users as gu
  ),
  paged_users as (
    select
      gu.user_id,
      p.email,
      p.display_name,
      gu.readings,
      gu.follow_ups,
      gu.last_used_at
    from grouped_users as gu
    left join public.profiles as p
      on p.id = gu.user_id
    order by
      (gu.readings + gu.follow_ups) desc,
      gu.last_used_at desc,
      gu.user_id asc
    offset v_offset
    limit v_page_size
  )
  select pg_catalog.jsonb_build_object(
    'totalUsers', t.total_users,
    'totalReadings', t.total_readings,
    'totalFollowUps', t.total_follow_ups,
    'rows', coalesce(
      (
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'userId', pu.user_id,
            'email', pu.email,
            'displayName', pu.display_name,
            'readings', pu.readings,
            'followUps', pu.follow_ups,
            'lastUsedAt', pg_catalog.to_char(pu.last_used_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
          )
          order by
            (pu.readings + pu.follow_ups) desc,
            pu.last_used_at desc,
            pu.user_id asc
        )
        from paged_users as pu
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from totals as t;

  return v_result;
end;
$$;

revoke all on function public.admin_ai_reading_usage(integer, text, integer, integer)
  from public, anon, authenticated;

grant execute on function public.admin_ai_reading_usage(integer, text, integer, integer)
  to service_role;
