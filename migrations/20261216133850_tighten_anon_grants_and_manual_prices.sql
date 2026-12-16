-- tighten anon grants and manual prices
-- Column grants stay the public quote surface. Cost columns stay revoked from anon.
-- price_gap still carries historical unit prices. A sent line with no price stops the run
-- before any quote is rewritten.

alter table public.bid_lines drop constraint bid_lines_match_method_check;
alter table public.bid_lines add constraint bid_lines_match_method_check
  check (match_method is null or match_method in ('carry', 'fts', 'trgm', 'manual'));

revoke all on table public.bids from anon;
revoke all on table public.bid_lines from anon;
revoke all on table public.rate_cards from anon;
revoke all on table public.rate_card_items from anon;
revoke all on table public.bid_snapshots from anon;

grant select (
  id, project_name, client_name, revision, share_slug, status, sell_total_cents,
  approval_status, approver_name, approved_at
) on public.bids to anon;

grant select (
  id, bid_id, description, quantity, unit_label, unit_sell_cents, line_sell_cents, sort_order
) on public.bid_lines to anon;

create or replace function public.price_gap(target_bid_id uuid)
returns table (
  sell_total_cents integer,
  cost_total_cents integer,
  added_count integer,
  unmatched text
)
language plpgsql
volatile
security invoker
set search_path = ''
as $fn$
declare
  prev_id uuid;
  card_id uuid;
  rev integer;
  line record;
  matched record;
  added_n integer := 0;
  sell integer;
  cost integer;
begin
  select b.previous_bid_id, b.rate_card_id, b.revision
    into prev_id, card_id, rev
  from public.bids b
  where b.id = target_bid_id;

  if rev is null or prev_id is null or rev < 2 then
    raise exception 'bid is not a revision of a sent bid';
  end if;

  for line in
    select id, description
    from public.bid_lines
    where bid_id = target_bid_id
      and change_kind = 'added'
    order by sort_order, id
  loop
    select * into matched from public.match_scope_line(card_id, line.description);
    if not found then
      sell_total_cents := null;
      cost_total_cents := null;
      added_count := 0;
      unmatched := line.description;
      return next;
      return;
    end if;
  end loop;

  for line in
    select dst.description, src.unit_cost_cents, src.unit_sell_cents
    from public.bid_lines dst
    join public.bid_lines src
      on src.bid_id = prev_id
     and src.line_key = dst.line_key
    where dst.bid_id = target_bid_id
      and dst.change_kind in ('quantity_changed', 'unchanged')
    order by dst.sort_order, dst.id
  loop
    if line.unit_cost_cents is null or line.unit_sell_cents is null then
      sell_total_cents := null;
      cost_total_cents := null;
      added_count := 0;
      unmatched := line.description;
      return next;
      return;
    end if;
  end loop;

  for line in
    select id, line_key, change_kind, description
    from public.bid_lines
    where bid_id = target_bid_id
    order by sort_order, id
  loop
    if line.change_kind in ('quantity_changed', 'unchanged') then
      update public.bid_lines as dst
      set unit_cost_cents = src.unit_cost_cents,
          unit_sell_cents = src.unit_sell_cents,
          line_cost_cents = pg_catalog.round(dst.quantity * src.unit_cost_cents)::integer,
          line_sell_cents = pg_catalog.round(dst.quantity * src.unit_sell_cents)::integer,
          match_method = 'carry',
          rate_card_item_id = src.rate_card_item_id
      from public.bid_lines as src
      where dst.id = line.id
        and src.bid_id = prev_id
        and src.line_key = line.line_key;
      if not found then
        raise exception 'sent bid has no line for %', line.line_key;
      end if;
    elsif line.change_kind = 'added' then
      select * into matched from public.match_scope_line(card_id, line.description);
      update public.bid_lines as dst
      set unit_cost_cents = item.unit_cost_cents,
          unit_sell_cents = item.unit_sell_cents,
          line_cost_cents = pg_catalog.round(dst.quantity * item.unit_cost_cents)::integer,
          line_sell_cents = pg_catalog.round(dst.quantity * item.unit_sell_cents)::integer,
          match_method = matched.method,
          rate_card_item_id = item.id
      from public.rate_card_items as item
      where dst.id = line.id
        and item.id = matched.rate_card_item_id;
      added_n := added_n + 1;
    end if;
  end loop;

  select coalesce(pg_catalog.sum(line_sell_cents), 0)::integer,
         coalesce(pg_catalog.sum(line_cost_cents), 0)::integer
    into sell, cost
  from public.bid_lines
  where bid_id = target_bid_id;

  update public.bids
  set sell_total_cents = sell,
      cost_total_cents = cost,
      status = 'priced'
  where id = target_bid_id;

  sell_total_cents := sell;
  cost_total_cents := cost;
  added_count := added_n;
  unmatched := null;
  return next;
end;
$fn$;

revoke all on function public.price_gap(uuid) from public;
revoke execute on function public.price_gap(uuid) from anon, authenticated;
grant execute on function public.price_gap(uuid) to service_role;
