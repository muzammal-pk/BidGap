-- A client can acknowledge a share link only after the painter has priced it.
-- Unpriced drafts stay pending. Reset still restores the demo snapshot.

create or replace function public.approve_shared_bid(target_slug text, approver text)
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
  bid_status text;
  bid_total integer;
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

  select b.status, b.sell_total_cents
    into bid_status, bid_total
  from public.bids b
  where b.share_slug = clean_slug;

  if bid_status is null then
    raise exception 'no shared bid uses that link';
  end if;

  if bid_status <> 'priced' or bid_total is null then
    raise exception 'quotation is not priced';
  end if;

  update public.bids
  set approval_status = 'approved',
      approver_name = clean_name,
      approved_at = pg_catalog.now()
  where share_slug = clean_slug
    and status = 'priced'
    and sell_total_cents is not null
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
