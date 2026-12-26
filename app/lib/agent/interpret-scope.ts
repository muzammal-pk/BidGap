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

const UNIT = "(sqft|lnft|each)";
const QTY = "(\\d+(?:\\.\\d+)?)";

export function interpretScope(
  text: string,
  known: KnownLine[],
  current: CurrentLine[],
  rates: RateHint[],
): { parsed: GcOp[]; changes: StructuredChange[]; unresolved: string[] } {
  const parsed = parseGcMessage(text, known);
  const changes: StructuredChange[] = [];
  const unresolved: string[] = [];
  const usedKeys = new Set<string>();
  const usedAdds = new Set<string>();

  for (const op of parsed) {
    if (op.kind === "remove") {
      const line = current.find((item) => item.lineKey === op.lineKey) ?? known.find((item) => item.lineKey === op.lineKey);
      usedKeys.add(op.lineKey);
      changes.push({
        changeType: "removed",
        originalDescription: line?.description ?? op.lineKey,
        newDescription: null,
        quantity: "quantity" in (line ?? {}) ? Number((line as CurrentLine).quantity) : null,
        unit: "unit" in (line ?? {}) ? (line as CurrentLine).unit : null,
        certainty: "stated",
        matchedLineKey: op.lineKey,
        matchedRateName: null,
        matchReason: "The note names this existing scope line for removal.",
        clarification: null,
      });
      continue;
    }
    if (op.kind === "quantity") {
      const line = current.find((item) => item.lineKey === op.lineKey);
      usedKeys.add(op.lineKey);
      changes.push({
        changeType: "quantity",
        originalDescription: line?.description ?? op.lineKey,
        newDescription: line?.description ?? op.lineKey,
        quantity: op.quantity,
        unit: op.unit,
        certainty: line && line.unit !== op.unit ? "needs_review" : "stated",
        matchedLineKey: op.lineKey,
        matchedRateName: matchRateName(line?.description ?? op.lineKey, rates),
        matchReason: "The note gives a new quantity for an existing scope line.",
        clarification: line && line.unit !== op.unit ? "The unit in the note does not match the saved line." : null,
      });
      continue;
    }
    usedAdds.add(normalize(op.description));
    const rateName = matchRateName(op.description, rates);
    changes.push({
      changeType: rateName ? "added" : "unmatched",
      originalDescription: null,
      newDescription: op.description,
      quantity: op.quantity,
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

  for (const sentence of sentences(text)) {
    if (changes.length + unresolved.length >= SCOPE_ITEM_LIMIT) break;
    if (parseGcMessage(sentence, known).length > 0) continue;
    const detected = detectLooseChange(sentence, known, current, rates, usedKeys, usedAdds);
    if (!detected) {
      if (looksLikeInstruction(sentence)) unresolved.push(sentence);
      continue;
    }
    if (detected.matchedLineKey) usedKeys.add(detected.matchedLineKey);
    if (detected.newDescription) usedAdds.add(normalize(detected.newDescription));
    changes.push(detected);
    if (detected.clarification) unresolved.push(sentence);
  }

  for (const line of current) {
    if (usedKeys.has(line.lineKey)) continue;
    changes.push({
      changeType: "unchanged",
      originalDescription: line.description,
      newDescription: line.description,
      quantity: Number(line.quantity),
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

function detectLooseChange(
  sentence: string,
  known: KnownLine[],
  current: CurrentLine[],
  rates: RateHint[],
  usedKeys: Set<string>,
  usedAdds: Set<string>,
): StructuredChange | null {
  const remove = sentence.match(/\b(?:remove|removed|drop|no longer(?:\s+part of)?|take off)\b(?:\s+the)?\s+(.+)$/i);
  if (remove) {
    const match = bestLine(remove[1], known);
    if (!match || usedKeys.has(match.lineKey)) {
      return {
        changeType: "ambiguous",
        originalDescription: null,
        newDescription: sentence,
        quantity: null,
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
      unit: line?.unit ?? null,
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: null,
      matchReason: "The note refers to removing this saved scope line.",
      clarification: "Confirm this removal before editing the estimate.",
    };
  }

  const quantity = sentence.match(new RegExp(`${QTY}\\s*${UNIT}`, "i"));
  const addish = /\b(?:add|added|include|including|also|needs?|require[sd]?)\b/i.test(sentence);
  const match = bestLine(sentence, known);

  if (match && quantity) {
    return {
      changeType: "quantity",
      originalDescription: match.description,
      newDescription: match.description,
      quantity: Number(quantity[1]),
      unit: quantity[2].toLowerCase(),
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: matchRateName(match.description, rates),
      matchReason: "The note mentions this saved line and a quantity.",
      clarification: "Confirm the new quantity before changing the estimate.",
    };
  }

  if (match && !quantity && /\b(?:additional|another coat|repaint|again)\b/i.test(sentence)) {
    return {
      changeType: "ambiguous",
      originalDescription: match.description,
      newDescription: sentence,
      quantity: null,
      unit: matchLineUnit(match.lineKey, current),
      certainty: "needs_review",
      matchedLineKey: match.lineKey,
      matchedRateName: matchRateName(match.description, rates),
      matchReason: "The note refers to existing work but does not give a usable quantity.",
      clarification: "Say whether this is an extra quantity, a reprice, or a note only.",
    };
  }

  if (addish || (!match && looksLikeInstruction(sentence))) {
    const description = cleanDescription(sentence);
    if (usedAdds.has(normalize(description))) return null;
    if (!quantity) {
      return {
        changeType: "missing_quantity",
        originalDescription: match?.description ?? null,
        newDescription: description,
        quantity: null,
        unit: null,
        certainty: "needs_review",
        matchedLineKey: match?.lineKey ?? null,
        matchedRateName: matchRateName(description, rates),
        matchReason: "The note asks for work without a quantity BidGap can price.",
        clarification: "Provide a quantity and a unit: sqft, lnft, or each.",
      };
    }
    const rateName = matchRateName(description, rates);
    return {
      changeType: rateName ? "added" : "unmatched",
      originalDescription: null,
      newDescription: description,
      quantity: Number(quantity[1]),
      unit: quantity[2].toLowerCase(),
      certainty: "needs_review",
      matchedLineKey: null,
      matchedRateName: rateName,
      matchReason: rateName ? `Possible match to “${rateName}”.` : "No saved rate matches this work.",
      clarification: "Confirm this added line before it is priced.",
    };
  }

  if (looksLikeInstruction(sentence)) {
    return {
      changeType: "ambiguous",
      originalDescription: match?.description ?? null,
      newDescription: sentence,
      quantity: null,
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

function sentences(text: string): string[] {
  return text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((line) => line.length >= 3 && line.length <= 300)
    .slice(0, SCOPE_ITEM_LIMIT);
}

function looksLikeInstruction(sentence: string): boolean {
  return /\b(?:add|remove|paint|repaint|include|change|revise|need|coat|ceiling|wall|door|hallway|hall)\b/i.test(sentence);
}

function bestLine(phrase: string, known: KnownLine[]): KnownLine | null {
  let winner: KnownLine | null = null;
  let best = 0;
  const left = normalize(phrase);
  for (const line of known) {
    const right = normalize(line.description);
    let score = 0;
    if (left === right) score = 100;
    else if (right.includes(left) || left.includes(right)) score = 80;
    else {
      const words = left.split(" ").filter((word) => word.length >= 4);
      score = words.filter((word) => right.includes(word)).length;
    }
    if (score > best) {
      best = score;
      winner = line;
    }
  }
  return best >= 2 ? winner : null;
}

function matchRateName(phrase: string, rates: RateHint[]): string | null {
  let winner: string | null = null;
  let best = 0;
  const left = normalize(phrase);
  for (const rate of rates) {
    const right = normalize(rate.taskName);
    let score = 0;
    if (left === right) score = 100;
    else if (right.includes(left) || left.includes(right)) score = 80;
    else {
      const words = left.split(" ").filter((word) => word.length >= 4);
      score = words.filter((word) => right.includes(word)).length;
    }
    if (score > best) {
      best = score;
      winner = rate.taskName;
    }
  }
  return best >= 2 ? winner : null;
}

function matchLineUnit(lineKey: string, current: CurrentLine[]): string | null {
  return current.find((line) => line.lineKey === lineKey)?.unit ?? null;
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
