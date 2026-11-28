import type { DomainMatch, PolicyIssue, PolicyRule, SentinelPolicy } from "./types.js";

const MAX_POLICY_BYTES = 512 * 1024;
const MAX_RULES = 900;
const MAX_DOMAINS_PER_RULE = 20;
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export class PolicyValidationError extends Error {
  readonly issues: PolicyIssue[];
  constructor(issues: PolicyIssue[]) {
    super(issues.map((issue) => issue.message).join(" "));
    this.name = "PolicyValidationError";
    this.issues = issues;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rejectUnknownKeys(value: Record<string, unknown>, allowed: string[], path: string): void {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length) {
    throw new PolicyValidationError(unknown.map((key) => ({
      code: "UNKNOWN_FIELD",
      message: `${path}: unknown field "${key}" is not allowed.`,
    })));
  }
}

function requiredString(value: unknown, path: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maxLength) {
    throw new PolicyValidationError([{ code: "INVALID_STRING", message: `${path} must be a non-empty string of at most ${maxLength} characters.` }]);
  }
  return value.trim();
}

/** Normalize a hostname to lower-case ASCII/punycode and reject URL fragments, paths, ports and wildcards. */
export function normalizeDomain(input: unknown): string {
  if (typeof input !== "string" || input.length === 0 || input.length > 253) {
    throw new PolicyValidationError([{ code: "INVALID_DOMAIN", message: "Domain must be a hostname containing 1–253 characters." }]);
  }
  const raw = input.trim();
  if (!raw || /[\s/*?#@]/.test(raw) || raw.includes("://") || raw.includes(":") && !raw.startsWith("[")) {
    throw new PolicyValidationError([{ code: "INVALID_DOMAIN", message: `"${input}" is not a bare hostname. Do not include a scheme, wildcard, port, path or credentials.` }]);
  }
  let hostname: string;
  try {
    const parsed = new URL(`http://${raw}`);
    if (parsed.username || parsed.password || parsed.port || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      throw new Error("not a bare hostname");
    }
    hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    throw new PolicyValidationError([{ code: "INVALID_DOMAIN", message: `"${input}" is not a valid hostname.` }]);
  }
  if (!hostname || hostname.length > 253 || hostname.split(".").some((label) => !DOMAIN_LABEL.test(label))) {
    throw new PolicyValidationError([{ code: "INVALID_DOMAIN", message: `"${input}" is not a valid DNS hostname.` }]);
  }
  return hostname;
}

function normalizeRule(value: unknown, index: number): PolicyRule {
  const path = `policy.rules[${index}]`;
  if (!isRecord(value)) {
    throw new PolicyValidationError([{ code: "INVALID_RULE", message: `${path} must be an object.` }]);
  }
  rejectUnknownKeys(value, ["id", "subject", "action", "priority", "when", "scope", "protected", "require_confirmation"], path);
  const id = requiredString(value.id, `${path}.id`, 64);
  if (!ID_PATTERN.test(id)) {
    throw new PolicyValidationError([{ code: "INVALID_RULE_ID", message: `${path}.id must start with a letter or number and contain only letters, numbers, dots, underscores or hyphens.` }]);
  }
  if (value.subject !== "network_request") {
    throw new PolicyValidationError([{ code: "UNSUPPORTED_SUBJECT", message: `${path}.subject must be "network_request" in SPL 1.0.` }]);
  }
  if (value.action !== "block" && value.action !== "allow" && value.action !== "report") {
    throw new PolicyValidationError([{ code: "UNSUPPORTED_ACTION", message: `${path}.action must be "block", "allow" or "report".` }]);
  }
  if (!Number.isInteger(value.priority) || (value.priority as number) < 0 || (value.priority as number) > 10000) {
    throw new PolicyValidationError([{ code: "INVALID_PRIORITY", message: `${path}.priority must be an integer from 0 to 10000.` }]);
  }
  if (!isRecord(value.when)) throw new PolicyValidationError([{ code: "INVALID_CONDITION", message: `${path}.when must be an object.` }]);
  rejectUnknownKeys(value.when, ["request_domains"], `${path}.when`);
  if (!Array.isArray(value.when.request_domains) || value.when.request_domains.length < 1 || value.when.request_domains.length > MAX_DOMAINS_PER_RULE) {
    throw new PolicyValidationError([{ code: "INVALID_DOMAINS", message: `${path}.when.request_domains must contain 1–${MAX_DOMAINS_PER_RULE} hostnames.` }]);
  }
  const domains = [...new Set(value.when.request_domains.map(normalizeDomain))];
  if (!isRecord(value.scope)) throw new PolicyValidationError([{ code: "INVALID_SCOPE", message: `${path}.scope must be an object.` }]);
  rejectUnknownKeys(value.scope, ["match"], `${path}.scope`);
  const match = value.scope.match;
  if (match !== "exact" && match !== "domain_and_subdomains") {
    throw new PolicyValidationError([{ code: "INVALID_MATCH", message: `${path}.scope.match must be "exact" or "domain_and_subdomains".` }]);
  }
  const protectedRule = value.protected === undefined ? false : value.protected;
  const requireConfirmation = value.require_confirmation === undefined ? false : value.require_confirmation;
  if (typeof protectedRule !== "boolean") throw new PolicyValidationError([{ code: "INVALID_PROTECTED", message: `${path}.protected must be boolean.` }]);
  if (typeof requireConfirmation !== "boolean") throw new PolicyValidationError([{ code: "INVALID_CONFIRMATION", message: `${path}.require_confirmation must be boolean.` }]);
  if (protectedRule && value.action !== "block") {
    throw new PolicyValidationError([{ code: "INVALID_PROTECTED_ACTION", message: `${path}.protected can only be true for a block rule.` }]);
  }
  return {
    id,
    subject: "network_request",
    action: value.action,
    priority: value.priority as number,
    when: { request_domains: domains },
    scope: { match: match as DomainMatch },
    protected: protectedRule,
    require_confirmation: requireConfirmation,
  };
}

function ruleDomainsOverlap(a: PolicyRule, b: PolicyRule): boolean {
  for (const left of a.when.request_domains) {
    for (const right of b.when.request_domains) {
      if (left === right) return true;
      if (a.scope.match === "domain_and_subdomains" && right.endsWith(`.${left}`)) return true;
      if (b.scope.match === "domain_and_subdomains" && left.endsWith(`.${right}`)) return true;
    }
  }
  return false;
}

export function validatePolicy(input: unknown): SentinelPolicy {
  if (!isRecord(input)) throw new PolicyValidationError([{ code: "INVALID_POLICY", message: "Policy document must be a JSON object." }]);
  rejectUnknownKeys(input, ["version", "policy", "defaults"], "root");
  if (input.version !== "1.0") throw new PolicyValidationError([{ code: "UNSUPPORTED_VERSION", message: "Only SPL version 1.0 is supported." }]);
  if (!isRecord(input.policy)) throw new PolicyValidationError([{ code: "INVALID_POLICY_BLOCK", message: "policy must be an object." }]);
  rejectUnknownKeys(input.policy, ["id", "name", "enabled", "rules"], "policy");
  const id = requiredString(input.policy.id, "policy.id", 64);
  if (!ID_PATTERN.test(id)) throw new PolicyValidationError([{ code: "INVALID_POLICY_ID", message: "policy.id has an invalid format." }]);
  const name = requiredString(input.policy.name, "policy.name", 120);
  const enabled = input.policy.enabled === undefined ? true : input.policy.enabled;
  if (typeof enabled !== "boolean") throw new PolicyValidationError([{ code: "INVALID_ENABLED", message: "policy.enabled must be boolean." }]);
  if (!Array.isArray(input.policy.rules) || input.policy.rules.length > MAX_RULES) {
    throw new PolicyValidationError([{ code: "INVALID_RULES", message: `policy.rules must be an array with no more than ${MAX_RULES} rules.` }]);
  }
  const rules = input.policy.rules.map(normalizeRule);
  const ids = new Set<string>();
  for (const rule of rules) {
    if (ids.has(rule.id)) throw new PolicyValidationError([{ code: "DUPLICATE_RULE_ID", message: `Duplicate rule id "${rule.id}".` }]);
    ids.add(rule.id);
  }
  const conflicts: PolicyIssue[] = [];
  for (let i = 0; i < rules.length; i += 1) {
    for (let j = i + 1; j < rules.length; j += 1) {
      const a = rules[i]!;
      const b = rules[j]!;
      if (a.action === b.action || !ruleDomainsOverlap(a, b)) continue;
      if (a.protected && a.action === "block" || b.protected && b.action === "block") continue;
      if (a.priority === b.priority) conflicts.push({
        code: "EQUAL_PRIORITY_CONFLICT",
        message: `Rules "${a.id}" and "${b.id}" can match the same request and have opposing actions at priority ${a.priority}. Change priority or mark the block rule as protected.`,
        ruleIds: [a.id, b.id],
      });
    }
  }
  if (conflicts.length) throw new PolicyValidationError(conflicts);
  let defaults: SentinelPolicy["defaults"] = { unsupported_capability: "report", enforcement_failure: "notify" };
  if (input.defaults !== undefined) {
    if (!isRecord(input.defaults)) throw new PolicyValidationError([{ code: "INVALID_DEFAULTS", message: "defaults must be an object." }]);
    rejectUnknownKeys(input.defaults, ["unsupported_capability", "enforcement_failure"], "defaults");
    if (input.defaults.unsupported_capability !== undefined && input.defaults.unsupported_capability !== "report") {
      throw new PolicyValidationError([{ code: "INVALID_DEFAULT", message: "defaults.unsupported_capability must be " + '"report"' + "." }]);
    }
    if (input.defaults.enforcement_failure !== undefined && input.defaults.enforcement_failure !== "notify") {
      throw new PolicyValidationError([{ code: "INVALID_DEFAULT", message: "defaults.enforcement_failure must be " + '"notify"' + "." }]);
    }
    defaults = {
      unsupported_capability: "report",
      enforcement_failure: "notify",
    };
  }
  return { version: "1.0", policy: { id, name, enabled, rules }, defaults };
}

export function parsePolicyJson(source: string): SentinelPolicy {
  if (typeof source !== "string" || new TextEncoder().encode(source).byteLength > MAX_POLICY_BYTES) {
    throw new PolicyValidationError([{ code: "POLICY_TOO_LARGE", message: `Policy JSON must be no larger than ${MAX_POLICY_BYTES} bytes.` }]);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(source) as unknown;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON.";
    throw new PolicyValidationError([{ code: "JSON_PARSE_ERROR", message: `Could not parse policy JSON: ${message}` }]);
  }
  return validatePolicy(parsed);
}

export function serializePolicy(policy: SentinelPolicy): string {
  return JSON.stringify(policy, null, 2);
}

export const SAMPLE_POLICY: SentinelPolicy = {
  version: "1.0",
  policy: {
    id: "sentinel-personal-policy",
    name: "My Privacy Constitution",
    enabled: true,
    rules: [
      {
        id: "block-analytics-example",
        subject: "network_request",
        action: "block",
        priority: 100,
        when: { request_domains: ["analytics.example"] },
        scope: { match: "domain_and_subdomains" },
        protected: true,
        require_confirmation: false,
      },
    ],
  },
  defaults: { unsupported_capability: "report", enforcement_failure: "notify" },
};
