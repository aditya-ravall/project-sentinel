import type { EvidenceEvent, EvidenceInput, VerificationSummary } from "./types.js";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function canonicalize(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Canonical JSON cannot contain non-finite numbers.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(",")}}`;
  }
  throw new Error("Canonical JSON supports only JSON-compatible values.");
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function unsignedEvent(event: Omit<EvidenceEvent, "eventHash">): Omit<EvidenceEvent, "eventHash"> {
  return event;
}

export async function appendEvidenceEvent(existing: EvidenceEvent[], input: EvidenceInput): Promise<EvidenceEvent[]> {
  const previous = existing.at(-1) ?? null;
  const timestamp = input.timestamp ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(timestamp))) throw new Error("Evidence timestamp must be a valid ISO-8601 date.");
  const base: Omit<EvidenceEvent, "eventHash"> = {
    id: globalThis.crypto.randomUUID(),
    sequence: existing.length + 1,
    timestamp: new Date(timestamp).toISOString(),
    policyId: input.policyId,
    ...(input.ruleId ? { ruleId: input.ruleId } : {}),
    ...(input.adapterId ? { adapterId: input.adapterId } : {}),
    eventType: input.eventType,
    result: input.result,
    verification: {
      level: input.verification.level,
      method: input.verification.method,
      confidence: input.verification.confidence,
      limitations: [...input.verification.limitations],
    },
    previousEventHash: previous?.eventHash ?? null,
  };
  const eventHash = await sha256Hex(canonicalize(unsignedEvent(base)));
  return [...existing, { ...base, eventHash }];
}

export async function verifyEvidenceChain(events: EvidenceEvent[]): Promise<VerificationSummary> {
  let previousHash: string | null = null;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index]!;
    if (event.sequence !== index + 1) {
      return { valid: false, checked: index, firstInvalidSequence: index + 1, message: `Sequence mismatch at event ${index + 1}.` };
    }
    if (event.previousEventHash !== previousHash) {
      return { valid: false, checked: index, firstInvalidSequence: index + 1, message: `Previous-event hash mismatch at event ${index + 1}.` };
    }
    if (Number.isNaN(Date.parse(event.timestamp))) {
      return { valid: false, checked: index, firstInvalidSequence: index + 1, message: `Invalid timestamp at event ${index + 1}.` };
    }
    const { eventHash, ...base } = event;
    const expected = await sha256Hex(canonicalize(base));
    if (expected !== eventHash) {
      return { valid: false, checked: index, firstInvalidSequence: index + 1, message: `Event hash mismatch at event ${index + 1}.` };
    }
    previousHash = eventHash;
  }
  return { valid: true, checked: events.length, message: events.length ? "Hash chain is internally consistent. This is tamper-evidence relative to the current local checkpoint, not an external signature." : "No evidence events exist yet." };
}

export function exportEvidenceBundle(events: EvidenceEvent[]): string {
  return JSON.stringify({ format: "sentinel-evidence-bundle", version: "1.0", exportedAt: new Date().toISOString(), events }, null, 2);
}
