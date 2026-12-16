# BidGap: price the gap, not the whole house

## Overview of the build

BidGap is a Next.js app on AWS Amplify Gen 3 Basic. One managed Postgres database holds the rate card, two Oak Street revisions, and a snapshot used by Reset demo. Auth is email and password. The Data API is the only way the pages read rows. There is no S3 bucket, no Bedrock model, and no paid API. The judge lands on `/` with no login. The screen is a full-width comparison: delta pills such as `+60 sqft · +$102.00`, a GC preview that hides cost, a paste box for a contractor note, and an editable rate card. Price the gap still runs in Postgres. The client quote cannot see painter cost, and approval is a scoped function rather than an anonymous update.

## The problem

Riley Cho paints alone. Mara Voss at Northline Builders sends revision 2 as sentences: “Hall walls, same finish as living room” and “Bdrm ceil refresh.” The living room grew from 420 to 480 square feet. The front door left the job. If Riley reprints the whole bid, the contractor argues about work that did not change. If she pastes her unit cost into the email, she gives away the number she uses to decide whether the job is worth taking.

## Why it matters for a one-person trade

The commercial product is the delta. A painter who can show “this revision is $463.50 more to the client and $227.50 more to me” answers the only question a revision asks. BidGap keeps cost on the painter’s side and puts sell prices on a link the contractor can open without an account.

## The aha moment

Two measurements changed the design, and both of them are SQL rather than a prompt.

First, full-text search. An AND of every word matches nothing, because no task name contains the whole sentence. An OR of every English lexeme does match. “Bdrm ceil refresh” hits Ceiling paint, since the stemmer reduces both “ceil” and “Ceiling” to `ceil`. The function keeps a shared lexeme only when the phrase token is not a shorter prefix of a word in the task name. “ceil” is a prefix of “Ceiling,” so the bedroom line has no full-text hit and falls through to trigram. “walls” is not a shorter prefix of “wall,” so the hall line stays a full-text hit. `word_similarity` for the bedroom line is 0.22222222 on Ceiling paint and 0.055555556 on trim. The cutoff 0.14 sits in that gap, written down only after the local database returned those numbers.

Second, the permission error on the quote. Hiding cost inside a view is not enough on this backend, because new views are forced to `security_invoker`. The caller’s grants and policies still apply, and a policy exposes every column that role was granted. So `anon` is granted the quote columns and is not granted `unit_cost_cents`. The proof panel runs that select with the publishable key and no session cookie. Postgres answers `42501`, permission denied. A signed-in painter does not get a shortcut around it: the quote client strips any bearer token before the request. Their own copy of the job, on `/b/[bidId]`, can read cost because the owner grant includes those columns and the policy is `owner_id = auth.uid()`.

## The tip that helped

The Amplify rule that saved the design was “a policy exposes every granted column.” I had wanted one view that dropped cost for the contractor and showed it for Riley. Security invoker makes that view use the caller’s rights, which is the point. The grant list is the lock. Reset, Price the gap, and `approve_shared_bid` stay on the server admin client. They are revoked from `public`, `anon`, and `authenticated`. A signed-out call to approve returns `42501`. `anon` has no `UPDATE` on `bids`. The function writes only the approval name and status, and only where `share_slug` matches. Adding a task named “Primer coat” makes “Primer coat entry” a full-text hit, score 0.06079271, because those tokens are not shorter prefixes of the task name.

## What we learned and would do differently

I would measure the matcher before writing the seed sentences, and I would not treat a stemmer hit as a product decision. Demo rows and account rows share the tables, with `is_demo` and a null owner on the demo. Editing an applied migration fails with `checksum_mismatch`, so the fix belongs in a new file. Clone does not copy the reset snapshot, so Reset demo cannot wipe someone’s account. Saved jobs show on `/dashboard`.

## What it costs to run

| Piece | Monthly on Basic |
|---|---|
| Amplify Gen 3 hosting | $0 |
| Managed Postgres | $0 |
| Auth, shared no-reply sender | $0 |
| Data API | $0 |
| Bedrock, S3, SES, other APIs | unused |
| **Total** | **$0** |

The free plan can pause a backend after 7 days without use, or if the monthly allowance is used up. This dataset is a few dozen rows. `backend resume` brings a paused backend back while it is still inside those limits. Nothing in the golden path needs a paid add-on.
