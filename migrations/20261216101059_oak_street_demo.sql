-- oak street demo

create extension if not exists "pg_trgm" with schema extensions cascade;

create table public.rate_cards (
  id          uuid primary key,
  owner_id    text references auth."user"(id) on delete cascade,
  is_demo     boolean not null default false,
  trade_name  text not null,
  card_name   text not null,
  created_at  timestamptz not null default now(),
  constraint rate_cards_owner_demo_ck check (
    (is_demo and owner_id is null) or (not is_demo and owner_id is not null)
  )
);

create table public.rate_card_items (
  id               uuid primary key,
  rate_card_id     uuid not null references public.rate_cards(id) on delete cascade,
  task_name        text not null,
  unit_label       text not null,
  unit_cost_cents  integer not null check (unit_cost_cents >= 0),
  unit_sell_cents  integer not null check (unit_sell_cents >= 0),
  search_vector    tsvector generated always as (to_tsvector('english', task_name)) stored
);

create table public.bids (
  id                 uuid primary key,
  owner_id           text references auth."user"(id) on delete cascade,
  rate_card_id       uuid not null references public.rate_cards(id),
  is_demo            boolean not null default false,
  project_name       text not null,
  client_name        text not null,
  revision           integer not null check (revision > 0),
  previous_bid_id    uuid references public.bids(id),
  status             text not null check (status in ('sent', 'incoming', 'priced')),
  share_slug         text unique,
  sell_total_cents   integer,
  cost_total_cents   integer,
  created_at         timestamptz not null default now(),
  constraint bids_owner_demo_ck check (
    (is_demo and owner_id is null) or (not is_demo and owner_id is not null)
  )
);

create table public.bid_lines (
  id                 uuid primary key,
  bid_id             uuid not null references public.bids(id) on delete cascade,
  line_key           text not null,
  description        text not null,
  quantity           numeric(12,2) not null check (quantity >= 0),
  unit_label         text not null,
  change_kind        text not null check (change_kind in ('added', 'quantity_changed', 'unchanged', 'original')),
  sort_order         integer not null,
  rate_card_item_id  uuid references public.rate_card_items(id),
  match_method       text check (match_method in ('carry', 'fts', 'trgm')),
  unit_cost_cents    integer,
  unit_sell_cents    integer,
  line_cost_cents    integer,
  line_sell_cents    integer,
  search_vector      tsvector generated always as (to_tsvector('english', description)) stored,
  unique (bid_id, line_key)
);

create table public.bid_snapshots (
  id          uuid primary key,
  bid_id      uuid not null unique references public.bids(id) on delete cascade,
  payload     jsonb not null,
  captured_at timestamptz not null default now()
);

create index rate_cards_owner_idx on public.rate_cards (owner_id);
create index rate_card_items_card_idx on public.rate_card_items (rate_card_id);
create index rate_card_items_search_idx on public.rate_card_items using gin (search_vector);
create index rate_card_items_task_trgm_idx on public.rate_card_items using gin (task_name extensions.gin_trgm_ops);
create index bids_owner_idx on public.bids (owner_id);
create index bids_rate_card_idx on public.bids (rate_card_id);
create index bids_previous_idx on public.bids (previous_bid_id);
create index bid_lines_bid_idx on public.bid_lines (bid_id);
create index bid_lines_search_idx on public.bid_lines using gin (search_vector);

alter table public.rate_cards enable row level security;
alter table public.rate_card_items enable row level security;
alter table public.bids enable row level security;
alter table public.bid_lines enable row level security;
alter table public.bid_snapshots enable row level security;

create policy rate_cards_owner on public.rate_cards
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy rate_items_owner on public.rate_card_items
  for all to authenticated
  using (rate_card_id in (
    select id from public.rate_cards where owner_id = (select auth.uid())
  ))
  with check (rate_card_id in (
    select id from public.rate_cards where owner_id = (select auth.uid())
  ));

create policy bids_owner on public.bids
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy bids_anon_shared on public.bids
  for select to anon
  using (share_slug is not null);

create policy lines_owner on public.bid_lines
  for all to authenticated
  using (bid_id in (
    select id from public.bids where owner_id = (select auth.uid())
  ))
  with check (bid_id in (
    select id from public.bids where owner_id = (select auth.uid())
  ));

create policy lines_anon_shared on public.bid_lines
  for select to anon
  using (bid_id in (
    select id from public.bids where share_slug is not null
  ));

grant select, insert, update, delete on public.rate_cards to authenticated;
grant select, insert, update, delete on public.rate_card_items to authenticated;
grant select, insert, update, delete on public.bids to authenticated;
grant select, insert, update, delete on public.bid_lines to authenticated;

grant select (
  id, project_name, client_name, revision, share_slug, status, sell_total_cents
) on public.bids to anon;

grant select (
  id, bid_id, description, quantity, unit_label, unit_sell_cents, line_sell_cents, sort_order
) on public.bid_lines to anon;

create view public.gc_bid_view with (security_invoker = true) as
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
  l.sort_order
from public.bids b
join public.bid_lines l on l.bid_id = b.id
where b.share_slug is not null;

