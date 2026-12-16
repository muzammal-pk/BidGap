# BidGap — architecture

Amplify Gen 3 Basic ($0/month). One Next.js app, one managed Postgres, Auth, the Data API, and row-level security. No S3, no Bedrock, no WebSockets, no third-party API.

Amplify Gen 3 has no storage product and no realtime subscriptions. Rate cards and scopes are rows. The GC page does not poll.

## Runtime

```mermaid
flowchart LR
  Judge["Judge browser<br/>no session"] --> Home["GET /"]
  Judge --> Quote["GET /quote/oak-street-rev-2"]
  Home --> Admin["Server admin client<br/>service_role"]
  Quote --> Anon["Server and browser<br/>publishable key only"]
  Home --> Action["Server actions<br/>price, reset, clone"]
  Action --> Admin
  Admin --> DB["Postgres<br/>RLS bypassed"]
  Anon --> DB
  DB --> View["gc_bid_view<br/>security_invoker"]
  Painter["Signed-in painter"] --> Own["GET /b/bidId<br/>user JWT"]
  Own --> DB
```

| Path | Who calls the database | What they can read |
|---|---|---|
| `/` | Server `createClient(url, { awsCredentialsProvider })` | Demo bids, including cost, filtered in code to `is_demo = true` and the Oak Street ids |
| Server actions | Same admin client, after an `is_demo` or owner check | Writes |
| `/quote/[slug]` | Publishable key, no `Authorization` header | `gc_bid_view` columns only |
| `/b/[bidId]` | That user’s JWT | Owner rows, cost columns included |

`service_role` bypasses RLS. Every admin call therefore checks the bid in application code before it writes: demo actions require `is_demo`; clone and owner actions require `owner_id` equal to the session user. The browser never supplies `owner_id`.

Local admin client needs no real AWS keys (`awsCredentialsProvider` is enough on the local stack). Deployed server code signs with the environment role. Default `scoped` mode includes `amplifygen3:Connect`. Do not switch the environment to `full` role permissions.

Browser `createClient` receives `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` inlined at build. It is used on the quote proof panel and on the sign-in button. It is not used to load the painter totals.

## Schema

Child tables `rate_card_items` and `bid_lines` sit under the three named tables. Line-level badges, full-text search, and column grants need a row per scope line. Money is integer cents.

Fixed demo ids:

| Row | Id |
|---|---|
| Rate card | `11111111-1111-4111-8111-111111111111` |
| Revision 1 bid | `22222222-2222-4222-8222-222222222222` |
| Revision 2 bid | `33333333-3333-4333-8333-333333333333` |
| Snapshot | `44444444-4444-4444-8444-444444444444` |

### Tables

```sql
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
```

Indexes: `owner_id` on `rate_cards` and `bids`; `rate_card_id` on items and bids; `bid_id` on lines; GIN on both `search_vector` columns; GIN trigram on `rate_card_items.task_name`. Foreign keys that policies and joins use are indexed.

`bid_snapshots.payload` stores revision 2’s lines and totals as inserted, before any price action. Reset writes that payload back. It is reference data for the demo, so it lives in the migration. `deploy` does not run `seed.sql`.

RLS is enabled on all five tables in the same migration that creates them.

### Public view

New views on this backend are `security_invoker`. The caller’s grants and policies apply. The view lists the GC columns and omits every cost column, `owner_id`, `rate_card_id`, and `match_method`.

```sql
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
```

### Grants

`anon` column lists are the public surface. Cost columns are not on the list. A signed-out `select` of `unit_cost_cents`, `line_cost_cents`, `cost_total_cents`, or any `rate_card_items` column is `42501`.

```sql
grant select (
  id, project_name, client_name, revision, share_slug, status, sell_total_cents
) on public.bids to anon;

grant select (
  id, bid_id, description, quantity, unit_label, unit_sell_cents, line_sell_cents, sort_order
) on public.bid_lines to anon;

grant select on public.gc_bid_view to anon, authenticated;
```

`authenticated` receives select, insert, update, and delete on `rate_cards`, `rate_card_items`, `bids`, and `bid_lines` (owner policies below). No grant for anyone except the table owner on `bid_snapshots`. If the first local `service_role` read of `bid_snapshots` returns `42501`, the cause is a missing grant for that role, and the fix is a grant in a new migration. RLS stays on.

`price_gap` and `match_scope_line` are revoked from `public`, `anon`, and `authenticated`. The server calls them with the admin client.

### Policies

`(select auth.uid())` is wrapped so it runs once per statement.

```sql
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
```

`anon` has no insert, update, or delete policy. Shared-bid visibility for `anon` is `share_slug is not null`, and the column grant still drops cost. Authenticated users do not get a shared-bid policy on the base tables, so a signed-in painter cannot read another painter’s cost by owning a JWT. The quote page stays on the publishable key so it does not pick up the painter’s session.

There is no policy on `bid_snapshots`. `anon` and `authenticated` reads are empty or `42501`. The admin client reads the snapshot for reset.

## Oak Street seed

Painter: Riley Cho. Client: Mara Voss, Northline Builders. Project: Oak Street. Share slug: `oak-street-rev-2` on revision 2 only.

Rate card items (cents per unit):

| Task | Unit | Cost | Sell |
|---|---|---:|---:|
| Interior wall paint | sqft | 85 | 170 |
| Trim and baseboards | lnft | 140 | 310 |
| Ceiling paint | sqft | 95 | 205 |
| Interior door, one side | each | 4500 | 9500 |

