# BidGap

BidGap helps a one-person painting contractor price a revised job without reprinting the whole house. When a general contractor sends a new scope, BidGap shows what changed, prices the gap, and opens a client quote that shows the total only. Cost and profit stay on the painter’s account.

Live app: [https://bidgap.amplify.app](https://bidgap.amplify.app)  
Demo video: [https://youtu.be/SE3-By3BIes](https://youtu.be/SE3-By3BIes)  
Category: `#commercial-potential`

## The problem

A painter keeps two rates for every task: what the work costs her, and what she charges. A contractor revision usually arrives as ordinary sentences, not as the names on her rate card. If she rebuilds the entire bid, the conversation turns to work that did not change. If she emails the spreadsheet, she exposes the cost she uses to decide whether the job is worth taking.

BidGap treats the revision as a gap. Unchanged work stays quiet. Changed work is visible. The contractor receives a quotation.

## What the app does

The public sample needs no account. A visitor can open the Oak Street revision, see the changed lines, price the gap, and open the client quote.

A painter can also sign in, or continue as a guest, and run a private job:

- Create an estimate from project details, scope, and her own rates
- Save the original quote
- Open a later revision when the builder changes the work
- See the new client total, private cost, and profit
- Share a client link that hides cost

Scope review can draft a contractor note against the saved rate card. Confirmed added, removed, and quantity changes can be written to an owned job. Unresolved work stays unresolved. The review does not call a live model.

## How pricing and privacy work

Carried lines keep the price already quoted. New lines are matched to the rate card with Postgres full-text search, then a spelling match when full-text search finds nothing. A line with no safe match stays unpriced.

The painter page can read cost because the signed-in owner is allowed to see her own rows. The client quote reads a public view with the publishable key and no session. Cost columns are not granted to that public role. A signed-out request for a cost column is refused by Postgres.

Sample pricing, sample reset, and quote acknowledgement run on the server. The public role cannot update those rows directly.

## Stack

- Next.js and TypeScript
- AWS Amplify Gen 3 hosting, Auth, managed Postgres, and the Data API
- Row-level security and column grants
- SQL migrations in `migrations/`

The app is designed for the Amplify Gen 3 Basic plan. It does not use S3, a live model, or a paid third-party API.

## Local setup

Requirements: Node.js 22 or newer, Docker, and the AWS CLI with `aws amplifygen3`.

```bash
npm ci
aws amplifygen3 local init --type fullstack
aws amplifygen3 local run
```

`local init` is a one-time step for a new checkout. `local run` starts Postgres and Auth, applies pending migrations, and starts the Next.js dev server. It injects `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`. Open [http://localhost:3000](http://localhost:3000).

Leave `BIDGAP_AGENT_PROVIDER` unset, or set it to `mock`. Do not put a service-role credential in the browser. `.env.example` lists the two backend names only. Real values stay uncommitted.

Useful checks:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

`npm test` needs the local backend.

## Repository layout

| Path | Purpose |
|---|---|
| `app/` | Pages, dashboard, quote, and server actions |
| `migrations/` | Schema, grants, policies, and pricing functions |
| `amplify.jsonc` | Amplify Gen 3 app configuration |
| `ARCHITECTURE.md` | Data model, grants, and request paths |
| `LICENSE` | MIT license |

## License

MIT. See [LICENSE](LICENSE).
