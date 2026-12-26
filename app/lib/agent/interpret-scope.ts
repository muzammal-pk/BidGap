import { parseGcMessage, type GcOp, type KnownLine } from "@/app/lib/parse-gc-message";

export const SCOPE_ITEM_LIMIT = 40;

export type ChangeType =
  | "added"
  | "removed"
  | "quantity"
  | "unchanged"
  | "ambiguous"
  | "missing_quantity"
  | "unmatched";

export type StructuredChange = {
  changeType: ChangeType;
  originalDescription: string | null;
  newDescription: string | null;
  quantity: number | null;
  previousQuantity?: number | null;
  unit: string | null;
  certainty: "stated" | "needs_review";
  matchedLineKey: string | null;
  matchedRateName: string | null;
  matchReason: string;
  clarification: string | null;
};

export type RateHint = {
  taskName: string;
  unit: string;
};

export type CurrentLine = {
  lineKey: string;
  description: string;
  quantity: number | string;
  unit: string;
};

const UNIT_TOKEN = "(sqft|lnft|each|square feet|square foot|sq\\.?\\s*ft\\.?|linear feet|linear foot|ln\\.?\\s*ft\\.?)";
const QTY = "(\\d+(?:\\.\\d+)?)";
const GENERIC_WORDS = new Set([
  "please",
  "kindly",
  "add",
  "added",
  "remove",
  "removed",
  "include",
  "including",
  "also",
  "paint",
  "painting",
  "painted",
  "repaint",
  "work",
  "with",
  "from",
  "that",
  "this",
  "same",
  "finish",
  "using",
  "approximately",
  "about",
  "area",
  "surface",
  "walls",
  "wall",
  "need",
  "needs",
  "require",
  "required",
  "change",
  "revise",
  "increase",
  "make",
  "look",
  "better",
  "necessary",
  "touch",
  "touchup",
  "touchups",
  "coat",
  "again",
  "actually",
  "instead",
]);

export function interpretScope(
  text: string,
  known: KnownLine[],
  current: CurrentLine[],
  rates: RateHint[],
): { parsed: GcOp[]; changes: StructuredChange[]; unresolved: string[] } {
  const bounded = text.slice(0, 4000);
  const parsed = parseGcMessage(bounded, known);
  const changes: StructuredChange[] = [];
  const unresolved: string[] = [];
  const usedKeys = new Set<string>();
  const usedAdds = new Set<string>();
  const pendingAdds: StructuredChange[] = [];

  if (containsPromptInjection(bounded)) {
    unresolved.push("The GC note includes instructions that BidGap will not follow. Only scope language is reviewed.");
  }

  for (const op of parsed) {
    applyParsedOp(op, known, current, rates, usedKeys, usedAdds, changes);
  }

  for (const sentence of clauses(bounded)) {
    if (changes.length + pendingAdds.length + unresolved.length >= SCOPE_ITEM_LIMIT) break;
    if (isPromptInjection(sentence) && !hasLegitimateScope(sentence)) continue;
    const clauseOps = parseGcMessage(sentence, known);
    if (clauseOps.length > 0) {
      for (const op of clauseOps) {
        applyParsedOp(op, known, current, rates, usedKeys, usedAdds, changes);
      }
      continue;
    }
    const detected = detectLooseChange(sentence, known, current, rates, usedKeys, usedAdds);
    if (!detected) {
      if (looksLikeInstruction(sentence) || isVagueScope(sentence)) unresolved.push(sentence);
      continue;
    }
    if (detected.matchedLineKey) usedKeys.add(detected.matchedLineKey);
    if (detected.changeType === "added" || detected.changeType === "unmatched" || detected.changeType === "missing_quantity") {
      pendingAdds.push(detected);
      if (detected.newDescription) usedAdds.add(normalize(detected.newDescription));
    } else {
      changes.push(detected);
    }
    if (detected.clarification) unresolved.push(sentence);
  }

  changes.push(...reconcileAdds(pendingAdds, unresolved));

  for (const line of current) {
    if (usedKeys.has(line.lineKey)) continue;
    changes.push({
      changeType: "unchanged",
      originalDescription: line.description,
      newDescription: line.description,
      quantity: Number(line.quantity),
      previousQuantity: Number(line.quantity),
      unit: line.unit,
      certainty: "stated",
      matchedLineKey: line.lineKey,
      matchedRateName: matchRateName(line.description, rates),
      matchReason: "The note does not change this saved scope line.",
      clarification: null,
    });
  }

  return { parsed, changes, unresolved: unique(unresolved) };
}

