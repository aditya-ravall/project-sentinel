# Sentinel Intermediate Representation (IR) — MVP

**Status:** The validated SPL object is the current normalized IR. A second serialized IR format is intentionally not introduced until a second real adapter exists.

## 1. Purpose

The IR is the adapter-independent, validated representation passed to capability negotiation, deterministic evaluation and compilation. It removes input-format ambiguity and normalizes domains and optional defaults.

## 2. Normalized types

The TypeScript definitions are in `packages/runtime/src/types.ts`.

- `PolicySubject`: `network_request`
- `PolicyAction`: `block | allow | report`
- `DomainMatch`: `exact | domain_and_subdomains`
- `PolicyRule`: unique ID, subject, action, integer priority, normalized hostname list, matching scope, protected-block flag and confirmation flag
- `SentinelPolicy`: SPL version, policy metadata, normalized rules and explicit unsupported/failure defaults

No unrestricted `any` fields are used in the core model. Imported `unknown` values become typed data only after strict validation.

## 3. Normalization invariants

1. Version must be supported.
2. Rule and policy IDs are unique and bounded.
3. Hostnames are lowercase ASCII/punycode.
4. Every rule has one explicitly declared domain-matching behavior.
5. Every priority is an integer in the documented range.
6. Unknown fields are rejected.
7. Protected semantics are legal only on block rules.
8. Conflicts are detected before the adapter compiler is called.

## 4. Deterministic evaluation

`evaluateRequest(policy, hostname)` returns a `PolicyDecision` with the normalized destination, selected action, status, matching rule IDs and an explanation. Protected block rules use a reserved precedence band. Equal-precedence opposing rules return `conflict`; they are not resolved by incidental array order.

## 5. Adapter compilation

`compileChromiumPolicy` maps supported IR rules to typed DNR rule instructions and produces a capability status per source rule. Unsupported rules remain visible in the compilation report and do not create enforcement instructions.

## 6. Future evolution

A distinct, serializable IR schema should be introduced only when an adapter needs semantics not represented by the current normalized SPL object. Any IR change must be versioned and covered by compatibility fixtures. A future Rust implementation must pass the same shared conformance vectors before replacing TypeScript semantics.
