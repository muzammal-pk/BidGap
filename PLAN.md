# BidGap — implementation plan

Category: `#commercial-potential`  
Competition: [Amplify Your Ideas](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas-competition)  
Deadline: January 15, 2027, 11:59 PM PST  
Status: waiting for approval before any application code.

This plan is the judge-aligned scope for one product: a one-person painter prices only the gap between a sent bid and the general contractor’s next scope. Schema, policies, and the public quote view live in `ARCHITECTURE.md`.

## The user and the 60-second path

Riley Cho paints houses alone. Northline Builders already has Riley’s bid for Oak Street. This morning they sent scope revision 2. The living room grew, the front door came off, a hall appeared, and a text-message line (“Bdrm ceil refresh”) is not on the sent bid. Repricing the whole house from scratch is how that $463.50 client change gets missed or eaten.

Judges land on `/` already inside that job. No account.

1. The screen is a split. Left: revision 1, the bid Riley sent. Right: revision 2, the scope that just arrived.
2. Each line wears a text badge plus an icon: `ADDED`, `QUANTITY CHANGED`, `UNCHANGED`. A line that exists only on the left wears `REMOVED`.
3. **Price the gap** runs in Postgres. Carried lines keep Riley’s unit prices. The hall line matches the rate card by full-text search. “Bdrm ceil refresh” misses full-text and matches “Ceiling paint” by trigram. The toolbar states the client delta and the cost delta.
4. **Open GC link** opens `/quote/oak-street-rev-2` in a new tab. That page reads `gc_bid_view` with the publishable key and shows a signed-out query for `unit_cost_cents` refused with `42501`.
5. **Reset demo** puts revision 2 back to the unpriced snapshot.

**Save as my rate card** is off this path. It is the only sign-in flow.

## How the four scores are earned

Each criterion is 25%.

| Criterion | What judges can point at |
|---|---|
| Technical innovation | The gap is priced in SQL: full-text first, trigram only when full-text returns no row. The painter screen and the GC screen are two different database roles. Amplify forces views to `security_invoker`, so a view cannot hide columns by itself. Cost columns are absent from `anon`’s grants. A policy would hand out every granted column, so the grant list is the hide. |
| Craft and execution | One public URL, seeded job, reset, visible errors, keyboard and 44px targets, README another person can run. Each slice ends with a build check and a Data API check. Failures follow the debugging rule below before any change. |
| Usefulness and impact | One named painter, one named job, one dollar figure: revision 2 moves the client price by **+$463.50** and Riley’s cost by **+$227.50**. The GC never sees the cost. |
| Creativity and storytelling | The video opens on the problem, shows the three clicks, and says the competition name out loud. The article’s “aha” is written from the build, not drafted as fiction before the schema exists. |

## Competition checklist

Official submission requirements, plus the extras this project committed to:

| Requirement | Where it is satisfied |
|---|---|
| Amplify skill used to build the app | Implementation follows the Gen 3 skill (migrations, RLS, Data API, no Gen 2 CLI). Slice 4 adds a README note and a placeholder for the Builder Center toolkit screenshot the entrant captures. |
| Deployed on Amplify, free tier | Gen 3 Basic only. No Bedrock, S3, SES, or paid API. Production deploy waits for an explicit yes. |
| Public URL during judging | Preview first, production only after approval. README has a live-URL placeholder. If the free backend pauses after 7 idle days, `backend resume` brings it back before judging. |
| GitHub repo and README | Slice 4. |
| Demo video under 3 minutes | Script target **under 2:45**. Description includes `#AWSAmplifyCompetition`. Spoken line includes “AWS Amplify your Ideas Competition”. |
| Article, 500+ words | `ARTICLE_DRAFT.md` target **600–900 words**, seven sections below. |
| One category tag | `#commercial-potential` only. |
| Original work | New app. No imported product. |
| OSI MIT `LICENSE` at repo root | Slice 4. Copyright name taken from the Builder Center profile at that time. |
| Pass/fail ship gate | `/` renders the seeded job with zero login. |

### Article sections

The official line is one 500-word article covering the build, why it matters, the problem, an “aha,” a tip or community resource, what you learned and would do differently, and the running cost. The draft splits that into seven headings and clears the 600-word bar:

1. Overview of the build  
2. The problem  
3. Why it matters for a one-person trade  
4. The “aha” moment (written after the build; the expected lesson is column grants versus a `security_invoker` view)  
5. The tip that helped (the Amplify Gen 3 rule that a policy exposes every granted column, and that new views are forced to `security_invoker`)  
6. What we learned and would do differently  
7. What it costs to run, with the $0 Basic breakdown in `ARCHITECTURE.md`

## Stack