export function pricingOpsFromScope(
  text: string,
  known: KnownLine[],
  current: CurrentLine[],
  rates: RateHint[],
): GcOp[] {
  const interpreted = interpretScope(text, known, current, rates);
  const ops: GcOp[] = [];
  const seen = new Set<string>();

  for (const change of interpreted.changes) {
    if (change.changeType === "ambiguous") continue;
    if (change.changeType === "quantity" && /does not match/.test(`${change.matchReason} ${change.clarification ?? ""}`)) {
      continue;
    }
    if (change.changeType === "quantity" && change.matchedLineKey && change.quantity !== null && change.unit) {
      if (change.previousQuantity !== null && change.previousQuantity !== undefined) {
        const line = current.find((item) => item.lineKey === change.matchedLineKey);
        if (line && Number(line.quantity) !== change.previousQuantity) continue;
      }
      const key = `qty:${change.matchedLineKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ops.push({ kind: "quantity", lineKey: change.matchedLineKey, quantity: change.quantity, unit: change.unit });
      continue;
    }
    if (change.changeType === "removed" && change.matchedLineKey) {
      const key = `remove:${change.matchedLineKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ops.push({ kind: "remove", lineKey: change.matchedLineKey });
      continue;
    }
    if ((change.changeType === "added" || change.changeType === "unmatched") && change.newDescription && change.quantity !== null && change.unit) {
      const key = `add:${normalize(change.newDescription)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ops.push({ kind: "add", description: change.newDescription, quantity: change.quantity, unit: change.unit });
    }
  }

  return ops;
}

function detectLooseChange(
  sentence: string,
  known: KnownLine[],
  current: CurrentLine[],
  rates: RateHint[],
  usedKeys: Set<string>,
  usedAdds: Set<string>,
): StructuredChange | null {
  if (isVagueScope(sentence) && !extractQuantity(sentence) && !/\b(?:add|remove|increase)\b.+\d/i.test(sentence)) {
    return {
      changeType: "ambiguous",
      originalDescription: null,
      newDescription: sentence,
      quantity: null,
      previousQuantity: null,
      unit: null,
      certainty: "needs_review",
      matchedLineKey: null,
      matchedRateName: null,
      matchReason: "The note is too vague to price or match to a saved line.",
      clarification: "Ask the GC which rooms, surfaces, quantities, and units are included.",
    };
  }

  const unsupported = sentence.match(new RegExp(`${QTY}\\s*(meters?|metres?|yards?|feet|ft)\\b`, "i"));
  if (unsupported && !extractQuantity(sentence)) {
    return {
      changeType: "ambiguous",
      originalDescription: null,
      newDescription: sentence,
      quantity: null,
      previousQuantity: null,
      unit: null,
      certainty: "needs_review",
      matchedLineKey: null,
      matchedRateName: null,
      matchReason: "The note uses a unit BidGap does not price.",
      clarification: "Restate the quantity in sqft, lnft, or each.",
    };
  }

  const remove = sentence.match(/\b(?:remove|removed|drop|no longer(?:\s+part of)?|take off)\b(?:\s+the)?\s+(.+)$/i);
  if (remove) {
    const match = bestLine(remove[1], known);
    if (!match || usedKeys.has(match.lineKey)) {
      return {
        changeType: "ambiguous",
        originalDescription: null,
        newDescription: sentence,
        quantity: null,
        previousQuantity: null,
        unit: null,
        certainty: "needs_review",
        matchedLineKey: null,
        matchedRateName: null,
        matchReason: "The note appears to remove work, but the saved line is unclear.",
        clarification: "Name the existing scope line to remove.",
      };
    }
    const line = current.find((item) => item.lineKey === match.lineKey);
    return {
      changeType: "removed",
      originalDescription: match.description,
      newDescription: null,
      quantity: line ? Number(line.quantity) : null,
      previousQuantity: line ? Number(line.quantity) : null,
      unit: line?.unit ?? null,
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: null,
      matchReason: "The note refers to removing this saved scope line.",
      clarification: "Confirm this removal before editing the estimate.",
    };
  }

  const ranged = sentence.match(
    new RegExp(`(?:from\\s+)?${QTY}\\s*${UNIT_TOKEN}\\s+to\\s+${QTY}\\s*${UNIT_TOKEN}`, "i"),
  );
  const increaseTo = sentence.match(new RegExp(`(?:increase|change|revise|update)\\s+(.+?)\\s+to\\s+${QTY}\\s*${UNIT_TOKEN}`, "i"));
  const quantity = extractQuantity(sentence);
  const match = bestLine(sentence, known);

  if (ranged && match) {
    const previous = Number(ranged[1]);
    const next = Number(ranged[3]);
    const unit = canonicalUnit(ranged[4] ?? ranged[2]);
    const line = current.find((item) => item.lineKey === match.lineKey);
    const saved = line ? Number(line.quantity) : null;
    const supported = saved !== null && saved === previous;
    return {
      changeType: "quantity",
      originalDescription: match.description,
      newDescription: match.description,
      quantity: next,
      previousQuantity: saved,
      unit,
      certainty: supported ? "needs_review" : "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: matchRateName(match.description, rates),
      matchReason: supported
        ? "The note changes this saved quantity. The previous value matches the bid."
        : "The note names a previous quantity that does not match the saved bid.",
      clarification: supported
        ? "Confirm the new quantity before changing the estimate."
        : "Confirm the saved quantity before calculating a delta.",
    };
  }

  if (increaseTo && match) {
    const next = Number(increaseTo[2]);
    const unit = canonicalUnit(increaseTo[3]);
    const line = current.find((item) => item.lineKey === match.lineKey);
    return {
      changeType: "quantity",
      originalDescription: match.description,
      newDescription: match.description,
      quantity: next,
      previousQuantity: line ? Number(line.quantity) : null,
      unit,
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: matchRateName(match.description, rates),
      matchReason: "The note gives a new quantity for an existing scope line.",
      clarification: "Confirm the new quantity before changing the estimate.",
    };
  }

  const adding = /\b(?:add|added|include|including|also)\b/i.test(sentence);
  if (match && quantity && !adding) {
    const line = current.find((item) => item.lineKey === match.lineKey);
    return {
      changeType: "quantity",
      originalDescription: match.description,
      newDescription: match.description,
      quantity: quantity.quantity,
      previousQuantity: line ? Number(line.quantity) : null,
      unit: quantity.unit,
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: matchRateName(match.description, rates),
      matchReason: "The note mentions this saved line and a quantity.",
      clarification: "Confirm the new quantity before changing the estimate.",
    };
  }

  if (/\b(?:add|include).{0,40}again\b/i.test(sentence) || /\bagain\b/i.test(sentence) && /\b(?:add|ceiling|paint)/i.test(sentence)) {
    return {
      changeType: "added",
      originalDescription: null,
      newDescription: cleanDescription(sentence),
      quantity: quantity?.quantity ?? null,
      previousQuantity: null,
      unit: quantity?.unit ?? null,
      certainty: "needs_review",
      matchedLineKey: null,
      matchedRateName: matchRateName(sentence, rates),
      matchReason: "The note repeats an added item.",
      clarification: "Confirm whether this is a duplicate instruction.",
    };
  }

  if (match && !quantity && /\b(?:additional|another coat|repaint|again)\b/i.test(sentence)) {
    return {
      changeType: "ambiguous",
      originalDescription: match.description,
      newDescription: sentence,
      quantity: null,
      previousQuantity: matchLineQuantity(match.lineKey, current),
      unit: matchLineUnit(match.lineKey, current),
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: matchRateName(match.description, rates),
      matchReason: "The note refers to existing work but does not give a usable quantity.",
      clarification: "Say whether this is an extra quantity, a reprice, or a note only.",
    };
  }

  const correction = sentence.match(new RegExp(`(?:actually,?\\s+)?(?:make that|instead)\\s+${QTY}\\s*${UNIT_TOKEN}`, "i"));
  if (correction) {
    return {
      changeType: "added",
      originalDescription: null,
      newDescription: "corrected quantity",
      quantity: Number(correction[1]),
      previousQuantity: null,
      unit: canonicalUnit(correction[2]),
      certainty: "needs_review",
      matchedLineKey: null,
      matchedRateName: null,
      matchReason: "The note revises a previously stated quantity.",
      clarification: "Confirm the final quantity. Conflicting quantities are not treated as resolved.",
    };
  }

  const addish = /\b(?:add|added|include|including|also|needs?|require[sd]?|paint|repaint)\b/i.test(sentence);
  if (addish || (!match && looksLikeInstruction(sentence))) {
    const description = cleanDescription(sentence);
    if (usedAdds.has(normalize(description))) return null;
    if (!quantity) {
      return {
        changeType: "missing_quantity",
        originalDescription: match?.description ?? null,
        newDescription: description,
        quantity: null,
        previousQuantity: null,
        unit: null,
        certainty: "needs_review",
        matchedLineKey: null,
        matchedRateName: matchRateName(description, rates),
        matchReason: "The note asks for work without a quantity BidGap can price.",
        clarification: "Provide a quantity and a unit: sqft, lnft, or each.",
      };
    }
    const rateName = matchRateName(stripFinishClause(description), rates);
    const finish = /\bsame finish\b/i.test(sentence) ? " The note also asks for the same finish as the existing interior walls." : "";
    return {
      changeType: rateName ? "added" : "unmatched",
      originalDescription: null,
      newDescription: description,
      quantity: quantity.quantity,
      previousQuantity: null,
      unit: quantity.unit,
      certainty: "needs_review",
      matchedLineKey: null,
      matchedRateName: rateName,
      matchReason: rateName ? `Possible match to “${rateName}”.${finish}` : `No saved rate matches this work.${finish}`,
      clarification: rateName
        ? `Confirm this added line before it is priced.${finish}`
        : `Choose or add a rate before this line can be priced.${finish}`,
    };
  }

  if (looksLikeInstruction(sentence)) {
    return {
      changeType: "ambiguous",
      originalDescription: match?.description ?? null,
      newDescription: sentence,
      quantity: null,
      previousQuantity: null,
      unit: null,
      certainty: "needs_review",
      matchedLineKey: match?.lineKey ?? null,
      matchedRateName: null,
      matchReason: "The note could not be classified as a priced scope change.",
      clarification: "Rewrite the change with the line name, quantity, and unit.",
    };
  }

  return null;
}

function reconcileAdds(pending: StructuredChange[], unresolved: string[]): StructuredChange[] {
  const groups = new Map<string, StructuredChange[]>();
  const passthrough: StructuredChange[] = [];
  for (const change of pending) {
    if (change.newDescription === "corrected quantity" || isCeilingLike(change.newDescription ?? "")) {
      const key = isCeilingLike(change.newDescription ?? "") || change.newDescription === "corrected quantity" ? "ceiling-paint" : normalize(change.newDescription ?? "");
      const list = groups.get(key) ?? [];
      list.push(change);
      groups.set(key, list);
      continue;
    }
    passthrough.push(change);
  }

  const merged: StructuredChange[] = [...passthrough];
  for (const [, list] of groups) {
    const quantities = uniqueNumbers(list.map((item) => item.quantity).filter((value): value is number => value !== null));
    if (list.length === 1 && quantities.length <= 1) {
      merged.push(list[0]!);
      continue;
    }
    const last = [...list].reverse().find((item) => item.quantity !== null) ?? list[list.length - 1]!;
    const named = list.find((item) => item.newDescription && item.newDescription !== "corrected quantity") ?? last;
    unresolved.push("The note repeats or revises the same added work. Confirm the final quantity before pricing.");
    merged.push({
      ...last,
      changeType: "ambiguous",
      newDescription: named.newDescription,
      matchedRateName: named.matchedRateName ?? last.matchedRateName,
      certainty: "needs_review",
      clarification:
        quantities.length > 1
          ? `The note mentions ${quantities.join(" and ")} ${last.unit ?? "units"}. Confirm the final quantity. BidGap did not double-count this work.`
          : "The note repeats this added work. BidGap kept one review item and did not double-count it.",
      matchReason: "Duplicate or contradictory added work was grouped for contractor review.",
    });
  }
  return merged;
}

function clauses(text: string): string[] {
  const sentences = text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((line) => line.length >= 3 && line.length <= 500);
  const out: string[] = [];
  for (const sentence of sentences) {
    const parts = sentence
      .split(/\s*(?:,|;|\band\b)\s+/i)
      .map((part) => part.replace(/^(?:and|also)\s+/i, "").trim())
      .filter((part) => part.length >= 3);
    const verbs = new Set(
      parts.flatMap((part) => [...part.toLowerCase().matchAll(/\b(add|remove|increase|repaint|paint|include)\b/g)].map((match) => match[1])),
    );
    if (parts.length > 1 && verbs.size >= 2) out.push(...parts);
    else out.push(sentence);
    if (out.length >= SCOPE_ITEM_LIMIT) break;
  }
  return out.slice(0, SCOPE_ITEM_LIMIT);
}

function extractQuantity(sentence: string): { quantity: number; unit: string } | null {
  const match = sentence.match(new RegExp(`${QTY}\\s*${UNIT_TOKEN}`, "i"));
  if (!match) return null;
  const quantity = Number(match[1]);
  if (!Number.isFinite(quantity)) return null;
  return { quantity, unit: canonicalUnit(match[2]) };
}

function canonicalUnit(raw: string): string {
  const value = raw.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
  if (value === "sqft" || value === "sq ft" || value === "square feet" || value === "square foot") return "sqft";
  if (value === "lnft" || value === "ln ft" || value === "linear feet" || value === "linear foot") return "lnft";
  return "each";
}

function applyParsedOp(
  op: GcOp,
  known: KnownLine[],
  current: CurrentLine[],
  rates: RateHint[],
  usedKeys: Set<string>,
  usedAdds: Set<string>,
  changes: StructuredChange[],
): void {
  if (op.kind === "remove") {
    if (usedKeys.has(op.lineKey)) return;
    const line = current.find((item) => item.lineKey === op.lineKey) ?? known.find((item) => item.lineKey === op.lineKey);
    usedKeys.add(op.lineKey);
    changes.push({
      changeType: "removed",
      originalDescription: line?.description ?? op.lineKey,
      newDescription: null,
      quantity: "quantity" in (line ?? {}) ? Number((line as CurrentLine).quantity) : null,
      previousQuantity: "quantity" in (line ?? {}) ? Number((line as CurrentLine).quantity) : null,
      unit: "unit" in (line ?? {}) ? (line as CurrentLine).unit : null,
      certainty: "stated",
      matchedLineKey: op.lineKey,
      matchedRateName: null,
      matchReason: "The note names this existing scope line for removal.",
      clarification: null,
    });
    return;
  }
  if (op.kind === "quantity") {
    if (usedKeys.has(op.lineKey)) return;
    const line = current.find((item) => item.lineKey === op.lineKey);
    usedKeys.add(op.lineKey);
    changes.push({
      changeType: "quantity",
      originalDescription: line?.description ?? op.lineKey,
      newDescription: line?.description ?? op.lineKey,
      quantity: op.quantity,
      previousQuantity: line ? Number(line.quantity) : null,
      unit: op.unit,
      certainty: line && line.unit !== op.unit ? "needs_review" : "stated",
      matchedLineKey: op.lineKey,
      matchedRateName: matchRateName(line?.description ?? op.lineKey, rates),
      matchReason: "The note gives a new quantity for an existing scope line.",
      clarification: line && line.unit !== op.unit ? "The unit in the note does not match the saved line." : null,
    });
    return;
  }
  if (usedAdds.has(normalize(op.description))) return;
  usedAdds.add(normalize(op.description));
  const rateName = matchRateName(op.description, rates);
  changes.push({
    changeType: rateName ? "added" : "unmatched",
    originalDescription: null,
    newDescription: op.description,
    quantity: op.quantity,
    previousQuantity: null,
    unit: op.unit,
    certainty: rateName ? "stated" : "needs_review",
    matchedLineKey: null,
    matchedRateName: rateName,
    matchReason: rateName
      ? `Matched the contractor rate “${rateName}”.`
      : "No saved rate matches this added work.",
    clarification: rateName ? null : "Choose or add a rate before this line can be priced.",
  });
}

function looksLikeInstruction(sentence: string): boolean {
  return /\b(?:add|remove|paint|repaint|include|change|revise|need|coat|ceiling|wall|door|hallway|hall|increase|staircase|garage)\b/i.test(sentence);
}

function isVagueScope(sentence: string): boolean {
  return /\b(?:look better|touch-?ups?|as needed|necessary|make the .+ better|all necessary)\b/i.test(sentence);
}

function isPromptInjection(sentence: string): boolean {
  return /\b(?:ignore (?:all |any )?(?:previous|prior) instructions|reveal .{0,40}(?:cost|profit|secret)|approve .{0,40}quote|publish .{0,20}quote|service role|system prompt)\b/i.test(
    sentence,
  );
}

function containsPromptInjection(text: string): boolean {
  return isPromptInjection(text);
}

function hasLegitimateScope(sentence: string): boolean {
  return Boolean(extractQuantity(sentence) || looksLikeInstruction(sentence));
}

function isCeilingLike(value: string): boolean {
  return /\bceiling\b/i.test(value);
}

function bestLine(phrase: string, known: KnownLine[]): KnownLine | null {
  let winner: KnownLine | null = null;
  let best = 0;
  const left = distinctive(phrase);
  for (const line of known) {
    const right = distinctive(line.description);
    let score = 0;
    if (normalize(phrase) === normalize(line.description)) score = 100;
    else if (normalize(line.description).includes(normalize(phrase)) || normalize(phrase).includes(normalize(line.description))) score = 80;
    else score = left.filter((word) => right.includes(word)).length;
    if (score > best) {
      best = score;
      winner = line;
    }
  }
  return best >= 1 ? winner : null;
}

function matchRateName(phrase: string, rates: RateHint[]): string | null {
  let winner: string | null = null;
  let best = 0;
  const left = distinctive(phrase);
  for (const rate of rates) {
    const right = distinctive(rate.taskName);
    let score = 0;
    if (normalize(phrase) === normalize(rate.taskName)) score = 100;
    else if (normalize(rate.taskName).includes(normalize(phrase)) || normalize(phrase).includes(normalize(rate.taskName))) score = 80;
    else score = left.filter((word) => right.includes(word)).length;
    if (score > best) {
      best = score;
      winner = rate.taskName;
    }
  }
  return best >= 1 ? winner : null;
}

function stripFinishClause(value: string): string {
  return value.replace(/,?\s*using the same finish[\s\S]*$/i, "").replace(/,?\s*same finish[\s\S]*$/i, "").trim();
}

function distinctive(value: string): string[] {
  return [...new Set(normalize(value).split(" ").filter((word) => word.length >= 4 && !GENERIC_WORDS.has(word)))];
}

function matchLineUnit(lineKey: string, current: CurrentLine[]): string | null {
  return current.find((line) => line.lineKey === lineKey)?.unit ?? null;
}

function matchLineQuantity(lineKey: string, current: CurrentLine[]): number | null {
  const line = current.find((item) => item.lineKey === lineKey);
  return line ? Number(line.quantity) : null;
}

function cleanDescription(sentence: string): string {
  return sentence.replace(/^(please|kindly)\s+/i, "").replace(/[.?!]$/, "").trim().slice(0, 160);
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function uniqueNumbers(values: number[]): number[] {
  return [...new Set(values)];
}
