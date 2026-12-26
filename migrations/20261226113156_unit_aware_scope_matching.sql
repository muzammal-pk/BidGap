-- Unit-aware scope matching.
--
-- The previous matcher ranked full-text hits with default ts_rank, then item id.
-- Default ts_rank scores "Interior door, one side" and "Interior wall paint" the
-- same for that door phrase (0.06079271), because extra overlapping lexemes do
-- not raise the default rank. The door token is also dropped: task words are
-- split on whitespace, so "door," is treated as a longer prefix of "door".
-- The tied rank then falls through to item id, and Interior wall paint wins.
-- Full-text returns that hit, so trigram never runs even though
-- word_similarity("Interior door, one side", "Interior door, one side") is 1.
-- Unit was ignored, so an "each" door line could take a sqft wall rate.
--
-- This replacement prefers an exact task name, then the line unit, then the
-- number of kept lexemes and word_similarity. Oak Street added lines still
-- match Interior wall paint and Ceiling paint.

drop function if exists public.match_scope_line(uuid, text);

create function public.match_scope_line(card_id uuid, phrase text, unit text default null)
returns table (rate_card_item_id uuid, method text, score real)
language plpgsql
stable
security invoker
set search_path = ''
as $fn$
declare
  winner uuid;
  winner_rank real;
  phrase_norm text;
  unit_filter text;
begin
  phrase_norm := pg_catalog.lower(pg_catalog.btrim(pg_catalog.regexp_replace(phrase, '[^a-zA-Z0-9]+', ' ', 'g')));
  unit_filter := nullif(pg_catalog.btrim(unit), '');

  select i.id, 1::real
    into winner, winner_rank
  from public.rate_card_items i
  where i.rate_card_id = match_scope_line.card_id
    and (unit_filter is null or i.unit_label = unit_filter)
    and pg_catalog.lower(pg_catalog.btrim(pg_catalog.regexp_replace(i.task_name, '[^a-zA-Z0-9]+', ' ', 'g'))) = phrase_norm
  order by i.id
  limit 1;

  if winner is not null then
    rate_card_item_id := winner;
    method := 'fts';
    score := winner_rank;
    return next;
    return;
  end if;

  select i.id,
         pg_catalog.ts_rank(i.search_vector, pg_catalog.to_tsquery('simple', kept.src))::real
    into winner, winner_rank
  from public.rate_card_items i
  cross join lateral (
    select pg_catalog.string_agg(distinct t.lexeme, ' | ') as src,
           pg_catalog.count(distinct t.lexeme) as lexeme_count
    from pg_catalog.ts_debug('english', phrase) as d
    cross join lateral pg_catalog.unnest(d.lexemes) as t(lexeme)
    where d.lexemes is not null
      and pg_catalog.cardinality(d.lexemes) > 0
      and i.search_vector @@ t.lexeme::pg_catalog.tsquery
      and not exists (
        select 1
        from pg_catalog.regexp_split_to_table(
          pg_catalog.lower(pg_catalog.regexp_replace(i.task_name, '[^a-zA-Z0-9]+', ' ', 'g')),
          '\s+'
        ) as word
        where word <> ''
          and pg_catalog.char_length(d.token) < pg_catalog.char_length(word)
          and word ilike d.token || '%'
      )
  ) as kept
  where i.rate_card_id = match_scope_line.card_id
    and (unit_filter is null or i.unit_label = unit_filter)
    and kept.src is not null
  order by kept.lexeme_count desc,
           extensions.word_similarity(phrase, i.task_name) desc,
           pg_catalog.ts_rank(i.search_vector, pg_catalog.to_tsquery('simple', kept.src)) desc,
           i.id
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
    and (unit_filter is null or i.unit_label = unit_filter)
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
    select id, description, unit_label
    from public.bid_lines
    where bid_id = target_bid_id
      and change_kind = 'added'
      and (unit_cost_cents is null or unit_sell_cents is null)
    order by sort_order, id
  loop
    select * into matched from public.match_scope_line(card_id, line.description, line.unit_label);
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
    select dst.description, dst.unit_cost_cents as dest_cost, dst.unit_sell_cents as dest_sell,
           src.unit_cost_cents, src.unit_sell_cents
    from public.bid_lines dst
    join public.bid_lines src
      on src.bid_id = prev_id
     and src.line_key = dst.line_key
    where dst.bid_id = target_bid_id
      and dst.change_kind in ('quantity_changed', 'unchanged')
    order by dst.sort_order, dst.id
  loop
    if (line.dest_cost is null or line.dest_sell is null)
       and (line.unit_cost_cents is null or line.unit_sell_cents is null) then
      sell_total_cents := null;
      cost_total_cents := null;
      added_count := 0;
      unmatched := line.description;
      return next;
      return;
    end if;
  end loop;

  for line in
    select id, line_key, change_kind, description, unit_label, unit_cost_cents, unit_sell_cents
    from public.bid_lines
    where bid_id = target_bid_id
    order by sort_order, id
  loop
    if line.change_kind in ('quantity_changed', 'unchanged')
       and (line.unit_cost_cents is null or line.unit_sell_cents is null) then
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
    elsif line.change_kind = 'added'
      and (line.unit_cost_cents is null or line.unit_sell_cents is null) then
      select * into matched from public.match_scope_line(card_id, line.description, line.unit_label);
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

revoke all on function public.match_scope_line(uuid, text, text) from public;
revoke execute on function public.match_scope_line(uuid, text, text) from anon, authenticated;
grant execute on function public.match_scope_line(uuid, text, text) to service_role;

revoke all on function public.price_gap(uuid) from public;
revoke execute on function public.price_gap(uuid) from anon, authenticated;
grant execute on function public.price_gap(uuid) to service_role;
