# BidGap demo script

Spoken runtime target: under 2:45. Record the screen at http://localhost:3000 after **Reset demo**, so revision 2 starts unpriced.

On-screen description (not spoken as a list): BidGap prices only the gap in a painter’s scope revision. AWS Amplify Gen 3, Basic plan, $0 a month. `#commercial-potential` `#AWSAmplifyCompetition`

## 0:00–0:20 — Riley and the revision

“Riley Cho paints this house alone. Northline Builders just sent Oak Street revision 2. This is my entry for the AWS Amplify your Ideas Competition. She should price the gap, not the whole house again.”

Point at the dark header: Oak Street, Northline Builders, and the three totals still waiting.

## 0:20–0:50 — The diff

“Revision 1 and revision 2 are on the same row. Living room walls went from 420 to 480: the pill says plus 60 square feet, plus $102. The hall is added. ‘Bdrm ceil refresh’ is added. The front door pill says removed, minus $95. Preview GC view hides her cost and profit.”

## 0:50–1:25 — Price the gap

Click **Price the gap**.

“Two new lines. The hall matched Interior wall paint by full-text search. The bedroom ceiling missed full-text, because ‘ceil’ is just a shorter prefix of ‘Ceiling’, and the trigram match picked Ceiling paint. Client total $2,240.50, up $463.50. Her cost is $1,071.50, up $227.50. Profit is $1,169.00, 52.2 percent, up $236.00. That cost card never goes to the GC.”

## 1:25–1:55 — The quote and the proof

Click **Open GC link**.

“This tab has no session. Sell prices only, total $2,240.50. Approve revision stores a name through approve_shared_bid, not an anonymous update. Under ‘What the database returned,’ the view JSON has no cost field. The signed-out query for unit_cost_cents comes back 42501, permission denied.”

## 1:55–2:20 — Reset and the bill

Back on the painter tab, click **Reset demo**.

“Revision 2 is the unpriced snapshot again. The rate card is the original four tasks, and any demo approval is cleared. The saved account copy stays put. My Jobs is the signed-in dashboard. The stack is AWS Amplify Gen 3 on the Basic plan: hosting, Postgres, Auth, and the Data API, zero dollars a month. Category, commercial potential.”

## 2:20–2:40 — The aha

“The aha was two SQL facts. A shared English stem is not a match when the token is only a shorter prefix of the task name. And a policy cannot hide a column you already granted: cost stays off the anonymous grant, so the quote fails closed with 42501.”
