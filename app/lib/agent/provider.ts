export type ProviderMode = "mock" | "bedrock";

export type LanguageAssist = {
  mode: ProviderMode;
  liveModel: false;
  label: string;
  summary: string;
  notes: string[];
};

export type ProviderFailure = {
  ok: false;
  code: "unavailable" | "blocked" | "invalid";
  message: string;
};

const PROMPT_LIMIT = 4000;
const RESPONSE_LIMIT = 2000;
export const NOVA_MICRO_MODEL_ID = "amazon.nova-micro-v1:0";
export const NOVA_MICRO_MAX_INPUT_CHARS = 4000;
export const NOVA_MICRO_MAX_OUTPUT_TOKENS = 800;
export const NOVA_MICRO_TIMEOUT_MS = 8000;
export const NOVA_MICRO_MAX_RETRIES = 1;

export function selectedProviderMode(): ProviderMode {
  return process.env.BIDGAP_AGENT_PROVIDER === "bedrock" ? "bedrock" : "mock";
}

export async function assistWithLanguage(input: {
  scopeText: string;
  changeCount: number;
  unresolvedCount: number;
}): Promise<{ ok: true; value: LanguageAssist } | ProviderFailure> {
  const scopeText = input.scopeText.slice(0, PROMPT_LIMIT);
  if (selectedProviderMode() === "bedrock") {
    return invokeBedrockAssist(scopeText);
  }
  return mockAssist(scopeText, input.changeCount, input.unresolvedCount);
}

function mockAssist(
  scopeText: string,
  changeCount: number,
  unresolvedCount: number,
): { ok: true; value: LanguageAssist } {
  const notes = [
    "Local analysis uses BidGap deterministic tools. Amazon Nova Micro is not live.",
    "Prices come from the saved rate card and integer-cent calculations.",
  ];
  if (unresolvedCount > 0) {
    notes.push("Some sentences need a quantity, unit, or contractor clarification.");
  }
  if (scopeText.trim().length === 0) {
    notes.push("No GC message was provided. The draft reviews the current job only.");
  }
  return {
    ok: true,
    value: {
      mode: "mock",
      liveModel: false,
      label: "Deterministic local analysis",
      summary:
        changeCount === 0
          ? "No priced scope change was confirmed from the note."
          : `${changeCount} structured scope ${changeCount === 1 ? "item is" : "items are"} ready for review.`,
      notes,
    },
  };
}

async function invokeBedrockAssist(_scopeText: string): Promise<ProviderFailure> {
  // Live Amazon Bedrock calls stay blocked until the owner explicitly approves them.
  // This adapter never falls back to the mock provider.
  void RESPONSE_LIMIT;
  return {
    ok: false,
    code: "blocked",
    message: "Amazon Nova Micro is not authorized for live calls yet. No model request was sent.",
  };
}

export function validateLanguageAssist(value: unknown): LanguageAssist | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<LanguageAssist>;
  if (row.mode !== "mock" && row.mode !== "bedrock") return null;
  if (row.liveModel !== false) return null;
  if (typeof row.label !== "string" || typeof row.summary !== "string") return null;
  if (!Array.isArray(row.notes) || row.notes.some((note) => typeof note !== "string")) return null;
  if (row.summary.length > RESPONSE_LIMIT) return null;
  return {
    mode: row.mode,
    liveModel: false,
    label: row.label,
    summary: row.summary,
    notes: row.notes.slice(0, 8),
  };
}
