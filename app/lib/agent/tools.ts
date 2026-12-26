import type { AgentExecution } from "@/app/lib/agent/execution";
import { activeExecution } from "@/app/lib/agent/run";
import { adminClient } from "@/app/lib/admin";
import { RATE_COLUMNS } from "@/app/lib/bid-columns";
import { marginPercent } from "@/app/lib/money";
import { loadOwnedJob, type OwnedJobResult } from "@/app/lib/owned-job";
import type { LineRow, OakStreet, RateItem } from "@/app/lib/oak-street";
import { interpretScope, pricingOpsFromScope, type CurrentLine } from "@/app/lib/agent/interpret-scope";
import { parseGcMessage, type GcOp, type KnownLine } from "@/app/lib/parse-gc-message";
import { buildRows, type DiffRow } from "@/app/lib/revision-diff";

const UNITS = new Set(["sqft", "lnft", "each"]);
const LOW_MARGIN_PERCENT = 20;

export type ToolFailure = {
  ok: false;
  code: "forbidden" | "unavailable";
  message: string;
};

type Owned = { ok: true; data: OakStreet };

export type JobContext = {
  ok: true;
  projectName: string;
  clientName: string;
  revision: number;
  status: string;
  approvalStatus: string | null;
  previousRevision: number | null;
  estimateOnly: boolean;
  sellTotalCents: number | null;
  costTotalCents: number | null;
  lines: ScopeLine[];
  previousLines: ScopeLine[];
};

export type ScopeLine = {
  lineKey: string;
  description: string;
  quantity: number | string;
  unit: string;
  changeKind: string;
  unitCostCents: number | null;
  unitSellCents: number | null;
  lineCostCents: number | null;
  lineSellCents: number | null;
  matchMethod: string | null;
};

export type RateCardResult = {
  ok: true;
  items: Array<{
    id: string;
    taskName: string;
    unit: string;
    unitCostCents: number;
    unitSellCents: number;
  }>;
};

export type ComparisonResult = { ok: true; rows: DiffRow[] };

export type PriceLine = {
  lineKey: string;
  description: string;
  effect: "unchanged" | "quantity" | "added" | "removed" | "unpriced";
  quantity: number | null;
  unit: string | null;
  unitCostCents: number | null;
  unitSellCents: number | null;
  lineCostCents: number | null;
  lineSellCents: number | null;
};

export type MoneyView = {
  costCents: number | null;
  sellCents: number | null;
  profitCents: number | null;
  marginPercent: number | null;
  marginLabel: string | null;
};

export type PriceImpact = {
  ok: true;
  before: MoneyView;
  after: MoneyView;
  lines: PriceLine[];
};

export type ScopeAnalysis = {
  ok: true;
  source: "deterministic-parser";
  modelUsed: false;
  parsed: GcOp[];
  unresolved: string[];
};

export type RiskFinding = {
  code: "missing_price" | "unmatched_rate" | "low_margin" | "negative_margin" | "ambiguous_quantity" | "ambiguous_unit" | "incomplete_scope" | "unresolved_instruction";
  message: string;
};

export type RiskResult = { ok: true; findings: RiskFinding[] };

export type RevisionDraft = {
  ok: true;
  saved: false;
  approved: false;
  published: false;
  requiresHumanConfirmation: true;
  job: JobContext;
  rateCard: RateCardResult;
  comparison: ComparisonResult;
  scope: ScopeAnalysis;
  priceImpact: PriceImpact;
  risks: RiskResult;
  proposal: {
    summary: string;
    changes: GcOp[];
    note: string;
  };
};

export async function getJobContext(execution: AgentExecution): Promise<JobContext | ToolFailure> {
  const loaded = await owned(execution);
  if (!loaded.ok) return loaded;
  const job = loaded.data;
  return {
    ok: true,
    projectName: job.revision2.project_name,
    clientName: job.revision2.client_name,
    revision: job.revision2.revision,
    status: job.revision2.status,
    approvalStatus: job.revision2.approval_status ?? null,
    previousRevision: job.estimateOnly ? null : job.revision1.revision,
    estimateOnly: Boolean(job.estimateOnly),
    sellTotalCents: job.revision2.sell_total_cents,
    costTotalCents: job.revision2.cost_total_cents,
    lines: job.lines2.map(scopeLine),
    previousLines: job.estimateOnly ? [] : job.lines1.map(scopeLine),
  };
}