No app is in the repo yet, so nothing was detected from a lockfile. The stack is chosen because this product needs a server and because both skills already document it:

- Next.js App Router and TypeScript, Tailwind CSS
- AWS Amplify Gen 3 (`amplify.jsonc`, `aws amplifygen3`), fullstack backend
- Managed Postgres, Auth (email and password), Data API, SQL migrations

Scaffold order matters: create the Next.js app first, then `aws amplifygen3 local init --type fullstack`. `create-next-app` refuses a folder `local init` has already written. Do not pass `--force` to `local init`.

The local backend needs Docker or Finch. Slice 1 checks that the runtime is up. If it is missing, stop and ask. Do not install Docker, and do not deploy to the cloud, unless you say so.

`.env.example` lists `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` with empty values. Real values stay in `.env.local`, which is gitignored. The publishable key is the only credential that reaches the browser. `service_role` is a server client using `awsCredentialsProvider`, never a `NEXT_PUBLIC_` variable.

## What is cut

Invoicing, PDF export, emailing the GC, multiple trades, photo markup, chat, Bedrock, S3, WebSockets, an admin panel, and a settings page. Auth is one button.

## Design system

Generated for a contractor estimating tool (variance 4, motion 3, density 7). Product fit was checked against the golden path.

| Decision | Value |
|---|---|
| Style | Flat. Light mode. Crisp 1px borders. No shadow-heavy theme. |
| Type | Plus Jakarta Sans, `font-display: swap`. Body 16px, line-height 1.5. Money uses tabular figures. |
| Primary | `#2563EB` on white text (`--color-primary`, `--color-on-primary`) |
| Accent CTA | `#EA580C` with black text (`--color-accent`, `--color-on-accent`) |
| Surface | Background `#F8FAFC`, card `#FFFFFF`, foreground `#1E293B`, muted foreground `#475569`, border `#E2E8F0` |
| Icons | Lucide SVG. Decorative icons beside a text label are `aria-hidden`. No emoji icons. |

**Layout override.** The search recommended a sidebar shell. A sidebar would steal the width of the split, so the workspace is a top toolbar plus two columns. The shell’s scan speed, toolbar actions, and semantic badges stay. At `1024px` and up the two revisions sit side by side. At `768px` and below, revision 1 stacks above revision 2. No horizontal page scroll. Sticky toolbar must not cover a focused control (`scroll-margin` on the toolbar height).

**Motion override.** The search attached a scroll-reveal preset. The judging screen does not use it: the diff has to be visible on first paint. Motion is a 150–200ms color or opacity change on buttons and badges, turned off under `prefers-reduced-motion`.

Badges stay on one line (`nowrap`) and use an icon plus the full words `ADDED`, `QUANTITY CHANGED`, `UNCHANGED`, and `REMOVED`. Color is a second cue. After **Price the gap**, one `role="status"` region announces a full sentence (“Priced 2 new lines. Client total $2,240.50.”) and focus stays on the button.

Targets are at least 44×44px with 8px gaps. Every action is a labeled button, including reset. Errors render next to the button that failed. Loading disables that button and changes its name (“Pricing the gap…”). Sign-in fields have visible labels, allow paste, and work with a password manager. Skip link points at the split.

CSS variables hold the tokens. Components do not repeat raw hex.

## Vertical slices

Each slice is UI plus data together. The next slice does not start until the current slice’s checks pass. After each slice: `npm run build` exits 0, and the Data API check for that slice passes.

### Slice 1 — Seeded workspace, read only

- Next.js app, Tailwind, tokens, `amplify.jsonc` via `local init --type fullstack`.
- Migration: extensions check, tables, indexes, view, grants, policies, Oak Street rows, snapshot. Details in `ARCHITECTURE.md`.
- `/` server-renders both revisions and the four badge kinds. Buttons for price, reset, and GC link can be visible and disabled, with the disabled reason in text.
- Confirm `pg_trgm` is in `pg_available_extensions` on the local image before the migration creates it. If the local image lacks it, stop and ask before any cloud deploy.

Checks:

- Signed-out `GET /rest/gc_bid_view?share_slug=eq.oak-street-rev-2` returns descriptions and null sell amounts, and the payload has no cost field.
- Signed-out `GET /rest/bid_lines?select=unit_cost_cents` returns `42501`.
- Signed-out `GET /rest/bid_snapshots` returns `42501`.
- The page shows 420 → 480 on the living room, `REMOVED` on the front door, and the two added lines unpriced.
- `npm run build` succeeds.

### Slice 2 — Price the gap and reset

