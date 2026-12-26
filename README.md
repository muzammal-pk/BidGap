# BidGap

Riley Cho paints houses alone. When Northline Builders sends Oak Street revision 2, she should price only the gap: the hall that was added, the bedroom ceiling written as “Bdrm ceil refresh,” the living room that grew from 420 to 480 square feet, and the front door that disappeared. BidGap does that on one screen, then opens a client quote that cannot see her cost.

Category: `#commercial-potential`.

## Problem

A one-person painter keeps unit cost and unit sell in her head. A general contractor’s revision arrives as messy sentences, not as rate-card keys. Repricing the whole house hides the delta. Emailing a spreadsheet shows the cost she needed to stay private.

## How it works

```mermaid
flowchart LR
  Judge["Judge browser<br/>no session"] --> Home["GET /"]
  Home --> Sample["Load sample revision"]
  Sample --> Demo["GET /demo"]
  Demo --> Quote["GET /quote/oak-street-rev-2"]
  Demo --> Admin["Server admin client<br/>service_role"]
  Quote --> Anon["Server and browser<br/>publishable key only"]
  Demo --> Action["Server actions<br/>price, reset, clone"]
  Action --> Admin
  Admin --> DB["Postgres<br/>RLS bypassed"]
  Anon --> DB
  DB --> View["gc_bid_view<br/>security_invoker"]
  Painter["Signed-in painter"] --> Dash["Dashboard, jobs,<br/>estimates, rate card"]
  Dash --> DB
  Painter --> Intel["Scope review<br/>private draft review"]
  Intel --> DB
```

The public judge path is `/`, then **Load sample revision**, then `/demo`, then the client quote. Sign-in is optional. The sample revision needs no account.

A signed-out visitor lands on the BidGap start screen at `/`. **Load sample revision** opens `/demo`. The sample starts unpriced. **Price the Gap** matches the new lines to the saved rate card and writes the client total. **Open GC Link** opens `/quote/oak-street-rev-2`. That page shows sell prices only. A signed-out select of `unit_cost_cents` is refused with `42501`. **Reset** restores the unpriced sample snapshot and does not change saved account jobs.

Sign-in uses email and password. After sign-in, `/dashboard` shows overview totals, jobs, estimates, the rate card, and scope review. Scope review is a deterministic private draft of a GC note. Prices come from the saved rate card, and no live model is called. The contractor confirms the draft. Confirmed added, removed, and quantity changes can be written to that owned job. Unresolved work is shown and not written. **Sign out** ends the Amplify session and returns to `/`.

The painter page prices the revision with Postgres full-text search, then trigram `word_similarity` above the measured cutoff 0.14. Revision 1 and revision 2 sit on one aligned comparison. The quote page reads `gc_bid_view` with the publishable key and no session. **Record acknowledgement** calls `approve_shared_bid`, which updates only approval status and name for that `share_slug`. `anon` has no `UPDATE` on `bids`. **Load sample job** copies the sample onto the signed-in user. That copy is `is_demo = false`, gets a new share slug, and opens on `/b/[bidId]`.

## Local setup

Requirements: Node.js 22 or newer, Docker running, and the AWS CLI with `aws amplifygen3`.

```bash
npm ci
aws amplifygen3 local init --type fullstack
aws amplifygen3 local run
```

`local init` is a one-time step for a new checkout. `local run` starts Postgres, Auth, applies pending migrations, and starts the Next.js dev server. It injects `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Open http://localhost:3000. Leave `BIDGAP_AGENT_PROVIDER` unset, or set it to `mock`. Do not put a service-role credential in the browser. Copy `.env.example` only as a reminder of the two backend names. Real values stay uncommitted.

Useful local checks:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

`npm test` needs the local backend. The local analysis cap is 40 runs per user and 400 runs per account each UTC day.

## Live URL

Placeholder until a preview deploy is approved: `https://<branch>.<appId>.amplifygen3app.com`

## Screenshots

Builder Center toolkit screenshot, captured by the entrant after the app is linked: `docs/toolkit-screenshot.png` (not in this repo yet).