export async function getRateCard(execution: AgentExecution): Promise<RateCardResult | ToolFailure> {
  const loaded = await owned(execution);
  if (!loaded.ok) return loaded;
  const cardId = loaded.data.revision2.rate_card_id;
  const authorized = await authorizeRateCard(execution, cardId);
  if (!authorized.ok) return authorized;
  const items = await execution.session.client
    .from("rate_card_items")
    .select(RATE_COLUMNS)
    .eq("rate_card_id", cardId)
    .order("task_name", { ascending: true });
  if (items.error) return { ok: false, code: "unavailable", message: "The rate card could not be read." };
  return {
    ok: true,
    items: ((items.data ?? []) as RateItem[]).map((item) => ({
      id: item.id,
      taskName: item.task_name,
      unit: item.unit_label,
      unitCostCents: item.unit_cost_cents,
      unitSellCents: item.unit_sell_cents,
    })),
  };
}

export async function compareRevisions(execution: AgentExecution): Promise<ComparisonResult | ToolFailure> {
  const loaded = await owned(execution);
  if (!loaded.ok) return loaded;
  const lines1 = loaded.data.estimateOnly ? [] : loaded.data.lines1;
  return { ok: true, rows: buildRows(lines1, loaded.data.lines2) };
}

export async function calculatePriceImpact(execution: AgentExecution): Promise<PriceImpact | ToolFailure> {
  const loaded = await owned(execution);
  if (!loaded.ok) return loaded;
  const job = loaded.data;
  const authorized = await authorizeRateCard(execution, job.revision2.rate_card_id);
  if (!authorized.ok) return authorized;
  const current = job.lines2;
  const parsed = mergePricingOps(
    parseGcMessage(execution.scopeText, knownLines(job)),
    pricingOpsFromScope(execution.scopeText, knownLines(job), currentLines(current), []),
  );
  const removed = new Set(parsed.filter((op) => op.kind === "remove").map((op) => op.lineKey));
  const quantities = new Map(parsed.filter((op) => op.kind === "quantity").map((op) => [op.lineKey, op]));
  const lines: PriceLine[] = [];

  for (const line of current) {
    if (removed.has(line.line_key)) {
      lines.push(pricedLine(line, "removed", Number(line.quantity), line.unit_label));
      continue;
    }
    const change = quantities.get(line.line_key);
    if (change && change.kind === "quantity" && change.unit === line.unit_label && validQuantity(change.quantity)) {
      lines.push(repriceQuantity(line, change.quantity));
      continue;
    }
    lines.push(storedLine(line));
  }

  for (const op of parsed) {
    if (op.kind !== "add") continue;
    const added = await previewAddition(execution, job.revision2.rate_card_id, op);
    if (!("effect" in added)) return added;
    lines.push(added);
  }

  const before = sumLines(current.map(storedLine));
  const after = sumLines(lines.filter((line) => line.effect !== "removed"));
  return { ok: true, before, after, lines };
}

export async function analyzeScopeText(execution: AgentExecution): Promise<ScopeAnalysis | ToolFailure> {
  const loaded = await owned(execution);
  if (!loaded.ok) return loaded;
  const known = knownLines(loaded.data);
  const parsed = mergePricingOps(
    parseGcMessage(execution.scopeText, known),
    pricingOpsFromScope(
      execution.scopeText,
      known,
      currentLines(loaded.data.lines2),
      [],
    ),
  );
  const interpreted = interpretScope(execution.scopeText, known, currentLines(loaded.data.lines2), []);
  return {
    ok: true,
    source: "deterministic-parser",
    modelUsed: false,
    parsed,
    unresolved: uniqueLines([...unresolvedLines(execution.scopeText, known), ...interpreted.unresolved]),
  };
}