- SQL functions `match_scope_line` and `price_gap`, executed only from the server.
- Before the seed phrases are treated as final, measure `ts_rank` and `word_similarity` for both added lines against every card item. The hall line’s winner must be “Interior wall paint” by full-text. “Bdrm ceil refresh” must have zero full-text hits and a trigram winner of “Ceiling paint”, with a gap over the runner-up. Adjust the unapplied seed text if a measurement disagrees. Record the cutoff from those numbers.
- **Price the gap** and **Reset demo** server actions. Reset reloads the snapshot and refuses any bid whose `is_demo` is false.
- Added lines show “Matched by full-text search” or “Matched by spelling match”. Totals show client **$2,240.50** (+$463.50) and cost **$1,071.50** (+$227.50).

Checks:

- One click prices the seeded job to those totals.
- Reset restores null sell amounts on revision 2 and the pre-price totals.
- A second price after reset reaches the same totals.
- `anon` calling `/rest/rpc/price_gap` is refused.
- `npm run build` succeeds.

### Slice 3 — GC quote, proof, and the responsive pass

- `/quote/[slug]` is rendered from a signed-out read of `gc_bid_view` (publishable key, no session cookie), so a signed-in painter still sees the GC page as `anon`.
- Proof panel: the view JSON, then the `unit_cost_cents` response and its `42501` code.
- Empty slug and a missing slug get a dedicated state, not a blank page.
- Browser pass at 375, 768, 1024, and 1440. Keyboard path: skip link, price, status announcement, open GC link, read the proof. `prefers-reduced-motion` leaves badges in their final state.
- Security headers from the Next.js app, including a connect-src that allows the backend URL.

Checks:

- The quote page shows sell prices and the client total and contains no cost figure.
- The proof panel shows `42501` for `unit_cost_cents`.
- The golden path completes in one minute from a fresh reset.
- `npm run build` succeeds.

### Slice 4 — Account clone and the submission packet

- **Save as my rate card** signs in with email and password, then the server copies the demo card, both bids, and their lines onto `owner_id` of the session user, `is_demo` false, new share slug. The client never sends an owner id.
- The cloned job opens on `/b/[bidId]` and is read with that user’s JWT. Riley’s cost is visible there because the owner grant includes cost columns and the policy is owner-only.
- Files: `LICENSE`, `README.md` (problem, Mermaid diagram from `ARCHITECTURE.md`, local setup, live URL placeholder, toolkit-screenshot placeholder), `ARTICLE_DRAFT.md`, `DEMO_SCRIPT.md`, `.env.example`.
- Demo script beats, spoken, under 2:45:
  - 0:00–0:20 Riley, Oak Street, and the spoken line “AWS Amplify your Ideas Competition”.
  - 0:20–0:50 The badges, including the deleted door.
  - 0:50–1:25 **Price the gap**, the two match labels, +$463.50 and +$227.50.
  - 1:25–1:55 The GC tab and the `42501` proof.
  - 1:55–2:20 Reset, Amplify Basic at $0, `#commercial-potential`.
  - 2:20–2:40 The real “aha”, one sentence.
  - On-screen description tag: `#AWSAmplifyCompetition`.

Checks:

- A second user cannot read the cloned bid’s cost columns (signed-out and as the other user: `[]` or `42501` as the grant dictates).
- Demo reset still works and does not touch the clone.
- `npm run build` succeeds.
- README setup matches the commands that actually ran.

No production deploy, rollback, or `local reset` in any slice unless you explicitly approve that command. `local reset` deletes local users and data.

## Debugging rule

No fix without a cause. When a check fails:

1. Read the full error: SQLSTATE, PostgREST code, migration filename.
2. Reproduce with one command (the Data API call or `local db query`), every time.
3. Compare with the pattern in `ARCHITECTURE.md` and the Amplify reference that pattern came from.
4. Change one thing. Re-run the same check.
5. After three failed fixes, stop and revisit the architecture in this file before another attempt.

Signatures worth recognizing:

| What you see | Where to look first |
|---|---|
| `42501` permission denied | Grant missing or column not in the grant list. Intended for cost columns and for `bid_snapshots`. |
| `[]` on a read | RLS policy matched nothing. `amplify_admin` SQL bypasses RLS, so a SQL row does not prove the API can see it. |
| `409` `WRITE_CONFLICT` | RLS `WITH CHECK`, unique slug, or foreign key. The `database` log line has the SQLSTATE. |
| `checksum_mismatch` | An applied migration was edited. Add a new file. |
| `PGRST205` | Relation missing, or the API cannot see it. Grants and `public` schema. |
| `migration_failed` and extension not available | Local image lacks `pg_trgm`. Stop. Ask before using a cloud backend. |
| Quote page shows a cost | The page used the session JWT or the admin client. The quote fetch must send the publishable key only. |

## Approval gate

Slices 2–4 wait until Slice 1 is approved and its checks pass. Slice 1 does not start until you approve this plan.
