import test from "node:test";
import assert from "node:assert/strict";
import { appendEvidenceEvent, verifyEvidenceChain, canonicalize } from "../../packages/runtime/dist/index.js";
const input = (timestamp) => ({ policyId: "policy-test", eventType: "policy_validated", result: "success", timestamp, verification: { level: "verified", method: "unit test", confidence: "high", limitations: ["test only"] } });
test("canonical serialization sorts object keys recursively", () => {
  assert.equal(canonicalize({ z: 1, a: { d: true, b: 2 } }), '{"a":{"b":2,"d":true},"z":1}');
});
test("creates and verifies a SHA-256 event chain", async () => {
  let events = [];
  events = await appendEvidenceEvent(events, input("2026-01-01T00:00:00.000Z"));
  events = await appendEvidenceEvent(events, input("2026-01-01T00:01:00.000Z"));
  const result = await verifyEvidenceChain(events);
  assert.equal(result.valid, true);
  assert.equal(result.checked, 2);
});
test("detects event payload tampering", async () => {
  const events = await appendEvidenceEvent([], input("2026-01-01T00:00:00.000Z"));
  const tampered = structuredClone(events);
  tampered[0].eventType = "policy_deleted";
  const result = await verifyEvidenceChain(tampered);
  assert.equal(result.valid, false);
  assert.equal(result.firstInvalidSequence, 1);
});
test("detects missing and reordered sequence numbers", async () => {
  let events = [];
  events = await appendEvidenceEvent(events, input("2026-01-01T00:00:00.000Z"));
  events = await appendEvidenceEvent(events, input("2026-01-01T00:01:00.000Z"));
  const altered = structuredClone(events);
  altered[1].sequence = 3;
  const result = await verifyEvidenceChain(altered);
  assert.equal(result.valid, false);
  assert.match(result.message, /Sequence mismatch/);
});
test("rejects invalid timestamp while appending", async () => {
  await assert.rejects(() => appendEvidenceEvent([], input("not-a-date")), /valid ISO-8601/);
});
test("empty chain is valid but clearly reported", async () => {
  const result = await verifyEvidenceChain([]);
  assert.equal(result.valid, true);
  assert.match(result.message, /No evidence events/);
});
