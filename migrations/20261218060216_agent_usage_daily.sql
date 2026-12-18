-- One reserved analysis per signed-in run. The table is not granted to anon or
-- authenticated. service_role bypasses row level security and is the only role
-- that may execute reserve_agent_run.

create table public.agent_usage_daily (
  scope text not null,
  scope_key text not null,
  usage_date date not null,
  run_count integer not null default 0,
  constraint agent_usage_daily_pkey primary key (scope, scope_key, usage_date),
  constraint agent_usage_daily_scope_ck check (scope in ('user', 'account')),
  constraint agent_usage_daily_count_ck check (run_count >= 0),
  constraint agent_usage_daily_key_ck check (
    (scope = 'user' and scope_key <> 'account' and char_length(scope_key) between 1 and 128)
    or (scope = 'account' and scope_key = 'account')
  ),
  constraint agent_usage_daily_cap_ck check (
    (scope = 'user' and run_count <= 15)
    or (scope = 'account' and run_count <= 40)
  )
);

alter table public.agent_usage_daily enable row level security;

revoke all on table public.agent_usage_daily from public, anon, authenticated;
grant select, insert, update on table public.agent_usage_daily to service_role;

create function public.reserve_agent_run(user_id text)
returns table (
  allowed boolean,
  user_remaining integer,
  account_remaining integer
)
language plpgsql
volatile
security invoker
set search_path = ''
as $fn$
declare
  today date := (pg_catalog.timezone('utc', pg_catalog.clock_timestamp()))::date;
  user_cap constant integer := 15;
  account_cap constant integer := 40;
  user_n integer;
  account_n integer;
begin
  if user_id is null then
    raise exception 'rejected user id';
  end if;
  if user_id = 'account' or pg_catalog.char_length(pg_catalog.btrim(user_id)) = 0 or pg_catalog.char_length(user_id) > 128 then
    raise exception 'rejected user id';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(8142, 181);

  insert into public.agent_usage_daily (scope, scope_key, usage_date, run_count)
  values ('account', 'account', today, 0)
  on conflict (scope, scope_key, usage_date) do nothing;

  insert into public.agent_usage_daily (scope, scope_key, usage_date, run_count)
  values ('user', user_id, today, 0)
  on conflict (scope, scope_key, usage_date) do nothing;

  select run_count into account_n
  from public.agent_usage_daily
  where scope = 'account' and scope_key = 'account' and usage_date = today
  for update;

  select run_count into user_n
  from public.agent_usage_daily
  where scope = 'user' and scope_key = user_id and usage_date = today
  for update;

  if account_n >= account_cap or user_n >= user_cap then
    allowed := false;
    user_remaining := pg_catalog.greatest(0, user_cap - user_n);
    account_remaining := pg_catalog.greatest(0, account_cap - account_n);
    return next;
    return;
  end if;

  update public.agent_usage_daily
  set run_count = run_count + 1
  where scope = 'account' and scope_key = 'account' and usage_date = today;

  update public.agent_usage_daily
  set run_count = run_count + 1
  where scope = 'user' and scope_key = user_id and usage_date = today;

  allowed := true;
  user_remaining := user_cap - (user_n + 1);
  account_remaining := account_cap - (account_n + 1);
  return next;
end;
$fn$;

revoke all on function public.reserve_agent_run(text) from public;
revoke execute on function public.reserve_agent_run(text) from anon, authenticated;
grant execute on function public.reserve_agent_run(text) to service_role;
