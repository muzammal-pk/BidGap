-- Price the gap.
--
-- Measured on the local stack before this cutoff was chosen.
-- plainto_tsquery AND matches neither added line, because a task name does not
-- contain every word of the scope sentence.
-- OR of every lexeme:
--   "Hall walls, same finish as living room" -> Interior wall paint only, ts_rank 0.012158542.
--   "Bdrm ceil refresh" -> Ceiling paint, ts_rank 0.020264236, because English stems
--   both "ceil" and "Ceiling" to ceil.
-- Full-text keeps a shared lexeme only when the phrase token is not a shorter
-- prefix of a word in the task name. "ceil" is a prefix of "Ceiling", so the
-- bedroom line has no full-text hit. "walls" is not a shorter prefix of "wall",
-- so the hall line stays a full-text hit on Interior wall paint (aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1).
-- word_similarity for "Bdrm ceil refresh":
--   Ceiling paint 0.22222222, Trim and baseboards 0.055555556, others 0.
-- word_similarity for the hall line:
--   Interior wall paint 0.13513513, Ceiling paint 0.054054055.
-- Cutoff 0.14 is above 0.055555556 and below 0.22222222.
-- A rolled-back trial returned hall=fts on Interior wall paint and bedroom=trgm
-- on Ceiling paint with score 0.22222222.

create function public.match_scope_line(card_id uuid, phrase text)
returns table (rate_card_item_id uuid, method text, score real)
language plpgsql
stable
security invoker
set search_path = ''
as $fn$
declare
  winner uuid;
  winner_rank real;
begin
  select i.id,
         pg_catalog.ts_rank(i.search_vector, pg_catalog.to_tsquery('simple', kept.src))::real
    into winner, winner_rank
  from public.rate_card_items i
  cross join lateral (
    select pg_catalog.string_agg(distinct t.lexeme, ' | ') as src
    from pg_catalog.ts_debug('english', phrase) as d
    cross join lateral pg_catalog.unnest(d.lexemes) as t(lexeme)
    where d.lexemes is not null
      and pg_catalog.cardinality(d.lexemes) > 0
      and i.search_vector @@ t.lexeme::pg_catalog.tsquery
      and not exists (
        select 1
        from pg_catalog.regexp_split_to_table(i.task_name, '\s+') as word
        where pg_catalog.char_length(d.token) < pg_catalog.char_length(word)
          and word ilike d.token || '%'
      )
  ) as kept
  where i.rate_card_id = match_scope_line.card_id
    and kept.src is not null
  order by pg_catalog.ts_rank(i.search_vector, pg_catalog.to_tsquery('simple', kept.src)) desc, i.id
  limit 1;

  if winner is not null then
    rate_card_item_id := winner;
    method := 'fts';
    score := winner_rank;
    return next;
    return;
  end if;

  select i.id, extensions.word_similarity(phrase, i.task_name)::real
    into winner, winner_rank
  from public.rate_card_items i
  where i.rate_card_id = match_scope_line.card_id
    and extensions.word_similarity(phrase, i.task_name) >= 0.14
  order by extensions.word_similarity(phrase, i.task_name) desc, i.id
  limit 1;

  if winner is not null then
    rate_card_item_id := winner;
    method := 'trgm';
    score := winner_rank;
    return next;
  end if;
end;
$fn$;

create function public.price_gap(target_bid_id uuid)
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

create function public.reset_demo_bid(target_bid_id uuid)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $fn$
declare
  demo boolean;
  snap jsonb;
begin
  select is_demo into demo from public.bids where id = target_bid_id;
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

  update public.bids
  set status = 'incoming',
      sell_total_cents = null,
      cost_total_cents = null
  where id = target_bid_id;
end;
$fn$;

revoke all on function public.match_scope_line(uuid, text) from public;
revoke all on function public.price_gap(uuid) from public;
revoke all on function public.reset_demo_bid(uuid) from public;
revoke execute on function public.match_scope_line(uuid, text) from anon, authenticated;
revoke execute on function public.price_gap(uuid) from anon, authenticated;
revoke execute on function public.reset_demo_bid(uuid) from anon, authenticated;
grant execute on function public.match_scope_line(uuid, text) to service_role;
grant execute on function public.price_gap(uuid) to service_role;
grant execute on function public.reset_demo_bid(uuid) to service_role;
