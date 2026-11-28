import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_POLICY, evaluateRequest, validatePolicy } from "../../packages/runtime/dist/index.js";
const sample = () => validatePolicy(structuredClone(SAMPLE_POLICY));
test("protected domain block matches apex and subdomains", () => {
  const policy = sample();
  assert.equal(evaluateRequest(policy, "analytics.example").status, "would_block");
  assert.equal(evaluateRequest(policy, "cdn.analytics.example").status, "would_block");
});
test("domain rule does not match lookalike suffixes", () => {
  const policy = sample();
  assert.equal(evaluateRequest(policy, "notanalytics.example").status, "no_matching_rule");
  assert.equal(evaluateRequest(policy, "analytics.example.attacker.test").status, "no_matching_rule");
});
test("exact hostname rule excludes subdomains", () => {
  const policy = sample();
  policy.policy.rules[0].scope.match = "exact";
  assert.equal(evaluateRequest(policy, "analytics.example").status, "would_block");
  assert.equal(evaluateRequest(policy, "cdn.analytics.example").status, "no_matching_rule");
});
test("protected deny takes precedence over ordinary allow", () => {
  const policy = sample();
  policy.policy.rules.push({ ...policy.policy.rules[0], id: "allow-all", action: "allow", priority: 10000, protected: false });
  assert.equal(evaluateRequest(policy, "analytics.example").status, "would_block");
});
test("higher-priority ordinary allow supersedes ordinary block", () => {
  const policy = sample();
  policy.policy.rules[0].protected = false;
  policy.policy.rules.push({ ...policy.policy.rules[0], id: "allow-overrides", action: "allow", priority: 200 });
  assert.equal(evaluateRequest(policy, "analytics.example").status, "would_allow");
});
test("report-only rule is not represented as block or allow", () => {
  const policy = sample();
  policy.policy.rules[0].action = "report";
  policy.policy.rules[0].protected = false;
  assert.equal(evaluateRequest(policy, "analytics.example").status, "report_only");
});
test("no matching rule explicitly preserves browser default behavior", () => {
  const result = evaluateRequest(sample(), "news.example");
  assert.equal(result.action, "no_match");
  assert.match(result.explanation, /does not change the browser's default behavior/);
});
