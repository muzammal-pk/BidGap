-- Delete a signed-in painter's job and every revision of that project.
-- Demo bids stay. bid_lines and bid_snapshots cascade from bids.
-- The function runs as the caller, so existing owner RLS still applies.

create function public.delete_owned_job(target_bid_id uuid)
returns table (
  project_name text,
  deleted_count integer
)
language plpgsql
volatile
security invoker
set search_path = ''
as $fn$
declare
  uid text := (select auth.uid());
  start_id uuid;
  walk_id uuid;
  next_id uuid;
  root_id uuid;
  found_name text;
  hops integer := 0;
  ids uuid[];
  removed integer := 0;
begin
  if uid is null or pg_catalog.btrim(uid) = '' then
    raise exception 'sign in required';
  end if;
  if target_bid_id is null then
    raise exception 'job is not on this account';
  end if;

  select b.id, b.project_name
    into start_id, found_name
  from public.bids b
  where b.id = target_bid_id
    and b.owner_id = uid
    and not b.is_demo;

  if start_id is null then
    raise exception 'job is not on this account';
  end if;

  walk_id := start_id;
  loop
    hops := hops + 1;
    if hops > 100 then
      raise exception 'job revision chain is too long';
    end if;
    select b.previous_bid_id
      into next_id
    from public.bids b
    where b.id = walk_id
      and b.owner_id = uid
      and not b.is_demo;
    exit when next_id is null;
    walk_id := next_id;
  end loop;
  root_id := walk_id;

  with recursive chain as (
    select b.id
    from public.bids b
    where b.id = root_id
      and b.owner_id = uid
      and not b.is_demo
    union
    select child.id
    from public.bids child
    inner join chain parent on child.previous_bid_id = parent.id
    where child.owner_id = uid
      and not child.is_demo
  )
  select coalesce(pg_catalog.array_agg(chain.id), array[]::uuid[])
    into ids
  from chain;

  if ids is null or pg_catalog.cardinality(ids) = 0 then
    raise exception 'job is not on this account';
  end if;

  perform 1
  from public.bids b
  where b.id = any (ids)
    and b.owner_id = uid
    and not b.is_demo
  order by b.id
  for update;

  update public.bids
     set previous_bid_id = null
   where id = any (ids)
     and owner_id = uid
     and not is_demo;

  delete from public.bids
   where id = any (ids)
     and owner_id = uid
     and not is_demo;

  get diagnostics removed = row_count;
  if removed = 0 then
    raise exception 'job is not on this account';
  end if;

  project_name := found_name;
  deleted_count := removed;
  return next;
end;
$fn$;

revoke all on function public.delete_owned_job(uuid) from public, anon, authenticated;
grant execute on function public.delete_owned_job(uuid) to authenticated;
