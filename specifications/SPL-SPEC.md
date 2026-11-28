# Sentinel Policy Language (SPL) 1.0 — MVP Specification

**Status:** Implemented subset, version 1.0. **Serialization:** strict JSON only.

## 1. Design goals

SPL represents user-authored network-request intentions as data. It is deterministic, versioned, portable across adapters, safe to import, and deliberately non-executable. Unknown fields are rejected. There are no expressions, templates, scripts, callbacks, shell operations or user-defined code.

## 2. Top-level document

```json
{
  "version": "1.0",
  "policy": {
    "id": "personal-privacy-policy",
    "name": "My Privacy Constitution",
    "enabled": true,
    "rules": [
      {
        "id": "block-analytics",
        "subject": "network_request",
        "action": "block",
        "priority": 100,
        "when": { "request_domains": ["analytics.example"] },
        "scope": { "match": "domain_and_subdomains" },
        "protected": true,
        "require_confirmation": false
      }
    ]
  },
  "defaults": {
    "unsupported_capability": "report",
    "enforcement_failure": "notify"
  }
}
```

## 3. Grammar and field constraints

The parser is JSON.parse followed by a strict schema validator. YAML is not accepted in this release.

| Path | Type | Constraint |
|---|---|---|
| `version` | string | Exactly `1.0` |
| `policy.id` | string | 1–64 chars; `[A-Za-z0-9][A-Za-z0-9._-]*` |
| `policy.name` | string | 1–120 chars |
| `policy.enabled` | boolean | Defaults to `true` |
| `policy.rules` | array | Maximum 900 rules |
| `rule.id` | string | Unique; same identifier grammar |
| `rule.subject` | enum | `network_request` only |
| `rule.action` | enum | `block`, `allow`, `report` |
| `rule.priority` | integer | 0–10,000 |
| `rule.when.request_domains` | string[] | 1–20 hostnames per rule |
| `rule.scope.match` | enum | `exact`, `domain_and_subdomains` |
| `rule.protected` | boolean | Defaults false; may be true only for `block` |
| `rule.require_confirmation` | boolean | Defaults false; deployment UI still requires whole-policy approval |
| `defaults.unsupported_capability` | enum | `report` only |
| `defaults.enforcement_failure` | enum | `notify` only |

Unknown keys at root, policy, rule, condition, scope or defaults levels are validation errors.

## 4. Domain normalization

Input must be a bare hostname. Schemes, paths, query strings, fragments, credentials, ports, whitespace and wildcard characters are rejected. Hostnames are lower-cased, a single trailing dot is removed, and the URL parser's ASCII/punycode hostname is used. DNS labels are validated. IP address support is not a promised compatibility target; test a specific browser if using address literals.

`domain_and_subdomains` matches the exact hostname and hosts ending in `.` + configured hostname. This prevents lookalike suffixes such as `notexample.com` from matching `example.com`.

`exact` matches only the exact host. Chromium compiles this to a bounded anchored regular expression and calls `isRegexSupported` before deployment.

## 5. Policy resolution

For a supplied destination hostname:

1. Normalize the host.
2. Select rules whose domain condition matches.
3. A protected `block` receives effective priority `1,000,000 + declared priority`.
4. All ordinary rules use their declared priority.
5. Keep the highest effective priority.
6. If opposing actions remain at equal effective priority, return conflict and do not select an action.
7. Same-action ties are deterministic; rule IDs are sorted for display.
8. No matching rule means Sentinel does not change the browser's default behavior.

The strict validator rejects equal-priority overlapping block/allow pairs unless a matching protected block establishes precedence. This catches known conflicts before compilation; the evaluator still retains conflict handling as a safety boundary.

## 6. Chromium compilation semantics

- `block` → DNR `block` action.
- `allow` → DNR `allow` action within Sentinel's rules. Other extensions, browser controls and network controls may still block.
- protected `block` → a reserved priority band above ordinary allow/block rules.
- `report` → no DNR instruction; returned as unsupported/report-only.
- `domain_and_subdomains` → `requestDomains` condition.
- `exact` → anchored `regexFilter` condition; browser support is preflighted.

Rule identifiers are stable FNV-1a-derived integers within Sentinel's reserved DNR ID range. A collision is a hard compilation error.

## 7. Limits and error behavior

The current implementation caps policy input at 512 KiB, 900 rules, and 20 domains per rule. Exact-host regex patterns over 1,800 characters are rejected. Malformed JSON, invalid enums, duplicate IDs, malformed domains, unknown fields and conflicting rules are hard errors. There is no silent fallback to a weaker action.

## 8. Non-goals in 1.0

No generic web privacy-purpose taxonomy, no arbitrary boolean expression grammar, no time windows, no cookie rules, no path-based request conditions, no query-parameter rewriting, no file transformation operations, no consent UI scraping and no YAML parser.
