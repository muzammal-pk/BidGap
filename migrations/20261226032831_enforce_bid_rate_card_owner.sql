-- A non-demo bid may reference only a rate card owned by the same account.
-- Demo bids keep the shared demo card. Existing rows are checked first; this
-- migration does not rewrite bids or rate cards.

do $check$
begin
  if exists (
    select 1
    from public.bids b
    left join public.rate_cards c on c.id = b.rate_card_id
    where c.id is null
       or (b.is_demo and (not c.is_demo or c.owner_id is not null or b.owner_id is not null))
       or ((not b.is_demo) and (c.is_demo or c.owner_id is distinct from b.owner_id))
  ) then
    raise exception 'bids reference a rate card that is not owned by the same account';
  end if;
end;
$check$;

create function public.enforce_bid_rate_card_owner()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  card_owner text;
  card_demo boolean;
begin
  select c.owner_id, c.is_demo
    into card_owner, card_demo
  from public.rate_cards c
  where c.id = new.rate_card_id;

  if card_demo is null then
    raise exception 'rate card is missing';
  end if;

  if new.is_demo then
    if not card_demo or card_owner is not null or new.owner_id is not null then
      raise exception 'demo bids must use the demo rate card';
    end if;
  elsif card_demo or card_owner is distinct from new.owner_id then
    raise exception 'bid rate card must belong to the same owner';
  end if;

  return new;
end;
$fn$;

create function public.enforce_rate_card_bid_owner()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  if exists (
    select 1
    from public.bids b
    where b.rate_card_id = new.id
      and (
        (b.is_demo and (not new.is_demo or new.owner_id is not null or b.owner_id is not null))
        or ((not b.is_demo) and (new.is_demo or new.owner_id is distinct from b.owner_id))
      )
  ) then
    raise exception 'rate card owner must stay aligned with its bids';
  end if;
  return new;
end;
$fn$;

create trigger bids_rate_card_owner
before insert or update of rate_card_id, owner_id, is_demo
on public.bids
for each row
execute function public.enforce_bid_rate_card_owner();

create trigger rate_cards_bid_owner
before update of owner_id, is_demo
on public.rate_cards
for each row
execute function public.enforce_rate_card_bid_owner();

revoke all on function public.enforce_bid_rate_card_owner() from public, anon, authenticated;
revoke all on function public.enforce_rate_card_bid_owner() from public, anon, authenticated;
