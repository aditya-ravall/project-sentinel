export type PolicySubject = "network_request";
export type PolicyAction = "block" | "allow" | "report";
export type DomainMatch = "exact" | "domain_and_subdomains";
export type CapabilityStatus = "supported" | "partially_supported" | "unsupported" | "unknown";
export type EnforcementStatus = "installed" | "observed" | "verified" | "failed" | "unsupported" | "not_verified" | "inconclusive";
export type EvidenceResult = "success" | "failure" | "inconclusive";
export type VerificationLevel = "installed" | "observed" | "verified" | "failed" | "inconclusive";

export interface PolicyRule {
  id: string;
  subject: PolicySubject;
  action: PolicyAction;
  priority: number;
  when: { request_domains: string[] };
  scope: { match: DomainMatch };
  protected: boolean;
  require_confirmation: boolean;
}

export interface SentinelPolicy {
  version: "1.0";
  policy: {
    id: string;
    name: string;
    enabled: boolean;
    rules: PolicyRule[];
  };
  defaults: {
    unsupported_capability: "report";
    enforcement_failure: "notify";
  };
}

export interface PolicyIssue {
  code: string;
  message: string;
  ruleIds?: string[];
}

export interface PolicyDecision {
  requestDomain: string;
  action: PolicyAction | "no_match" | "conflict";
  status: "would_block" | "would_allow" | "report_only" | "no_matching_rule" | "conflict";
  matchedRuleIds: string[];
  explanation: string;
}

export interface DnrCondition {
  requestDomains?: string[];
  regexFilter?: string;
}

export interface DnrRule {
  id: number;
  priority: number;
  action: { type: "block" | "allow" };
  condition: DnrCondition;
}

export interface CompiledRule {
  sourceRuleId: string;
  capability: CapabilityStatus;
  instructions: DnrRule[];
  verificationMethod: string;
  limitations: string[];
}

export interface EvidenceEvent {
  id: string;
  sequence: number;
  timestamp: string;
  policyId: string;
  ruleId?: string;
  adapterId?: string;
  eventType: string;
  result: EvidenceResult;
  verification: {
    level: VerificationLevel;
    method: string;
    confidence: "high" | "medium" | "low";
    limitations: string[];
  };
  previousEventHash: string | null;
  eventHash: string;
}

export interface EvidenceInput {
  policyId: string;
  ruleId?: string;
  adapterId?: string;
  eventType: string;
  result: EvidenceResult;
  verification: EvidenceEvent["verification"];
  timestamp?: string;
}

export interface VerificationSummary {
  valid: boolean;
  checked: number;
  firstInvalidSequence?: number;
  message: string;
}
