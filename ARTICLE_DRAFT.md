# BidGap: price the gap, not the whole house

Category: `#commercial-potential`

Live URL: `https://<branch>.<appId>.amplifygen3app.com` (placeholder until a preview deploy is approved)

GitHub: `https://github.com/muzammal-pk/BidGap`

Video: `<video-url>` (placeholder)

## Overview of the build

I built BidGap as a Next.js app on AWS Amplify Gen 3 Basic. One managed Postgres database holds the painting rate card, the two Oak Street revisions, and the snapshot that Reset uses. Auth is email and password. The Data API is how the pages read rows. There is no S3 bucket, no live model, and no paid third-party API. `BIDGAP_AGENT_PROVIDER` stays unset.

A judge can open `/` with no account. `/` is the BidGap start screen. A signed-out visitor can Sign in, Create account, Continue as guest, or Load sample revision. Continue as guest creates a private account and opens the dashboard. Load sample revision needs no account and opens `/demo`. That sample starts unpriced and names Riley Cho on Oak Street revision 2. The comparison sits above the totals so the sample screen shows what changed: living room walls from 420 to 480 square feet, the front door removed, the hall added, and “Bdrm ceil refresh” added. Carried lines say they will keep the last quoted price. The two new lines say they need a match. **Price the Gap** then writes the client total `$2,240.50`, a change of `+$463.50`, a private cost of `$1,071.50`, and a cost change of `+$227.50`.

**Open GC Link** goes to `/quote/oak-street-rev-2`. That page shows sell prices only. A signed-out read of `unit_cost_cents` returns `42501`. After sign-in or guest access, **Load sample job** copies the sample onto that account. Scope review is deterministic and works on the owned copy. Confirmed added, removed, and quantity changes can be written to that owned job. Unresolved work is not written. Scope review cannot change the shared sample.

The public judge path is `/`, then **Load sample revision**, then `/demo`, then `/quote/oak-street-rev-2`. Everything else is there if a painter wants an account.

## Why it matters

A one-person painter does not get paid to reprint a whole house every time a general contractor revises a sentence. The commercial question is the delta: what this revision adds to the client total, and what it adds to her cost. BidGap answers that on one screen, then opens a client link that cannot see the cost she uses to decide whether the job is worth taking.

That split is the product. The contractor sees the quotation. Riley keeps the margin. A revision that used to live in email and a private spreadsheet becomes a number she can defend: this change is `$463.50` more to the client and `$227.50` more to her.

## The problem it solves

Riley Cho paints alone. Mara Voss at Northline Builders sends revision 2 as sentences, not as rate-card keys: “Hall walls, same finish as living room” and “Bdrm ceil refresh.” The living room grew from 420 to 480 square feet. The front door left the job. If Riley reprints the whole bid, the contractor argues about work that did not change. If she pastes her unit cost into the email, she gives away the number she needed to keep private.

The sample revision has to be honest before anyone clicks **Price the Gap**. Carried lines are not waiting for a new rate. They will keep the last quoted price. Only the new unmatched lines need a match. After the revision is priced, the client link shows the sell total and hides cost. A judge can finish that path from **Load sample revision** without creating an account.

When a painter signs in, or continues as guest, the dashboard stays empty until they create a job or load the sample job. **Load sample job** copies Oak Street onto that private account. The dashboard then holds jobs, estimates, the rate card, and scope review. Scope review reads a GC note as written. It does not call a live model. Prices come from the saved rate card. The painter applies the confirmed draft. Only confirmed added, removed, and quantity changes are written. Missing quantities and unmatched work stay unresolved. The shared sample on `/demo` stays the public revision.

## The aha moment

Two measurements changed the design, and both of them are SQL rather than a prompt.