export async function evaluateBidRisks(execution: AgentExecution): Promise<RiskResult | ToolFailure> {
  const loaded = await owned(execution);
  if (!loaded.ok) return loaded;
  const authorized = await authorizeRateCard(execution, loaded.data.revision2.rate_card_id);
  if (!authorized.ok) return authorized;
  const findings: RiskFinding[] = [];
  const lines = loaded.data.lines2;
  if (lines.length === 0) {
    findings.push({ code: "incomplete_scope", message: "This revision has no scope lines." });
  }
  for (const line of lines) {
    const quantity = Number(line.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
      findings.push({ code: "ambiguous_quantity", message: `“${line.description}” has a quantity that cannot be priced.` });
    }
    if (!UNITS.has(line.unit_label)) {
      findings.push({ code: "ambiguous_unit", message: `“${line.description}” uses a unit BidGap does not price.` });
    }
    if (line.line_sell_cents === null || line.line_cost_cents === null) {
      const rate = await matchRate(execution, loaded.data.revision2.rate_card_id, line.description, line.unit_label);
      if (!rate.ok) return rate;
      findings.push(
        rate.item
          ? { code: "missing_price", message: `“${line.description}” matches a rate and is still unpriced.` }
          : { code: "unmatched_rate", message: `“${line.description}” has no matching rate and stays unpriced.` },
      );
    }
  }
  const money = sumLines(lines.map(storedLine));
  if (money.marginPercent !== null && money.marginPercent < 0) {
    findings.push({ code: "negative_margin", message: "The quoted margin is below zero." });
  } else if (money.marginPercent !== null && money.marginPercent < LOW_MARGIN_PERCENT) {
    findings.push({
      code: "low_margin",
      message: `The quoted margin is ${money.marginPercent.toFixed(1)}%, under ${LOW_MARGIN_PERCENT}%.`,
    });
  }
  for (const line of unresolvedLines(execution.scopeText, knownLines(loaded.data))) {
    findings.push({ code: "unresolved_instruction", message: `Not applied: “${line}”.` });
  }
  return { ok: true, findings };
}

export async function prepareRevisionDraft(execution: AgentExecution): Promise<RevisionDraft | ToolFailure> {
  const job = await getJobContext(execution);
  if (!job.ok) return job;
  const rateCard = await getRateCard(execution);
  if (!rateCard.ok) return rateCard;
  const comparison = await compareRevisions(execution);
  if (!comparison.ok) return comparison;
  const scope = await analyzeScopeText(execution);
  if (!scope.ok) return scope;
  const priceImpact = await calculatePriceImpact(execution);
  if (!priceImpact.ok) return priceImpact;
  const risks = await evaluateBidRisks(execution);
  if (!risks.ok) return risks;
  const changeCount = scope.parsed.length;
  return {
    ok: true,
    saved: false,
    approved: false,
    published: false,
    requiresHumanConfirmation: true,
    job,
    rateCard,
    comparison,
    scope,
    priceImpact,
    risks,
    proposal: {
      summary:
        changeCount === 0
          ? "No scope changes were parsed. Review the risks before editing this job."
          : `${changeCount} parsed scope ${changeCount === 1 ? "change is" : "changes are"} ready for review.`,
      changes: scope.parsed,
      note: "Review this draft in BidGap. It has not been saved, approved, or sent.",
    },
  };
}

async function owned(execution: AgentExecution): Promise<Owned | ToolFailure> {
  if (!activeExecution(execution)) {
    return { ok: false, code: "forbidden", message: "This analysis is not active." };
  }
  const loaded: OwnedJobResult = await loadOwnedJob(execution.session, execution.bidId);
  if (!loaded.ok) {
    if (loaded.reason === "unavailable") return { ok: false, code: "unavailable", message: "The job could not be read." };
    return { ok: false, code: "forbidden", message: "This saved bid is not on your account." };
  }
  if (loaded.data.revision2.is_demo || loaded.data.revision2.id !== execution.bidId) {
    return { ok: false, code: "forbidden", message: "This saved bid is not on your account." };
  }
  return loaded;
}

function scopeLine(line: LineRow): ScopeLine {
  return {
    lineKey: line.line_key,
    description: line.description,
    quantity: line.quantity,
    unit: line.unit_label,
    changeKind: line.change_kind,
    unitCostCents: line.unit_cost_cents,
    unitSellCents: line.unit_sell_cents,
    lineCostCents: line.line_cost_cents,
    lineSellCents: line.line_sell_cents,
    matchMethod: line.match_method,
  };
}

function currentLines(lines: LineRow[]): CurrentLine[] {
  return lines.map((line) => ({
    lineKey: line.line_key,
    description: line.description,
    quantity: line.quantity,
    unit: line.unit_label,
  }));
}

function mergePricingOps(parsed: GcOp[], interpreted: GcOp[]): GcOp[] {
  const ops = [...parsed];
  const seen = new Set(parsed.map(opKey));
  for (const op of interpreted) {
    const key = opKey(op);
    if (seen.has(key)) continue;
    seen.add(key);
    ops.push(op);
  }
  return ops;
}

