export const SAMPLE_GC_TEXT = `Hi Riley — Mara at Northline Builders. Oak Street needs a revision before we lock the schedule.

Living room walls to 540 sqft
Remove the front door, one side
Add closet ceiling touchup, 40 sqft

Thanks,
Mara`;

export const SCOPE_REVIEW_SAMPLE = `Living room walls to 540 sqft
Remove the hall walls
Add interior wall paint, 40 sqft
Repaint the hallway`;

export type KnownLine = {
  lineKey: string;
  description: string;
};

export type GcOp =
  | { kind: "quantity"; lineKey: string; quantity: number; unit: string }
  | { kind: "remove"; lineKey: string }
  | { kind: "add"; description: string; quantity: number; unit: string };

const UNIT = "(sqft|lnft|each)";
const QTY = "(\\d+(?:\\.\\d+)?)";

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function score(phrase: string, description: string): number {
  const left = normalize(phrase);
  const right = normalize(description);
  if (!left || !right) return 0;
  if (left === right) return 100;
  if (right.includes(left) || left.includes(right)) return 80;
  const words = left.split(" ").filter((word) => word.length >= 4);
  return words.filter((word) => right.includes(word)).length;
}

function bestLine(phrase: string, known: KnownLine[]): KnownLine | null {
  let winner: KnownLine | null = null;
  let best = 0;
  for (const line of known) {
    const next = score(phrase, line.description);
    if (next > best) {
      best = next;
      winner = line;
    }
  }
  return best >= 4 ? winner : null;
}

function cleanBullet(line: string): string {
  return line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim();
}

export function parseGcMessage(text: string, known: KnownLine[]): GcOp[] {
  const ops: GcOp[] = [];
  const seen = new Set<string>();

  for (const raw of text.split(/\r?\n/)) {
    const line = cleanBullet(raw);
    if (line.length < 3) continue;

    const remove = line.match(/^remove\s+(?:the\s+)?(.+)$/i);
    if (remove) {
      const match = bestLine(remove[1], known);
      if (match && !seen.has(`remove:${match.lineKey}`)) {
        seen.add(`remove:${match.lineKey}`);
        ops.push({ kind: "remove", lineKey: match.lineKey });
      }
      continue;
    }

    const add = line.match(new RegExp(`^add\\s+(.+?)\\s*,\\s*${QTY}\\s*${UNIT}\\s*$`, "i"));
    if (add) {
      const description = add[1].trim();
      const quantity = Number(add[2]);
      const unit = add[3].toLowerCase();
      const existing = bestLine(description, known);
      const same =
        existing && normalize(existing.description) === normalize(description) ? existing : null;
      if (same) {
        if (!seen.has(`qty:${same.lineKey}`)) {
          seen.add(`qty:${same.lineKey}`);
          ops.push({ kind: "quantity", lineKey: same.lineKey, quantity, unit });
        }
      } else if (!seen.has(`add:${normalize(description)}`)) {
        seen.add(`add:${normalize(description)}`);
        ops.push({ kind: "add", description, quantity, unit });
      }
      continue;
    }

    const change = line.match(new RegExp(`^(.+?)\\s+to\\s+${QTY}\\s*${UNIT}\\s*$`, "i"));
    if (change) {
      const match = bestLine(change[1], known);
      if (match && !seen.has(`qty:${match.lineKey}`)) {
        seen.add(`qty:${match.lineKey}`);
        ops.push({
          kind: "quantity",
          lineKey: match.lineKey,
          quantity: Number(change[2]),
          unit: change[3].toLowerCase(),
        });
      }
    }
  }

  return ops;
}
