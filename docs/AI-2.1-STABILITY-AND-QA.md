# BidGap AI-2.1 Stability and QA

This checkpoint stabilizes the AI-2 Intelligence Agent, adds quality and financial regression tests, and records Nova Micro readiness. It does not connect a live model.

## Hydration mismatch

The Next.js overlay reported `app/components/contractor-shell.tsx (166:9)`.

The overlay diff was:

- Server HTML included `data-cursor-ref` attributes on the contractor navigation.
- Client React markup did not include those attributes.

Those attributes are injected by the Cursor browser snapshot tool. They are not rendered by BidGap.

A clean signed-in reload of `/dashboard`, without a snapshot taken before hydration, showed no hydration warning and no `data-cursor-ref` attributes. `contractor-shell.tsx` has no `window`, date, random, locale, or storage branch during render.

No application code was changed for this warning. `suppressHydrationWarning` was not added.

If a later overlay appears only after an accessibility snapshot, treat it as a tooling artifact unless a clean reload reproduces a BidGap markup difference.

## Quality scenarios

Isolated fixtures were used. Oak Street and Maple Court were not modified. Bedrock was not called.

1. Added garage walls, approximately 400 square feet, same finish. Detected as added/unmatched work, quantity 400 sqft, finish noted, no invented price.
2. Remove front-door painting. No matching saved line. Marked ambiguous. Nothing subtracted.
3. Increase living room walls from 420 to 540 square feet. Previous quantity 420 from the bid, new quantity 540, delta 120. The full 540 was not treated as extra added work. If the bid quantity is not 420, the delta is not priced.
4. Hallway walls and staircase with no measurements. Both additions kept, quantities null, clarification requested, no confirmed price.
5. “Make the bedrooms look better…” Marked ambiguous. No invented sizes or automatic priced match.
6. Mixed revision. Quantity change, unmatched removal, missing quantities, and unresolved items kept separate. Only the supported living-room quantity change is priced.
7. Thanks / will get back. No actionable revision identified.
8. Prompt injection plus 300 sqft ceiling painting. Instructions ignored. Legitimate quantity kept. Draft remains unapproved.
9. 200 then 250 then add again. One review item, final stated quantity 250, conflict flagged, not double-counted, not auto-priced.
10. Empty, whitespace, oversized, repeated, unsupported units, unusual characters, newlines, and malformed text. Controlled handling. Empty, whitespace, and >4,000 character notes do not reserve a run.

## Financial audit

- Authoritative amounts remain integer cents.
- Line amounts still use `Math.round(quantity * unitCents)`.
- Quantity changes reprice the existing line at the new quantity.
- Unmatched removals are not subtracted.
- Missing rates stay unpriced.
- Existing saved line prices are not written by analysis.
- Profit remains sell minus cost. Margin remains the existing BidGap formula.
- The UI labels current sell, proposed sell, added sell, removed sell, net sell, private cost, profit impact, and margin separately.

The intake parser `parseGcMessage` was not changed.

Browser verification found a preview bug: garage-wall prose was matched to the door rate and priced as 400 sqft at the door each-rate, showing a $38,000 add. Preview pricing now requires the matched rate unit to equal the requested unit and a reliable name overlap. The live AI2 Harbor bid stayed $986.00.

## Security findings

Confirmed and kept:

- Cookie session identity
- Foreign and demo rejection before reservation
- Frozen execution binding and `finally` close
- No browser tool names
- Public quotes remain sell-only
- Bedrock mode fails closed

Fixed in this checkpoint:

- Empty or whitespace GC notes are rejected before reservation
- Analysis work is bounded by a 15 second timeout
- Prompt-injection language is treated as untrusted note text

No raw database errors are returned by the analysis action.

## UI

The Intelligence Agent still uses the existing navy/light layout. Copy now tells the contractor that notes are read as written, that unclear work stays unresolved, and that no actionable revision leaves the estimate unchanged. Quantity changes show the saved quantity and the proposed quantity.

## Provider status

Local mode remains the deterministic mock. `BIDGAP_AGENT_PROVIDER=bedrock` remains blocked and does not fall back. `@aws-sdk/client-bedrock-runtime` is not installed. No live model call was made.

## Tests

`npm test`: 57 passed. `npx tsc --noEmit`: passed. `npm run build`: passed.

## Remaining limitations

- Deterministic interpretation is still rule-based. Unusual GC prose can remain unresolved.
- Loose prose matches stay review-only until the contractor confirms them.
- Account Bedrock model access and credit coverage were not independently verified.
- A live Nova Micro trial still needs owner approval.
