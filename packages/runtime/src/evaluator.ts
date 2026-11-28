import { normalizeDomain } from "./policy.js";
import type { PolicyDecision, PolicyRule, SentinelPolicy } from "./types.js";

function ruleMatchesHost(rule: PolicyRule, host: string): boolean {
  return rule.when.request_domains.some((domain) => {
    if (rule.scope.match === "exact") return host === domain;
    return host === domain || host.endsWith(`.${domain}`);
  });
}

function effectivePriority(rule: PolicyRule): number {
  return rule.protected && rule.action === "block" ? 1_000_000 + rule.priority : rule.priority;
}

export function evaluateRequest(policy: SentinelPolicy, requestHost: string): PolicyDecision {
  const host = normalizeDomain(requestHost);
  const matching = policy.policy.rules.filter((rule) => ruleMatchesHost(rule, host));
  if (matching.length === 0) {
    return {
      requestDomain: host,
      action: "no_match",
      status: "no_matching_rule",
      matchedRuleIds: [],
      explanation: "No Sentinel rule matches this request domain. Sentinel does not change the browser's default behavior.",
    };
  }
  const highest = Math.max(...matching.map(effectivePriority));
  const winners = matching.filter((rule) => effectivePriority(rule) === highest);
  const actions = new Set(winners.map((rule) => rule.action));
  if (actions.size > 1) {
    return {
      requestDomain: host,
      action: "conflict",
      status: "conflict",
      matchedRuleIds: winners.map((rule) => rule.id).sort(),
      explanation: "Equal-precedence rules disagree. Sentinel refuses to choose an outcome until the policy is corrected.",
    };
  }
  const selected = [...winners].sort((a, b) => a.id.localeCompare(b.id))[0]!;
  if (selected.action === "block") {
    return { requestDomain: host, action: "block", status: "would_block", matchedRuleIds: winners.map((rule) => rule.id), explanation: `Rule "${selected.id}" would block this request. ${selected.protected ? "The block is protected and takes precedence over ordinary allow rules." : ""}`.trim() };
  }
  if (selected.action === "allow") {
    return { requestDomain: host, action: "allow", status: "would_allow", matchedRuleIds: winners.map((rule) => rule.id), explanation: `Rule "${selected.id}" would permit this request relative to Sentinel's own rules. Other extensions, browser settings and network controls may still block it.` };
  }
  return { requestDomain: host, action: "report", status: "report_only", matchedRuleIds: winners.map((rule) => rule.id), explanation: `Rule "${selected.id}" is report-only. The current Chromium adapter does not create a network enforcement rule for this action.` };
}
