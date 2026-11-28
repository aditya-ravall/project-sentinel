# Prior-Art Search Log

**Search date:** 2026-11-29. Searches performed using public web search and opened primary documentation where available. This is a preliminary search log, not an exhaustive literature review.

| Search / source | Finding | Sentinel relevance |
|---|---|---|
| `ProtoConsent privacy project browser extension policy enforcement` | ProtoConsent browser extension and repo found. | Direct functional overlap: purpose-based user privacy preferences, local storage, DNR rules, observation. |
| ProtoConsent public architecture | Popup, local preferences, background rule translation, DNR, web SDK/content script. | Architecture overlap with preference → browser rules. |
| ProtoConsent privacy policy | Per-site purpose preferences and domain whitelist; DNR blocking/allowing; GPC; tracking parameter stripping; matched-rule counting. | Confirms close implementation overlap. |
| W3C P3P 1.0 status page | W3C says obsolete; limited uptake; no known current P3P user agents at status time. | Historical machine-readable privacy policy/user-agent prior art. |
| W3C APPEL 1.0 | User privacy preferences expressed as rulesets compared to website P3P policies. | Historical preference language / rule evaluator prior art. |
| EFF Privacy Badger project | Open-source adaptive tracker-blocking browser extension. | Browser-side privacy enforcement and local blocking prior art. |
| PrivaCage GitHub repository | Local-first privacy audit suite including Android DNS blocking, evidence-backed tracker database, encrypted transfer and local audit. | Adjacent local-first privacy infrastructure and evidence-ledger landscape. |
| Chromium DNR official documentation | Browser API for declarative request blocking/modification, with dynamic rules and permission model. | Standard enforcement substrate, not a Sentinel invention. |
| `site:patents.google.com browser privacy policy enforcement user preference declarative network request extension patent` | US12314449B1 “Systems and methods for managing privacy policy violations”. | Adjacent privacy-policy IR / comparison / security action patent lead; full claim review required. |
| `site:patents.google.com privacy policy language intermediate representation privacy preference agent patent enforcement` | US20180343174A1 browser rule-processing publication surfaced. | Generic browser declarative rule architecture prior art. |
| OWASP ASVS 5.0.0 | Stable release page identifies 5.0.0. | Security verification baseline reference, not originality prior art. |

## Research leads not resolved

- Exact identity/content of any project called “PrivaCage” beyond the repository listed in the competitor matrix; the name is not unique.
- The build prompt mentions “PrivaCage” as a research lead without source metadata. The repository found under that name is a broad Android/Windows privacy suite, not the same product category.
- The prompt mentions ProtoConsent; public sources confirm a direct product and code repository. No source code clone or commit-by-commit comparison was performed in this workspace.
- No exhaustive query over ACM Digital Library, IEEE Xplore, Scopus, Web of Science, arXiv or Google Scholar was completed.
- No claim chart, family tree or prosecution history was assembled for the located patents.
