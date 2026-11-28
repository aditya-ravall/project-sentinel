# Project Sentinel — Preliminary Originality & Prior-Art Report

**Research date:** 2026-11-29  
**Scope:** Public web sources, project documentation, W3C specifications and keyword patent search.  
**Status:** Preliminary technical landscape review only. Not a patentability opinion, freedom-to-operate opinion, trademark search or exhaustive academic/patent search.

## 1. Executive assessment

The product category and much of the proposed combination are **not novel at a high level**. Prior art already includes machine-readable user privacy preferences, rule-based privacy comparison, browser-side declarative enforcement, local-first consent controls, tracker blocking, browser observability and privacy audit evidence.

The strongest directly overlapping currently identified implementation is **ProtoConsent**. Its public project description and architecture describe a local browser extension for purpose-based privacy preferences, declarative network rules, allowlists, GPC signaling, tracking-parameter stripping and request/consent observation. Its stated goal is to let users express, enforce and observe privacy choices. This overlaps heavily with the original Sentinel proposition. Sentinel must not be marketed as the first user-controlled browser privacy policy system.

The W3C P3P/APPEL work is earlier conceptual prior art: machine-readable website privacy practices, user preference rule sets and agents that compare policies with preferences. P3P was formally obsoleted in 2018 and its deployment limitations were documented by W3C. It is historical prior art, not an appropriate implementation dependency.

The first Sentinel implementation is currently much narrower than the original vision. It offers strict JSON SPL 1.0, deterministic domain rule evaluation, a Chromium DNR compiler, browser installation receipts, local hash-chain evidence and encrypted portable backup. None of these features individually establishes novelty. Whether their particular semantics and integration are sufficiently distinct or non-obvious requires a deeper patent and literature review.

## 2. Existing work and overlap

### ProtoConsent — direct competitor / close prior art

ProtoConsent describes itself as a user-side purpose-based consent system for the web. Its public docs state that it stores purpose preferences and domain whitelists locally, creates declarative network rules to block denied purposes and allow whitelisted domains, can send a GPC signal, can strip known tracking parameters, and can query matched rules for counts. The architecture has a popup UI, local preferences, a background component translating choices into declarative network rules, and a website-facing SDK/content-script bridge.

**Overlap with Sentinel:** local privacy intentions, policy/preferences, browser DNR enforcement, user-visible observation, no central server.

**Potential distinction to validate:** Sentinel's versioned policy-as-data contract, explicit normalized IR boundary, deterministic cross-adapter compilation semantics, strict capability statuses and a separately verifiable local evidence event format. The current implementation does not yet establish that these semantics are materially novel or better than ProtoConsent's model.

**Critical consequence:** a current competitor already occupies the conceptual space described in the original build prompt. This is a product differentiation issue and a potential patent-landscape issue.

### W3C P3P 1.0 and APPEL 1.0

P3P was designed to let websites publish machine-readable privacy practices for user agents. APPEL formally expressed user preferences as a ruleset compared against site P3P policies. This maps conceptually to the “privacy intentions + machine-readable policy + user agent decision” part of Sentinel.

The W3C status notice says P3P is obsolete and should no longer be used as a basis for implementation. It also describes limited deployment and the absence of known current user agents interpreting P3P at the time of the status note. P3P itself did not technically ensure that websites behaved according to their declared policies. Sentinel instead focuses on user-authored client-side restrictions, but the policy/preference/user-agent interaction is prior art.

### EFF Privacy Badger

Privacy Badger is a maintained open-source browser extension that automatically learns to block hidden trackers and sends privacy signals. Its approach is not identical to Sentinel's user-authored policy engine: it focuses on adaptive tracker detection and blocking rather than a generic portable SPL model. It nevertheless demonstrates browser-local privacy enforcement, local preference/control surfaces and tracker blocking.

### PrivaCage

The located PrivaCage repository describes a broader local-first privacy auditing suite across Android, Windows and web, including DNS blocking, evidence-backed tracker intelligence, metadata inspection, encrypted configuration transfer and reversible privacy settings. It is not a direct browser policy-runtime equivalent, but it occupies a nearby privacy infrastructure / evidence-ledger / local-first systems space.

### Browser declarative rule systems

