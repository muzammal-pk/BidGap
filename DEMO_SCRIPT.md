# BidGap demo script

Spoken runtime target: under 3 minutes.

The video will be recorded on the public Amplify URL after deploy. Until then, record against the local stand-in at http://localhost:3000. Open `/`. If the sample is already priced, open `/demo` and click **Reset** before recording.

On-screen description: `#AWSAmplifyCompetition` BidGap prices only the gap in a contractor revision. AWS Amplify Gen 3 Basic, $0 a month. `#commercial-potential`

## 0:00–0:16 — BidGap start

“This is BidGap, my entry for the AWS Amplify your Ideas Competition. A painter should price a contractor revision, and keep cost off the client link.”

Point at BidGap, Sign in, Create account, Continue as guest, and **Load sample revision**.

## 0:16–0:40 — Load the sample

Click **Load sample revision**.

“The sample needs no account. Riley Cho paints this house alone. Northline Builders just sent revision 2, and it starts unpriced. Living room walls went from 420 to 480. The front door is removed. The hall is added. ‘Bdrm ceil refresh’ is added. Carried lines will keep the last quoted price. The two new lines need a match.”

## 0:40–1:10 — Price the Gap

Click **Price the Gap**.

“Price the Gap writes the client total, two thousand two hundred forty dollars and fifty cents, up four hundred sixty-three dollars and fifty cents. Her private cost is one thousand seventy-one dollars and fifty cents, up two hundred twenty-seven dollars and fifty cents. That cost stays on this screen.”

## 1:10–1:40 — Public quote and the 42501 proof

Click **Open GC Link**.

“This quote has no session. Sell prices only, total two thousand two hundred forty dollars and fifty cents. If a judge asks for the database proof, add ?proof=1 to the quote URL. Open Database Security X-Ray. The signed-out read of unit_cost_cents comes back 42501, permission denied.”

## 1:40–1:56 — Scope review, one sentence

“Sign-in is optional. On a loaded sample job, scope review reads a GC note with no live model, writes only confirmed changes, and cannot change the shared sample.”

## 1:56–2:26 — Aha, cost, and category

“The aha was two SQL facts. Full-text search matches the hall. ‘Bdrm ceil refresh’ misses full-text, because ceil is only a shorter prefix of Ceiling, so trigram matching picks Ceiling paint. And a policy cannot hide a column you already granted. New views are security invoker, so cost stays off the anonymous grant and the quote fails closed with 42501. Amplify Gen 3 Basic costs zero dollars: hosting, Postgres, Auth, and the Data API. Category, hashtag commercial-potential.”
