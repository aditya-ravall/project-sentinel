import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_POLICY, compileChromiumPolicy, compileEnabledChromiumPolicy, deterministicDnrId, validatePolicy, SENTINEL_DNR_ID_BASE, SENTINEL_DNR_ID_END } from "../../packages/runtime/dist/index.js";
const clone = () => validatePolicy(structuredClone(SAMPLE_POLICY));
test("compiles domain-and-subdomains block to DNR requestDomains", () => {
  const compilation = compileChromiumPolicy(clone());
  assert.equal(compilation.instructions.length, 1);
  assert.deepEqual(compilation.instructions[0].condition.requestDomains, ["analytics.example"]);
  assert.equal(compilation.instructions[0].action.type, "block");
});
test("compiles exact hostname matcher to a bounded regex", () => {
  const policy = clone();
  policy.policy.rules[0].scope.match = "exact";
  const rule = compileChromiumPolicy(policy).instructions[0];
  assert.ok(rule.condition.regexFilter.startsWith("^https?://"));
  assert.match(rule.condition.regexFilter, /analytics\\\.example/);
  assert.doesNotMatch(rule.condition.regexFilter, /analytics\.example\|/);
});
test("emits no DNR rule for report-only capability", () => {
  const policy = clone();
  policy.policy.rules[0].action = "report";
  policy.policy.rules[0].protected = false;
  const compilation = compileChromiumPolicy(policy);
  assert.equal(compilation.instructions.length, 0);
  assert.deepEqual(compilation.unsupportedRuleIds, ["block-analytics-example"]);
});
test("protected block receives separate priority band", () => {
  const policy = clone();
  const protectedPriority = compileChromiumPolicy(policy).instructions[0].priority;
  policy.policy.rules[0].protected = false;
  const ordinaryPriority = compileChromiumPolicy(policy).instructions[0].priority;
  assert.ok(protectedPriority > ordinaryPriority);
});
test("deterministic IDs are stable and fall in reserved range", () => {
  const first = deterministicDnrId("stable-rule-id");
  assert.equal(first, deterministicDnrId("stable-rule-id"));
  assert.ok(first >= SENTINEL_DNR_ID_BASE && first < SENTINEL_DNR_ID_END);
});
test("disabled policy compiles to zero instructions", () => {
  const policy = clone();
  policy.policy.enabled = false;
  assert.equal(compileEnabledChromiumPolicy(policy).instructions.length, 0);
});
