# BidGap

Riley Cho paints houses alone. When Northline Builders sends Oak Street revision 2, she should price only the gap: the hall that was added, the bedroom ceiling written as “Bdrm ceil refresh,” the living room that grew from 420 to 480 square feet, and the front door that disappeared. BidGap does that on one screen, then opens a client quote that cannot see her cost.

Category: `#commercial-potential`.

## Problem

A one-person painter keeps unit cost and unit sell in her head. A general contractor’s revision arrives as messy sentences, not as rate-card keys. Repricing the whole house hides the delta. Emailing a spreadsheet shows the cost she needed to stay private.

## How it works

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

The painter page prices the revision with Postgres full-text search, then trigram `word_similarity` above the measured cutoff 0.14. Revision 1 and revision 2 sit on one aligned comparison, with a delta pill on every line. **Preview GC view** hides cost and profit on that screen. **Paste GC message** turns a contractor note into quantity changes, removals, and added lines, then calls `price_gap`. The rate card editor saves unit cost and sell; **Add primer coat — $0.45 / $0.95** makes “Primer coat entry” a full-text match. **Reset demo** restores the four seed tasks and clears approval.

The quote page reads `gc_bid_view` with the publishable key and no session. A signed-out select of `unit_cost_cents` is refused with `42501`. **Approve revision** calls `approve_shared_bid`, which updates only approval status and name for that `share_slug`. `anon` has no `UPDATE` on `bids`, and a signed-out call to the function is `42501`. **Save as my rate card** copies the demo onto the signed-in user. That copy is `is_demo = false`, gets a new share slug, and opens on `/b/[bidId]` with that user’s JWT. `/dashboard` lists those jobs, quoted revenue, average margin, and a form for a new job or revision.

## Local setup

Requirements: Node.js 22 or newer, Docker running, and the AWS CLI with `aws amplifygen3`.

```bash
npm ci
aws amplifygen3 local init --type fullstack
aws amplifygen3 local migration apply
aws amplifygen3 local run
```

`local init` was run once, without `--force`, after the Next.js app existed. `local run` starts Postgres, Auth, and the Next.js dev server, and injects `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Open http://localhost:3000. Do not put a service-role credential in the browser. Copy `.env.example` only as a reminder of those two names. Real values stay uncommitted.

`npm run build` checks the app without a production deploy.

## Live URL

Placeholder until a preview deploy is approved: `https://<branch>.<appId>.amplifygen3app.com`

## Screenshots

Builder Center toolkit screenshot, captured by the entrant after the app is linked: `docs/toolkit-screenshot.png` (not in this repo yet).
