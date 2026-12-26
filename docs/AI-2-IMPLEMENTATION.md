# BidGap AI-2 Implementation

BidGap Intelligence Agent helps a signed-in contractor review a GC scope-change note. It prepares a private draft. It does not approve, publish, or send a quotation.

## Architecture

1. The contractor opens `/dashboard/intelligence` or a job workspace.
2. The browser submits only `bidId` and `scopeText` to `runIntelligenceAnalysis`.
3. The server action calls `beginAnalysis()`.
4. `beginAnalysis()` reads the cookie session with `readSession()`.
5. `withAgentAnalysis()` checks ownership, reserves one run, opens a frozen execution, and closes it in `finally`.
6. Deterministic tools load the job, rate card, comparison, price impact, and risks.
7. Scope interpretation structures added, removed, quantity, unchanged, unmatched, and missing-quantity items.
8. The language provider may explain the draft. It cannot set prices.
9. The UI shows a reviewable proposal. The contractor applies accepted changes in the existing job workspace.

## Authentication flow

Identity comes only from the existing cookie session. The browser cannot supply a user id, database client, SQL, or tool name. Signed-out, foreign, demo, invalid, and rate-limited requests fail without exposing internals.

## Agent execution lifecycle

Authentication and ownership checks happen before reservation. One analysis consumes one reservation. Execution contexts are frozen, bound to the original user and bid, and expire when the callback ends.

## Tool orchestration

`prepareRevisionDraft()` still runs the seven AI-1 tools in order:

1. `getJobContext`
2. `getRateCard`
3. `compareRevisions`
4. `analyzeScopeText`
5. `calculatePriceImpact`
6. `evaluateBidRisks`
7. draft assembly

AI-2 then adds structured scope interpretation, money deltas, and review risks.

## Model provider boundary

Local development uses the deterministic mock provider. It is labeled as local analysis, not live AI.

Amazon Nova Micro is the preferred later model. The Bedrock adapter is present and blocked. Live Bedrock calls are not authorized. A failed or blocked production provider does not fall back to a fake successful AI response. Readiness notes and the trial plan are in `docs/AI-2.1-STABILITY-AND-QA.md` and `docs/NOVA-MICRO-TRIAL-PLAN.md`.

No Bedrock request, IAM change, or AWS resource was created for this checkpoint.

## Scope analysis schema

Each structured change keeps:

- change type
- original and new description
- quantity and unit when stated
- certainty
- matched line and rate, when available
- match reason
- clarification when needed

Missing quantities are not invented.

## Pricing authority

The existing deterministic pricing tools remain authoritative. Amounts stay in integer cents. The UI formats USD with the existing money helpers. Unmatched or unquantified work stays unpriced.

## Human approval workflow

A successful analysis returns `saved: false`, `approved: false`, `published: false`, and `requiresHumanConfirmation: true`. The contractor can reject the draft or keep it for review, then edit the job through existing actions.

## Security controls

- Cookie-session identity
- Owner and demo-job checks
- Same-owner rate-card rules
- Usage reservation after authorization
- Least-privilege usage table
- No public analysis route
- Public quotes remain sell-only

## Cost controls

- Existing 15/day user and 40/day account caps
- 4,000 character message limit
- Bounded scope items
- One reservation per analysis

## Environment variables

Required for the existing app:

- `AMPLIFY_BACKEND_URL`
- `AMPLIFY_BACKEND_PUBLISHABLE_KEY`

Optional:

- `BIDGAP_AGENT_PROVIDER=mock` (default)
- `BIDGAP_AGENT_PROVIDER=bedrock` (blocked until live approval)

Do not store secret values in this document.

## How to run

Local backend: `aws amplifygen3 local run` if it is not already running.

App: `npm run dev` or the existing process on port 3000.

Tests: `npm test`

TypeScript: `npx tsc --noEmit`

Build: `npm run build`

## Implemented

- Authenticated server action
- Intelligence Agent pages and job-workspace entry
- Structured scope review
- Deterministic pricing and risk review
- Non-persistent draft
- Mock provider and blocked Bedrock adapter
- AI-2 tests plus the AI-1 security suite
- AI-2.1 stability, quality, and Nova Micro readiness work is recorded in `docs/AI-2.1-STABILITY-AND-QA.md`

## Blocked by approval gates

- Live Amazon Bedrock / Nova Micro invocation
- Sending contractor data to a model
- IAM, deployment, or new AWS services

## Cookie-session verification

Verified on the local Next.js server with a real cookie session for an isolated contractor account:

- Signed-out GET and POST requests to `/dashboard/intelligence` redirect to sign-in and do not reserve a run.
- A signed-in owner can submit a GC note. The action calls `beginAnalysis()`, which reads the cookie session.
- A browser-supplied user id is ignored.
- An owned eligible job returns a review draft and consumes one reservation.
- A foreign bid and the Oak Street demo are rejected before reservation.
- An invalid job reference is rejected before reservation.
- Rejecting a draft does not change the live estimate.
- Public quotes for Oak Street and the isolated test job stay sell-only.

No public analysis route was added.