First, full-text search versus trigram matching. An AND of every word matches nothing, because no task name contains the whole sentence. An OR of every English lexeme does match. “Bdrm ceil refresh” would hit Ceiling paint if a shared stem were enough, since the stemmer reduces both “ceil” and “Ceiling” to `ceil`. The function keeps a shared lexeme only when the phrase token is not a shorter prefix of a word in the task name. “ceil” is a prefix of “Ceiling,” so the bedroom line has no full-text hit and falls through to trigram. “walls” is not a shorter prefix of “wall,” so the hall line stays a full-text hit on Interior wall paint. `word_similarity` for the bedroom line is 0.22222222 on Ceiling paint and 0.055555556 on trim. The cutoff 0.14 sits in that gap, written down only after the local database returned those numbers.

Second, column grants versus a `security_invoker` view. Hiding cost inside a view is not enough on this backend, because new views are forced to `security_invoker`. The caller’s grants and policies still apply, and a policy exposes every column that role was granted. So `anon` is granted the quote columns and is not granted `unit_cost_cents`. The proof panel on `/quote/oak-street-rev-2?proof=1` runs that select with the publishable key and no session cookie. Postgres answers `42501`, permission denied. A signed-in painter does not get a shortcut around it: the quote client strips any bearer token before the request. Their own copy of the job, on `/b/[bidId]`, can read cost because the owner grant includes those columns and the policy is `owner_id = auth.uid()`.

## A tip or community resource

The Amplify Gen 3 rule that saved the design is that a policy exposes every granted column, and that new views are `security_invoker`. I had wanted one view that dropped cost for the contractor and showed it for Riley. Security invoker makes that view use the caller’s rights, which is the point. The grant list is the lock.

Reset, Price the Gap, and `approve_shared_bid` stay on the server admin client. They are revoked from `public`, `anon`, and `authenticated`. A signed-out call to approve returns `42501`. `anon` has no `UPDATE` on `bids`. The function writes only the approval name and status, and only where `share_slug` matches. Adding a task named “Primer coat” makes “Primer coat entry” a full-text hit, score 0.06079271, because those tokens are not shorter prefixes of the task name.

That same grant rule is why the quote proof is a real database answer, not a hidden field in the page. If `anon` had been granted `unit_cost_cents`, the view could not take it back.

## What I learned and would do differently

I would measure the matcher before writing the seed sentences, and I would not treat a stemmer hit as a product decision. The hall line and the bedroom line look similar in English and behave differently in SQL. The prefix rule is what keeps “Bdrm ceil refresh” off a false full-text hit.

I would also write the unpriced labels from the start. A carried line is not an unmatched line. Saying “needs a rate” on living room walls, trim, and ceilings made the first screen look unfinished when those lines already had a last quoted price. The current labels say the carried lines will keep that price, and only the new lines need a match.

Demo rows and account rows share the tables, with `is_demo` and a null owner on the demo. Editing an applied migration fails with `checksum_mismatch`, so a schema fix belongs in a new file. Clone does not copy the reset snapshot, so Reset cannot wipe someone’s account. Scope review refuses the shared demo, which keeps the public sample stable while a signed-in painter, or a guest, practices on a copy.

If I started again, I would keep the public path this small: open the BidGap start screen, load the sample revision, show the four changes, price the gap, open the quote, and prove `42501`. The dashboard and scope review wait until someone signs in, creates an account, or continues as guest.

## What the app costs to run

| Piece | Monthly on Basic |
|---|---|
| Amplify Gen 3 hosting | $0 |
| Managed Postgres | $0 |
| Auth, shared no-reply sender | $0 |
| Data API | $0 |
| Live model, S3, SES, other APIs | unused |
| **Total** | **$0** |

The free Basic plan can pause a backend after 7 days without use, or if the monthly allowance is used up. This dataset is a few dozen rows. `backend resume` brings a paused backend back while it is still inside those limits. Nothing on the public judge path needs a paid add-on.

The app is a commercial tool for a one-person trade, running at `$0` on Amplify Gen 3 Basic. The judge path is `/`, then **Load sample revision**, then `/demo`, then `/quote/oak-street-rev-2`. Sign-in is optional.
