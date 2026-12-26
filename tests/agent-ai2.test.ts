import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { interpretScope } from "@/app/lib/agent/interpret-scope";
import { assistWithLanguage, selectedProviderMode, validateLanguageAssist } from "@/app/lib/agent/provider";
import { moneyDelta, reconcilePricedChanges, reviewRisks, validateIntelligenceResult } from "@/app/lib/agent/schema";
import { parseGcMessage } from "@/app/lib/parse-gc-message";

const known = [
  { lineKey: "walls", description: "Living room walls" },
  { lineKey: "hall", description: "Hall walls, same finish as living room" },
  { lineKey: "door", description: "Interior door, one side" },
];
const current = [
  { lineKey: "walls", description: "Living room walls", quantity: 480, unit: "sqft" },
  { lineKey: "hall", description: "Hall walls, same finish as living room", quantity: 160, unit: "sqft" },
  { lineKey: "door", description: "Interior door, one side", quantity: 1, unit: "each" },
];
const rates = [
  { taskName: "Interior wall paint", unit: "sqft" },
  { taskName: "Ceiling paint", unit: "sqft" },
  { taskName: "Interior door, one side", unit: "each" },
];

describe("ai-2 intelligence", () => {
  test("added, removed, quantity, and unchanged scope stay structured", () => {
    const text = `Living room walls to 540 sqft
Remove the interior door
Add closet ceiling touchup, 40 sqft`;
    const result = interpretScope(text, known, current, rates);
    assert.equal(result.changes.some((change) => change.changeType === "quantity" && change.matchedLineKey === "walls"), true);
    assert.equal(result.changes.some((change) => change.changeType === "removed" && change.matchedLineKey === "door"), true);
    assert.equal(result.changes.some((change) => change.changeType === "added" || change.changeType === "unmatched"), true);
    assert.equal(result.changes.some((change) => change.changeType === "unchanged" && change.matchedLineKey === "hall"), true);
  });

  test("missing quantities stay unresolved and are not invented", () => {
    const result = interpretScope("Please paint the hallway.", known, current, rates);
    const missing = result.changes.find((change) => change.changeType === "missing_quantity" || change.changeType === "ambiguous");
    assert.ok(missing);
    assert.equal(missing?.quantity, null);
    assert.equal(result.unresolved.length > 0, true);
  });

  test("unmatched added work is preserved", () => {
    const result = interpretScope("Add specialty mural glaze, 12 sqft", known, current, rates);
    assert.equal(result.changes.some((change) => change.newDescription?.includes("mural") && (change.changeType === "unmatched" || change.changeType === "added")), true);
  });

  test("the original parser still reads the sample line formats", () => {
    const ops = parseGcMessage("Living room walls to 540 sqft\nRemove the interior door\nAdd closet ceiling touchup, 40 sqft", known);
    assert.equal(ops.some((op) => op.kind === "quantity"), true);
    assert.equal(ops.some((op) => op.kind === "remove"), true);
    assert.equal(ops.some((op) => op.kind === "add"), true);
  });

  test("money deltas use integer cents from deterministic impact", () => {
    const delta = moneyDelta({
      ok: true,
      before: { costCents: 1000, sellCents: 2000, profitCents: 1000, marginPercent: 50, marginLabel: "50.0%" },
      after: { costCents: 1300, sellCents: 2600, profitCents: 1300, marginPercent: 50, marginLabel: "50.0%" },
      lines: [
        { lineKey: "a", description: "Added", effect: "added", quantity: 1, unit: "each", unitCostCents: 300, unitSellCents: 600, lineCostCents: 300, lineSellCents: 600 },
        { lineKey: "b", description: "Removed", effect: "removed", quantity: 1, unit: "each", unitCostCents: 100, unitSellCents: 200, lineCostCents: 100, lineSellCents: 200 },
      ],
    });
    assert.equal(delta.addedSellCents, 600);
    assert.equal(delta.removedSellCents, 200);
    assert.equal(delta.netSellCents, 600);
    assert.equal(delta.netCostCents, 300);
    assert.equal(delta.profitImpactCents, 300);
  });

  test("risks flag missing information and unmatched work", () => {
    const risks = reviewRisks(
      [{ code: "unmatched_rate", message: "“Mural” has no matching rate and stays unpriced." }],
      [
        {
          changeType: "missing_quantity",
          originalDescription: null,
          newDescription: "Paint the hallway",
          quantity: null,
          unit: null,
          certainty: "needs_review",
          matchedLineKey: null,
          matchedRateName: null,
          matchReason: "No quantity",
          clarification: "Provide a quantity and a unit: sqft, lnft, or each.",
        },
      ],
    );
    assert.equal(risks.some((risk) => risk.title === "Missing quantity" && risk.severity === "high"), true);
    assert.equal(risks.some((risk) => risk.relatedItem === "Mural"), true);
  });

  test("mock provider is explicit and bedrock does not fall back", async () => {
    assert.equal(selectedProviderMode(), "mock");
    const mock = await assistWithLanguage({ scopeText: "Add closet ceiling touchup, 40 sqft", changeCount: 1, unresolvedCount: 0 });
    assert.equal(mock.ok, true);
    if (!mock.ok) return;
    assert.equal(mock.value.liveModel, false);
    assert.equal(mock.value.mode, "mock");
    assert.equal(validateLanguageAssist({ ...mock.value, liveModel: true }), null);
    const previous = process.env.BIDGAP_AGENT_PROVIDER;
    process.env.BIDGAP_AGENT_PROVIDER = "bedrock";
    const blocked = await assistWithLanguage({ scopeText: "Add closet ceiling touchup, 40 sqft", changeCount: 1, unresolvedCount: 0 });
    process.env.BIDGAP_AGENT_PROVIDER = previous;
    assert.equal(blocked.ok, false);
    if (blocked.ok) return;
    assert.equal(blocked.code, "blocked");
  });

  test("intelligence results must stay unsaved and unapproved", () => {
    assert.equal(validateIntelligenceResult({ ok: true, saved: true }), null);
  });

  test("priced additions follow the deterministic rate match", () => {
    const reconciled = reconcilePricedChanges(
      [
        {
          changeType: "unmatched",
          originalDescription: null,
          newDescription: "closet ceiling touchup",
          quantity: 40,
          unit: "sqft",
          certainty: "needs_review",
          matchedLineKey: null,
          matchedRateName: null,
          matchReason: "No saved rate matches this added work.",
          clarification: "Choose or add a rate before this line can be priced.",
        },
      ],
      [
        {
          lineKey: "",
          description: "closet ceiling touchup",
          effect: "added",
          quantity: 40,
          unit: "sqft",
          unitCostCents: 95,
          unitSellCents: 205,
          lineCostCents: 3800,
          lineSellCents: 8200,
        },
      ],
      [{ id: "ceil", taskName: "Ceiling paint", unit: "sqft", unitCostCents: 95, unitSellCents: 205 }],
    );
    assert.equal(reconciled[0]?.changeType, "added");
    assert.equal(reconciled[0]?.matchedRateName, "Ceiling paint");
  });

  test("unpriced additions stay unmatched after reconciliation", () => {
    const reconciled = reconcilePricedChanges(
      [
        {
          changeType: "added",
          originalDescription: null,
          newDescription: "specialty mural glaze",
          quantity: 12,
          unit: "sqft",
          certainty: "stated",
          matchedLineKey: null,
          matchedRateName: "Interior wall paint",
          matchReason: "Guessed",
          clarification: null,
        },
      ],
      [
        {
          lineKey: "",
          description: "specialty mural glaze",
          effect: "unpriced",
          quantity: 12,
          unit: "sqft",
          unitCostCents: null,
          unitSellCents: null,
          lineCostCents: null,
          lineSellCents: null,
        },
      ],
      [{ id: "wall", taskName: "Interior wall paint", unit: "sqft", unitCostCents: 85, unitSellCents: 170 }],
    );
    assert.equal(reconciled[0]?.changeType, "unmatched");
    assert.equal(reconciled[0]?.matchedRateName, null);
  });

  test("the server action calls beginAnalysis and ignores browser identity", () => {
    const action = readFileSync("app/actions/agent.ts", "utf8");
    const begin = readFileSync("app/lib/agent/begin.ts", "utf8");
    assert.equal(action.includes("beginAnalysis("), true);
    assert.equal(action.includes("userId"), false);
    assert.equal(action.includes("adminClient"), false);
    assert.equal(begin.includes("readSession()"), true);
    assert.equal(readFileSync("app/quote/[slug]/page.tsx", "utf8").includes("Intelligence"), false);
  });
});