grant select on public.gc_bid_view to anon, authenticated;

insert into public.rate_cards (id, owner_id, is_demo, trade_name, card_name)
values (
  '11111111-1111-4111-8111-111111111111',
  null,
  true,
  'Riley Cho',
  'House painting'
);

insert into public.rate_card_items (
  id, rate_card_id, task_name, unit_label, unit_cost_cents, unit_sell_cents
) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Interior wall paint', 'sqft', 85, 170),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '11111111-1111-4111-8111-111111111111', 'Trim and baseboards', 'lnft', 140, 310),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', '11111111-1111-4111-8111-111111111111', 'Ceiling paint', 'sqft', 95, 205),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', '11111111-1111-4111-8111-111111111111', 'Interior door, one side', 'each', 4500, 9500);

insert into public.bids (
  id, owner_id, rate_card_id, is_demo, project_name, client_name,
  revision, previous_bid_id, status, share_slug, sell_total_cents, cost_total_cents
) values
  (
    '22222222-2222-4222-8222-222222222222',
    null,
    '11111111-1111-4111-8111-111111111111',
    true,
    'Oak Street',
    'Mara Voss, Northline Builders',
    1,
    null,
    'sent',
    null,
    177700,
    84400
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    null,
    '11111111-1111-4111-8111-111111111111',
    true,
    'Oak Street',
    'Mara Voss, Northline Builders',
    2,
    '22222222-2222-4222-8222-222222222222',
    'incoming',
    'oak-street-rev-2',
    null,
    null
  );

insert into public.bid_lines (
  id, bid_id, line_key, description, quantity, unit_label, change_kind, sort_order,
  unit_cost_cents, unit_sell_cents, line_cost_cents, line_sell_cents
) values
  ('22222222-2222-4222-8222-222222222201', '22222222-2222-4222-8222-222222222222', 'walls-living', 'Living room walls', 420, 'sqft', 'original', 1, 85, 170, 35700, 71400),
  ('22222222-2222-4222-8222-222222222202', '22222222-2222-4222-8222-222222222222', 'trim', 'Trim and baseboards', 180, 'lnft', 'original', 2, 140, 310, 25200, 55800),
  ('22222222-2222-4222-8222-222222222203', '22222222-2222-4222-8222-222222222222', 'ceiling', 'Ceilings, living and bedrooms', 200, 'sqft', 'original', 3, 95, 205, 19000, 41000),
  ('22222222-2222-4222-8222-222222222204', '22222222-2222-4222-8222-222222222222', 'door', 'Front door, one side', 1, 'each', 'original', 4, 4500, 9500, 4500, 9500),
  ('33333333-3333-4333-8333-333333333301', '33333333-3333-4333-8333-333333333333', 'walls-living', 'Living room walls', 480, 'sqft', 'quantity_changed', 1, null, null, null, null),
  ('33333333-3333-4333-8333-333333333302', '33333333-3333-4333-8333-333333333333', 'trim', 'Trim and baseboards', 180, 'lnft', 'unchanged', 2, null, null, null, null),
  ('33333333-3333-4333-8333-333333333303', '33333333-3333-4333-8333-333333333333', 'ceiling', 'Ceilings, living and bedrooms', 200, 'sqft', 'unchanged', 3, null, null, null, null),
  ('33333333-3333-4333-8333-333333333304', '33333333-3333-4333-8333-333333333333', 'hall', 'Hall walls, same finish as living room', 160, 'sqft', 'added', 4, null, null, null, null),
  ('33333333-3333-4333-8333-333333333305', '33333333-3333-4333-8333-333333333333', 'bdrm-ceil', 'Bdrm ceil refresh', 90, 'sqft', 'added', 5, null, null, null, null);

insert into public.bid_snapshots (id, bid_id, payload)
values (
  '44444444-4444-4444-8444-444444444444',
  '33333333-3333-4333-8333-333333333333',
  '{
    "status": "incoming",
    "sell_total_cents": null,
    "cost_total_cents": null,
    "lines": [
      {"id": "33333333-3333-4333-8333-333333333301", "line_key": "walls-living", "description": "Living room walls", "quantity": 480, "unit_label": "sqft", "change_kind": "quantity_changed", "sort_order": 1},
      {"id": "33333333-3333-4333-8333-333333333302", "line_key": "trim", "description": "Trim and baseboards", "quantity": 180, "unit_label": "lnft", "change_kind": "unchanged", "sort_order": 2},
      {"id": "33333333-3333-4333-8333-333333333303", "line_key": "ceiling", "description": "Ceilings, living and bedrooms", "quantity": 200, "unit_label": "sqft", "change_kind": "unchanged", "sort_order": 3},
      {"id": "33333333-3333-4333-8333-333333333304", "line_key": "hall", "description": "Hall walls, same finish as living room", "quantity": 160, "unit_label": "sqft", "change_kind": "added", "sort_order": 4},
      {"id": "33333333-3333-4333-8333-333333333305", "line_key": "bdrm-ceil", "description": "Bdrm ceil refresh", "quantity": 90, "unit_label": "sqft", "change_kind": "added", "sort_order": 5}
    ]
  }'::jsonb
);
