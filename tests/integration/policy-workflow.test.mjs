import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_POLICY, compileChromiumPolicy, evaluateRequest, parsePolicyJson, serializePolicy, validatePolicy } from "../../packages/runtime/dist/index.js";

test("policy authoring → strict validation → evaluation → DNR compilation", () => {
  const authored = structuredClone(SAMPLE_POLICY);
  authored.policy.rules.push({ id: "block-social-subdomain", subject: "network_request", action: "block", priority: 200, when: { request_domains: ["social.example"] }, scope: { match: "domain_and_subdomains" }, protected: true, require_confirmation: true });
  const validated = parsePolicyJson(serializePolicy(authored));
  const decision = evaluateRequest(validated, "img.social.example");
  const compiled = compileChromiumPolicy(validated);
  assert.equal(decision.status, "would_block");
  assert.equal(compiled.instructions.length, 2);
  assert.equal(compiled.compiledRules.every((rule) => rule.capability === "supported"), true);
});
test("unsupported report-only capability survives validation and is disclosed after compilation", () => {
  const policy = structuredClone(SAMPLE_POLICY);
  policy.policy.rules[0].action = "report";
  policy.policy.rules[0].protected = false;
  const compiled = compileChromiumPolicy(validatePolicy(policy));
  assert.deepEqual(compiled.unsupportedRuleIds, ["block-analytics-example"]);
  assert.equal(compiled.instructions.length, 0);
});
