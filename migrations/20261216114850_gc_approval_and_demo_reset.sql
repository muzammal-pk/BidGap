-- GC approval is a scoped function, not an anonymous update grant.
-- approve_shared_bid writes only approval_status, approver_name, and approved_at
-- on the row whose share_slug matches. anon still has no UPDATE on public.bids.
-- Reset also restores the Oak Street demo rate card to its four seed tasks.

alter table public.bids
  add column approval_status text not null default 'pending',
  add column approver_name text,
  add column approved_at timestamptz;

alter table public.bids
  add constraint bids_approval_status_ck check (approval_status in ('pending', 'approved'));

grant select (approval_status, approver_name, approved_at) on public.bids to anon;

create or replace view public.gc_bid_view with (security_invoker = true) as
select
  b.id            as bid_id,
  b.project_name,
  b.client_name,
  b.revision,
  b.share_slug,
  b.status,
  b.sell_total_cents,
  l.id            as line_id,
  l.description,
  l.quantity,
  l.unit_label,
  l.unit_sell_cents,
  l.line_sell_cents,
  l.sort_order,
  b.approval_status,
  b.approver_name,
  b.approved_at
from public.bids b
join public.bid_lines l on l.bid_id = b.id
where b.share_slug is not null;

create or replace function public.reset_demo_bid(target_bid_id uuid)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $fn$
declare
  demo boolean;
  snap jsonb;
  card uuid;
begin
  select is_demo, rate_card_id into demo, card
  from public.bids
  where id = target_bid_id;

  if demo is distinct from true then
    raise exception 'only the demo bid can be reset';
  end if;

  select payload into snap
  from public.bid_snapshots
  where bid_id = target_bid_id;

  if snap is null then
    raise exception 'demo snapshot is missing';
  end if;

  delete from public.bid_lines where bid_id = target_bid_id;

  insert into public.bid_lines (
    id, bid_id, line_key, description, quantity, unit_label, change_kind, sort_order
  )
  select
    (line->>'id')::uuid,
    target_bid_id,
    line->>'line_key',
    line->>'description',
    (line->>'quantity')::numeric,
    line->>'unit_label',
    line->>'change_kind',
    (line->>'sort_order')::integer
  from pg_catalog.jsonb_array_elements(snap->'lines') as line;

  delete from public.rate_card_items
  where rate_card_id = card
    and id not in (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'
    );

  insert into public.rate_card_items (
    id, rate_card_id, task_name, unit_label, unit_cost_cents, unit_sell_cents
  ) values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', card, 'Interior wall paint', 'sqft', 85, 170),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', card, 'Trim and baseboards', 'lnft', 140, 310),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', card, 'Ceiling paint', 'sqft', 95, 205),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', card, 'Interior door, one side', 'each', 4500, 9500)
  on conflict (id) do update
  set task_name = excluded.task_name,
      unit_label = excluded.unit_label,
      unit_cost_cents = excluded.unit_cost_cents,
      unit_sell_cents = excluded.unit_sell_cents;

  update public.bids
  set status = 'incoming',
      sell_total_cents = null,
      cost_total_cents = null,
      approval_status = 'pending',
      approver_name = null,
      approved_at = null
  where id = target_bid_id;
end;
$fn$;

create function public.approve_shared_bid(target_slug text, approver text)
returns table (bid_project text, bid_approver text)
language plpgsql
volatile
security invoker
set search_path = ''
as $fn$
declare
  clean_slug text := pg_catalog.btrim(target_slug);
  clean_name text := pg_catalog.btrim(approver);
  updated_project text;
  updated_name text;
begin
  if clean_slug is null
    or pg_catalog.char_length(clean_slug) < 1
    or pg_catalog.char_length(clean_slug) > 80
  then
    raise exception 'share code is required';
  end if;

  if clean_name is null
    or pg_catalog.char_length(clean_name) < 2
    or pg_catalog.char_length(clean_name) > 80
  then
    raise exception 'approver name is required';
  end if;

  update public.bids
  set approval_status = 'approved',
      approver_name = clean_name,
      approved_at = pg_catalog.now()
  where share_slug = clean_slug
  returning project_name, approver_name into updated_project, updated_name;

  if updated_project is null then
    raise exception 'no shared bid uses that link';
  end if;

  bid_project := updated_project;
  bid_approver := updated_name;
  return next;
end;
$fn$;

revoke all on function public.approve_shared_bid(text, text) from public;
revoke execute on function public.approve_shared_bid(text, text) from anon, authenticated;
grant execute on function public.approve_shared_bid(text, text) to service_role;
