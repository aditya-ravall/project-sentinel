import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_POLICY, PolicyValidationError, parsePolicyJson, validatePolicy } from "../../packages/runtime/dist/index.js";

test("rejects imported javascript-like payload as unknown data, never executes it", () => {
  const malicious = JSON.stringify({ ...SAMPLE_POLICY, payload: "(()=>{throw new Error('executed')})()" });
  assert.throws(() => parsePolicyJson(malicious), (error) => error instanceof PolicyValidationError && error.issues.some((issue) => issue.code === "UNKNOWN_FIELD"));
});
test("rejects nested prototype-pollution-looking properties", () => {
  const input = JSON.parse(JSON.stringify(SAMPLE_POLICY));
  input.policy.rules[0].when.__proto__ = { polluted: true };
  input.policy.rules[0].when.constructor = { prototype: { polluted: true } };
  assert.throws(() => validatePolicy(input), /unknown field/);
  assert.equal({}.polluted, undefined);
});
test("rejects oversized ruleset input before parsing", () => {
  assert.throws(() => parsePolicyJson(" ".repeat(512 * 1024 + 1)), /no larger than/);
});
test("rejects malformed host list, invalid match scopes and unsafe priorities", () => {
  const invalidDomains = structuredClone(SAMPLE_POLICY);
  invalidDomains.policy.rules[0].when.request_domains = ["https://example.org/path"];
  assert.throws(() => validatePolicy(invalidDomains));
  const invalidScope = structuredClone(SAMPLE_POLICY);
  invalidScope.policy.rules[0].scope.match = "wildcard";
  assert.throws(() => validatePolicy(invalidScope));
  const invalidPriority = structuredClone(SAMPLE_POLICY);
  invalidPriority.policy.rules[0].priority = -1;
  assert.throws(() => validatePolicy(invalidPriority));
});
test("does not accept excessive domain entries in a single rule", () => {
  const input = structuredClone(SAMPLE_POLICY);
  input.policy.rules[0].when.request_domains = Array.from({ length: 21 }, (_, i) => `host${i}.example`);
  assert.throws(() => validatePolicy(input), /contain 1–20 hostnames/);
});
