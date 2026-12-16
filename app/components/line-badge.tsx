import { ArrowLeftRight, CircleMinus, Minus, Plus, type LucideIcon } from "lucide-react";

export type BadgeKind = "ADDED" | "QUANTITY CHANGED" | "UNCHANGED" | "REMOVED";

const BADGES: Record<BadgeKind, { Icon: LucideIcon; className: string }> = {
  ADDED: {
    Icon: Plus,
    className: "bg-badge-added-bg text-badge-added-fg",
  },
  "QUANTITY CHANGED": {
    Icon: ArrowLeftRight,
    className: "bg-badge-changed-bg text-badge-changed-fg",
  },
  UNCHANGED: {
    Icon: Minus,
    className: "bg-badge-unchanged-bg text-badge-unchanged-fg",
  },
  REMOVED: {
    Icon: CircleMinus,
    className: "bg-badge-removed-bg text-badge-removed-fg",
  },
};

export function LineBadge({ kind }: { kind: BadgeKind }) {
  const { Icon, className } = BADGES[kind];

  return (
    <span
      className={`inline-flex h-7 max-w-full shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ${className}`}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {kind}
    </span>
  );
}
