-- raise agent usage caps
-- Keep today's usage rows. A higher cap makes remaining runs available
-- immediately. reserve_agent_run stays service_role only.

alter table public.agent_usage_daily drop constraint agent_usage_daily_cap_ck;

alter table public.agent_usage_daily add constraint agent_usage_daily_cap_ck check (
  (scope = 'user' and run_count <= 40)
  or (scope = 'account' and run_count <= 400)
);

create or replace function public.reserve_agent_run(user_id text)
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
  user_cap constant integer := 40;
  account_cap constant integer := 400;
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
    user_remaining := case when user_n >= user_cap then 0 else user_cap - user_n end;
    account_remaining := case when account_n >= account_cap then 0 else account_cap - account_n end;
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