Revision 1, status `sent`, sell total `177700` ($1,777.00), cost total `84400` ($844.00):

| Key | Description | Qty | Kind | Line sell |
|---|---|---:|---|---:|
| walls-living | Living room walls | 420 sqft | original | 71400 |
| trim | Trim and baseboards | 180 lnft | original | 55800 |
| ceiling | Ceilings, living and bedrooms | 200 sqft | original | 41000 |
| door | Front door, one side | 1 each | original | 9500 |

Revision 2, status `incoming`, sell and cost totals null, until **Price the gap**:

| Key | Description | Qty | Badge |
|---|---|---:|---|
| walls-living | Living room walls | 480 sqft | QUANTITY CHANGED (was 420) |
| trim | Trim and baseboards | 180 lnft | UNCHANGED |
| ceiling | Ceilings, living and bedrooms | 200 sqft | UNCHANGED |
| hall | Hall walls, same finish as living room | 160 sqft | ADDED |
| bdrm-ceil | Bdrm ceil refresh | 90 sqft | ADDED |

The door’s `line_key` is absent on revision 2. The painter screen marks that revision 1 line `REMOVED`.

After a successful price, revision 2 is status `priced`:

| | Cents | Dollars |
|---|---:|---:|
| Client total | 224050 | $2,240.50 |
| Change vs revision 1 | +46350 | +$463.50 |
| Riley’s cost | 107150 | $1,071.50 |
| Cost change | +22750 | +$227.50 |

Hall (160 sqft) carries Interior wall paint. Bedroom ceiling (90 sqft) carries Ceiling paint. Living room uses the revision 1 unit prices on the new quantity. Unchanged lines copy revision 1 amounts. The door’s sell and cost leave the job.

Those match labels are a gate, not a guess. Slice 2 measures `ts_rank` and `word_similarity` and only then sets the trigram cutoff between the winner and the runner-up. If “Bdrm ceil refresh” full-text-matches a card row, or the hall line prefers the wrong task, the seed wording changes in the migration file before it is applied.

## Pricing function

`match_scope_line(card_id uuid, phrase text)` returns one row: `rate_card_item_id`, `method` (`fts` or `trgm`), `score`.

1. Best `ts_rank` where `search_vector @@ plainto_tsquery('english', phrase)`.
2. When that set is empty, best `word_similarity(phrase, task_name)` above the measured cutoff.
3. When both are empty, return no row. The line stays unpriced and the action reports that phrase on the screen.

`price_gap(bid_id uuid)`:

1. Load that bid and its `previous_bid_id`. Refuse to change a bid that is not revision 2 of a pair.
2. For `quantity_changed` and `unchanged`, copy unit cost and unit sell from the previous line with the same `line_key`, set `match_method` to `carry`, multiply by the new quantity.
3. For `added`, call `match_scope_line` and multiply the card’s unit cost and unit sell by quantity. Store `match_method`.
4. Replace `sell_total_cents` and `cost_total_cents` with the sums. Set status to `priced`.
5. Do not insert a removed line and do not delete revision 1.

The function is `security invoker` with `search_path` fixed. It does not use `SECURITY DEFINER`. The admin client is what lets it see cost columns.

## Reset and clone

**Reset demo** reads `bid_snapshots` for `33333333-3333-4333-8333-333333333333`, deletes that bid’s lines by id, inserts the payload lines, and sets both totals to null and status to `incoming`. It returns an error if `is_demo` is false. It does not truncate any table.

**Save as my rate card** reads the session on the server. It inserts a new card, items, two bids, and lines with `owner_id` set to that session and `is_demo` false. The new revision 2 gets a new `share_slug` from `gen_random_uuid()`. The snapshot is not copied. The demo rows stay as they are.

## Screens

Tokens and type are the BidGap design system in `PLAN.md`. Light flat UI, top toolbar, two columns, stacked under 768px.

**`/` painter workspace.** H1 is “Oak Street — Scope revision 2”. One sentence names Riley Cho and Northline Builders. Left column revision 1, right column revision 2. Toolbar: **Price the gap** (accent), **Open GC link** (primary, new tab), **Reset demo**, **Save as my rate card**. Disabled buttons say why. The dollar strip is reserved in layout before the first price so the totals do not shift the columns (CLS).

**`/quote/oak-street-rev-2`.** H1 is the project and “Client quote”. Lines show description, quantity, unit, and sell amount. Total is `sell_total_cents`. Before pricing, amounts are an em dash and a sentence says the painter has not priced this revision. The proof panel is an H2, “What the database returned”, with the view’s JSON and the `unit_cost_cents` error code.

**`/sign-in` and `/b/[bidId]`.** Off the golden path. Sign-in is email and password with visible labels. The owner page uses the same split as `/`.

## Running cost

| Piece | Monthly on Basic |
|---|---|
| Amplify Gen 3 hosting | $0 |
| Managed Postgres | $0 |
| Auth, shared no-reply sender | $0 |
| Data API | $0 |
| Bedrock, S3, SES, other APIs | unused |
| **Total** | **$0** |

The free plan pauses a backend after 7 days with no use, and pauses it if the monthly BCU-hour allowance or the storage limit is used up. This dataset is a few dozen rows. `backend resume` restores a paused backend that is still inside those limits. The article states both the $0 total and the pause rules.

## Headers

Next.js `headers()` sets CSP, HSTS, and `X-Frame-Options`. `connect-src` includes the backend origin so the proof panel and sign-in can reach the Data API and Auth. `amplify.jsonc` does not set headers.
