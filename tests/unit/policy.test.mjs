import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_POLICY, PolicyValidationError, normalizeDomain, parsePolicyJson, serializePolicy, validatePolicy } from "../../packages/runtime/dist/index.js";

function policyWithRules(rules) {
  return structuredClone({ ...SAMPLE_POLICY, policy: { ...SAMPLE_POLICY.policy, rules } });
}
test("accepts and normalizes a valid SPL 1.0 policy", () => {
  const policy = validatePolicy(structuredClone(SAMPLE_POLICY));
  assert.equal(policy.version, "1.0");
  assert.equal(policy.policy.rules[0].when.request_domains[0], "analytics.example");
  assert.equal(policy.policy.enabled, true);
});
test("round-trips strict JSON SPL", () => {
  const policy = parsePolicyJson(serializePolicy(SAMPLE_POLICY));
  assert.deepEqual(policy, SAMPLE_POLICY);
});
test("rejects unknown root and nested fields", () => {
  const input = structuredClone(SAMPLE_POLICY);
  input.policy.rules[0].exec = "alert(1)";
  assert.throws(() => validatePolicy(input), (error) => error instanceof PolicyValidationError && error.issues.some((issue) => issue.code === "UNKNOWN_FIELD"));
});
test("rejects arbitrary policy code and unrecognized actions", () => {
  const input = structuredClone(SAMPLE_POLICY);
  input.policy.rules[0].action = "javascript";
  assert.throws(() => validatePolicy(input), /action must be/);
});
test("normalizes hostnames to lowercase and punycode", () => {
  assert.equal(normalizeDomain("EXAMPLE.COM."), "example.com");
  assert.equal(normalizeDomain("münich.example"), "xn--mnich-kva.example");
});
test("rejects schemes, wildcards, paths, ports and malformed labels", () => {
  for (const value of ["https://example.com", "*.example.com", "example.com/path", "example.com:443", "bad_domain.test", "-bad.test"]) {
    assert.throws(() => normalizeDomain(value), PolicyValidationError, value);
  }
});
test("rejects duplicate rule IDs", () => {
  const rule = structuredClone(SAMPLE_POLICY.policy.rules[0]);
  assert.throws(() => validatePolicy(policyWithRules([rule, { ...rule }])), /Duplicate rule id/);
});
test("rejects equal-priority overlapping block and allow rules", () => {
  const block = { ...structuredClone(SAMPLE_POLICY.policy.rules[0]), protected: false };
  const allow = { ...block, id: "allow-analytics", action: "allow", protected: false };
  assert.throws(() => validatePolicy(policyWithRules([block, allow])), /opposing actions at priority/);
});
test("protected block rule is allowed to override equal-priority allow", () => {
  const block = structuredClone(SAMPLE_POLICY.policy.rules[0]);
  const allow = { ...block, id: "allow-analytics", action: "allow", protected: false };
  assert.equal(validatePolicy(policyWithRules([block, allow])).policy.rules.length, 2);
});
test("requires integer priority within documented bounds", () => {
  const input = structuredClone(SAMPLE_POLICY);
  input.policy.rules[0].priority = 10001;
  assert.throws(() => validatePolicy(input), /priority must be an integer/);
});
test("enforces file-size bound and JSON parser errors", () => {
  assert.throws(() => parsePolicyJson("{"), /Could not parse policy JSON/);
  assert.throws(() => parsePolicyJson("x".repeat(512 * 1024 + 1)), /no larger than/);
});

test("enforces the SPL input limit using UTF-8 bytes, not UTF-16 code units", () => {
  const multibyte = "\u{1F680}".repeat(131_073);
  assert.throws(() => parsePolicyJson(multibyte), /no larger than/);
});
