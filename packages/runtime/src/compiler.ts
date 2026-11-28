import type { CompiledRule, DnrRule, PolicyRule, SentinelPolicy } from "./types.js";

export const SENTINEL_DNR_ID_BASE = 1_500_000_000;
export const SENTINEL_DNR_ID_RANGE = 500_000_000;
export const SENTINEL_DNR_ID_END = SENTINEL_DNR_ID_BASE + SENTINEL_DNR_ID_RANGE;
export const MAX_POLICY_RULES = 900;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function deterministicDnrId(ruleId: string): number {
  return SENTINEL_DNR_ID_BASE + (fnv1a(ruleId) % SENTINEL_DNR_ID_RANGE);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function exactDomainRegex(domains: string[]): string {
  const names = domains.map(escapeRegex).join("|");
  return `^https?://(${names})(:[0-9]+)?([/?#]|$)`;
}

function dnrPriority(rule: PolicyRule): number {
  // Pinned block rules occupy a separate precedence band so an ordinary allow cannot override an explicit user denial.
  return (rule.protected && rule.action === "block" ? 2_000_000 : 1_000_000) + rule.priority;
}

export interface PolicyCompilation {
  policyId: string;
  adapterId: "chromium-dnr";
  compiledRules: CompiledRule[];
  instructions: DnrRule[];
  unsupportedRuleIds: string[];
  limitations: string[];
}

export function compileChromiumPolicy(policy: SentinelPolicy): PolicyCompilation {
  const compiledRules: CompiledRule[] = [];
  const instructions: DnrRule[] = [];
  const unsupportedRuleIds: string[] = [];
  const seenIds = new Map<number, string>();
  for (const rule of policy.policy.rules) {
    if (rule.action === "report") {
      unsupportedRuleIds.push(rule.id);
      compiledRules.push({
        sourceRuleId: rule.id,
        capability: "unsupported",
        instructions: [],
        verificationMethod: "none",
        limitations: ["Report-only rules are not converted to Chromium network enforcement instructions in this release."],
      });
      continue;
    }
    const id = deterministicDnrId(rule.id);
    const previous = seenIds.get(id);
    if (previous && previous !== rule.id) throw new Error(`Deterministic Chromium rule ID collision between "${previous}" and "${rule.id}".`);
    seenIds.set(id, rule.id);
    let condition: DnrRule["condition"];
    if (rule.scope.match === "domain_and_subdomains") {
      condition = { requestDomains: [...rule.when.request_domains] };
    } else {
      const regexFilter = exactDomainRegex(rule.when.request_domains);
      if (regexFilter.length > 1800) {
        throw new Error(`Rule "${rule.id}" generates an exact-domain regular expression that exceeds the 1800-character safety limit. Split the rule into smaller rules.`);
      }
      condition = { regexFilter };
    }
    const dnrRule: DnrRule = {
      id,
      priority: dnrPriority(rule),
      action: { type: rule.action },
      condition,
    };
    instructions.push(dnrRule);
    compiledRules.push({
      sourceRuleId: rule.id,
      capability: "supported",
      instructions: [dnrRule],
      verificationMethod: "chrome.declarativeNetRequest.getDynamicRules",
      limitations: ["Rule installation can be queried; this API does not by itself prove that a specific production request was blocked or allowed."],
    });
  }
  if (instructions.length > MAX_POLICY_RULES) throw new Error(`Compiled policy has ${instructions.length} browser rules; the current Sentinel release limit is ${MAX_POLICY_RULES}.`);
  return {
    policyId: policy.policy.id,
    adapterId: "chromium-dnr",
    compiledRules,
    instructions,
    unsupportedRuleIds,
    limitations: [
      "Only network_request block, allow and report actions are understood by SPL 1.0.",
      "Tracking-parameter removal, cookie manipulation, DOM inspection and OS-level controls are not implemented.",
      "Exact-host matching uses Chromium's regexFilter; the extension checks browser support before applying it.",
      "A successful dynamic-rule update proves installation, not per-request runtime enforcement.",
    ],
  };
}

export function compileEnabledChromiumPolicy(policy: SentinelPolicy): PolicyCompilation {
  if (!policy.policy.enabled) {
    return { policyId: policy.policy.id, adapterId: "chromium-dnr", compiledRules: [], instructions: [], unsupportedRuleIds: [], limitations: ["The policy is disabled; no browser rules will be installed."] };
  }
  return compileChromiumPolicy(policy);
}