Chromium's Declarative Net Request API and earlier browser rule-processing patents describe declarative rule conditions, priorities, IDs and actions applied by a browser. The existence of DNR and generic policy compilation is not a Sentinel invention. Sentinel's DNR compiler uses a standard platform mechanism.

### Patent lead: US12314449B1

A Google Patents result titled “Systems and methods for managing privacy policy violations” describes obtaining an intermediate representation of a privacy policy, comparing website behavior with it and taking security actions to enforce policy. The surfaced claim excerpt specifically refers to extracting a website privacy policy in natural language, parsing it into a formal intermediate representation, comparing website behavior and denying requests that violate the policy.

That is materially adjacent to Sentinel's proposed “policy IR + comparison + security action” concept. The located claim language has a different source of policy and focus (website policy extraction/violation management rather than a user-authored local SPL document), but overlap cannot be assessed from the abstract alone. Claims, prosecution history, family members, jurisdictions and legal status must be reviewed by patent counsel before any commercialization or patent filing decision.

### Patent lead: US20180343174A1

A browser rule-processing publication describes extensions specifying declarative conditions/actions and a browser storing, evaluating and applying rules to network requests or DOM-related state. It is general browser infrastructure prior art relevant to a DNR-based adapter, not a Sentinel-specific privacy-policy system.

## 3. Sentinel's current differentiation hypothesis

The most defensible product differentiation hypothesis is not “privacy runtime” in the broad sense. It is:

1. A small, strictly validated, versioned, user-authored privacy policy format with no executable policy content.
2. A documented deterministic precedence model, including protected deny semantics and explicit conflicts.
3. A capability negotiation report that distinguishes installed support from partial, unavailable and unknown platform capability.
4. A compiler contract that maps one normalized policy representation to multiple independently tested enforcement adapters.
5. Evidence receipts that bind policy, adapter, result, verification method and stated limitations to a canonical hash chain.
6. A portable offline policy/evidence workflow with explicit separation between authoring, simulation, deployment and verification.

These are hypotheses for engineering quality and positioning, not findings of patent novelty. Several are standard software architecture patterns. The product will need comparative implementation evidence and possibly a formal conformance suite to make them meaningful.

## 4. What this research does not establish

- It does not establish that the exact SPL schema is new.
- It does not establish that a combination of policy compiler, adapters and local hash-chain evidence is patentable.
- It does not establish that no other implementation exists.
- It does not establish freedom to operate.
- It does not include claim-by-claim analysis of patent families.
- It does not include a systematic bibliographic database search (IEEE Xplore, ACM DL, Scopus, Web of Science, Google Scholar full query set) or legal patent classification search.
- It does not include a trademark clearance search for PROJECT SENTINEL.

## 5. Recommendations

Before public claims or commercial launch:

- Complete a documented comparison against ProtoConsent's source tree, policy model, bridge, rule compiler and event model.
- Search academic databases for policy-based privacy enforcement, personal privacy assistants, user preference languages, privacy policy compilers, and client-side enforcement.
- Search patent classes and families around privacy policy enforcement, privacy preference agents, policy IR, browser request filtering and audit receipts.
- Have a qualified patent attorney review the full claims and family history of US12314449B1 and relevant related publications.
- Run user interviews to test whether users need an interoperable policy format plus verifiable receipts beyond what existing extensions provide.
- Avoid “world's first,” “never built before,” “guaranteed patentable,” “completely novel” or “no competitor” language.

## 6. Sources

- ProtoConsent project: https://github.com/ProtoConsent/ProtoConsent
- ProtoConsent architecture: https://github.com/ProtoConsent/ProtoConsent/blob/main/design/architecture.md
- ProtoConsent privacy policy: https://protoconsent.org/privacy.html
- P3P 1.0: https://www.w3.org/TR/P3P/
- APPEL 1.0: https://www.w3.org/TR/P3P-preferences/
- Privacy Badger: https://github.com/efforg/privacybadger
- PrivaCage repository: https://github.com/VireonNoctis/PrivaCage
- US12314449B1: https://patents.google.com/patent/US12314449B1/en
- US20180343174A1: https://patents.google.com/patent/US20180343174A1/en
- Chromium DNR API: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest
- OWASP ASVS: https://asvs.owasp.org/