function opKey(op: GcOp): string {
  if (op.kind === "add") return `add:${op.description.toLowerCase()}`;
  if (op.kind === "remove") return `remove:${op.lineKey}`;
  return `qty:${op.lineKey}`;
}

function uniqueLines(values: string[]): string[] {
  return [...new Set(values)];
}

function knownLines(job: OakStreet): KnownLine[] {
  const seen = new Map<string, KnownLine>();
  for (const line of [...job.lines1, ...job.lines2]) {
    if (!seen.has(line.line_key)) seen.set(line.line_key, { lineKey: line.line_key, description: line.description });
  }
  return [...seen.values()];
}

function unresolvedLines(text: string, known: KnownLine[]): string[] {
  const unresolved: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim();
    if (line.length < 3 || line.length > 300) continue;
    if (parseGcMessage(line, known).length === 0) unresolved.push(line);
  }
  return unresolved;
}

function storedLine(line: LineRow): PriceLine {
  const priced = line.line_cost_cents !== null && line.line_sell_cents !== null;
  return pricedLine(line, priced ? "unchanged" : "unpriced", Number(line.quantity), line.unit_label);
}

function repriceQuantity(line: LineRow, quantity: number): PriceLine {
  if (line.unit_cost_cents === null || line.unit_sell_cents === null) {
    return {
      lineKey: line.line_key,
      description: line.description,
      effect: "unpriced",
      quantity,
      unit: line.unit_label,
      unitCostCents: null,
      unitSellCents: null,
      lineCostCents: null,
      lineSellCents: null,
    };
  }
  return {
    lineKey: line.line_key,
    description: line.description,
    effect: "quantity",
    quantity,
    unit: line.unit_label,
    unitCostCents: line.unit_cost_cents,
    unitSellCents: line.unit_sell_cents,
    lineCostCents: lineAmount(quantity, line.unit_cost_cents),
    lineSellCents: lineAmount(quantity, line.unit_sell_cents),
  };
}

function pricedLine(line: LineRow, effect: PriceLine["effect"], quantity: number, unit: string): PriceLine {
  return {
    lineKey: line.line_key,
    description: line.description,
    effect,
    quantity: Number.isFinite(quantity) ? quantity : null,
    unit,
    unitCostCents: line.unit_cost_cents,
    unitSellCents: line.unit_sell_cents,
    lineCostCents: line.line_cost_cents,
    lineSellCents: line.line_sell_cents,
  };
}

async function previewAddition(
  execution: AgentExecution,
  cardId: string,
  op: Extract<GcOp, { kind: "add" }>,
): Promise<PriceLine | ToolFailure> {
  if (!validQuantity(op.quantity) || !UNITS.has(op.unit)) {
    return blankAdd(op, "unpriced");
  }
  const rate = await matchRate(execution, cardId, op.description, op.unit);
  if (!rate.ok) return rate;
  if (!rate.item || rate.item.unit_label !== op.unit || !reliableRateMatch(op.description, rate.item.task_name)) {
    return blankAdd(op, "unpriced");
  }
  return {
    lineKey: "",
    description: op.description,
    effect: "added",
    quantity: op.quantity,
    unit: op.unit,
    unitCostCents: rate.item.unit_cost_cents,
    unitSellCents: rate.item.unit_sell_cents,
    lineCostCents: lineAmount(op.quantity, rate.item.unit_cost_cents),
    lineSellCents: lineAmount(op.quantity, rate.item.unit_sell_cents),
  };
}

function blankAdd(op: Extract<GcOp, { kind: "add" }>, effect: "unpriced"): PriceLine {
  return {
    lineKey: "",
    description: op.description,
    effect,
    quantity: op.quantity,
    unit: op.unit,
    unitCostCents: null,
    unitSellCents: null,
    lineCostCents: null,
    lineSellCents: null,
  };
}

function sumLines(lines: PriceLine[]): MoneyView {
  if (lines.some((line) => line.lineCostCents === null || line.lineSellCents === null)) {
    return { costCents: null, sellCents: null, profitCents: null, marginPercent: null, marginLabel: null };
  }
  const cost = lines.reduce((sum, line) => sum + (line.lineCostCents ?? 0), 0);
  const sell = lines.reduce((sum, line) => sum + (line.lineSellCents ?? 0), 0);
  const profit = sell - cost;
  const margin = sell > 0 ? (profit / sell) * 100 : null;
  return {
    costCents: cost,
    sellCents: sell,
    profitCents: profit,
    marginPercent: margin,
    marginLabel: margin === null ? null : marginPercent(cost, sell),
  };
}

function lineAmount(quantity: number, unitCents: number): number {
  return Math.round(quantity * unitCents);
}

function reliableRateMatch(phrase: string, taskName: string): boolean {
  const left = normalizeRate(phrase);
  const right = normalizeRate(taskName);
  if (!left || !right) return false;
  if (left === right || left.includes(right) || right.includes(left)) return true;
  const generic = new Set(["paint", "painting", "wall", "walls", "work", "area", "same", "finish", "interior"]);
  const words = [...new Set(left.split(" ").filter((word) => word.length >= 4 && !generic.has(word)))];
  const rateWords = new Set(right.split(" ").filter((word) => word.length >= 4 && !generic.has(word)));
  return words.some((word) => rateWords.has(word));
}

function normalizeRate(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function validQuantity(quantity: number): boolean {
  return Number.isFinite(quantity) && quantity > 0 && quantity <= 100000;
}

async function authorizeRateCard(execution: AgentExecution, cardId: string): Promise<{ ok: true } | ToolFailure> {
  if (!activeExecution(execution)) {
    return { ok: false, code: "forbidden", message: "This analysis is not active." };
  }
  const card = await execution.session.client.from("rate_cards").select("id,owner_id,is_demo").eq("id", cardId).maybeSingle();
  if (card.error) return { ok: false, code: "unavailable", message: "The rate card could not be read." };
  const row = card.data as { id?: string; owner_id?: string | null; is_demo?: boolean } | null;
  if (!row || row.is_demo || row.owner_id !== execution.session.userId) {
    return { ok: false, code: "forbidden", message: "This rate card is not on your account." };
  }
  return { ok: true };
}

async function matchRate(
  execution: AgentExecution,
  cardId: string,
  phrase: string,
  unit?: string,
): Promise<{ ok: true; item: RateItem | null } | ToolFailure> {
  const authorized = await authorizeRateCard(execution, cardId);
  if (!authorized.ok) return authorized;
  const matched = await adminClient().rpc("match_scope_line", unit ? { card_id: cardId, phrase, unit } : { card_id: cardId, phrase });
  if (matched.error) return { ok: true, item: null };
  const rows = Array.isArray(matched.data) ? matched.data : matched.data ? [matched.data] : [];
  const hit = rows[0] as { rate_card_item_id?: string } | undefined;
  if (!hit?.rate_card_item_id) return { ok: true, item: null };
  const item = await execution.session.client
    .from("rate_card_items")
    .select(RATE_COLUMNS)
    .eq("id", hit.rate_card_item_id)
    .eq("rate_card_id", cardId)
    .maybeSingle();
  if (item.error) return { ok: false, code: "unavailable", message: "The rate card could not be read." };
  const first = (item.data as RateItem | null) ?? null;
  if (!unit) return { ok: true, item: first };
  if (first && first.unit_label === unit && reliableRateMatch(phrase, first.task_name)) {
    return { ok: true, item: first };
  }
  return bestSameUnitRate(execution, cardId, phrase, unit);
}

async function bestSameUnitRate(
  execution: AgentExecution,
  cardId: string,
  phrase: string,
  unit: string,
): Promise<{ ok: true; item: RateItem | null } | ToolFailure> {
  const items = await execution.session.client
    .from("rate_card_items")
    .select(RATE_COLUMNS)
    .eq("rate_card_id", cardId)
    .eq("unit_label", unit);
  if (items.error) return { ok: false, code: "unavailable", message: "The rate card could not be read." };
  let winner: RateItem | null = null;
  let best = 0;
  for (const row of (items.data ?? []) as RateItem[]) {
    if (!reliableRateMatch(phrase, row.task_name)) continue;
    const score = sameUnitScore(phrase, row.task_name);
    if (score > best) {
      best = score;
      winner = row;
    }
  }
  return { ok: true, item: winner };
}

function sameUnitScore(phrase: string, taskName: string): number {
  const left = normalizeRate(phrase);
  const right = normalizeRate(taskName);
  if (!left || !right) return 0;
  if (left === right) return 100;
  if (left.includes(right) || right.includes(left)) return 80;
  return 10;
}
