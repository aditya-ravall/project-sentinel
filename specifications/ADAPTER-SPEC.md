# Privacy Adapter Contract — MVP

## Adapter identity

- `chromium-dnr` — implemented, Manifest V3, Chromium 101+ baseline.
- `firefox-webextensions` — planned interface only; no working Firefox build is claimed.
- `local-file` — reserved for user-selected local-file transformations; not implemented.

## Chromium capabilities

| Capability | State | Mechanism | Evidence boundary |
|---|---|---|---|
| Block domain / subdomains | Supported | DNR `requestDomains` + block | Installed configuration can be queried |
| Allow domain / subdomains | Supported | DNR `requestDomains` + allow | Installed configuration can be queried |
| Exact hostname | Supported when regex preflight passes | DNR `regexFilter` | Installed configuration can be queried |
| Protected block precedence | Supported | Reserved DNR priority range | Compiler semantics + installed rules |
| Report-only | Unsupported as enforcement | No rule emitted | Capability disclosed |
| Request-parameter cleanup | Unsupported | Not implemented | No claim |
| Cookie inspection or rewrite | Unsupported | No cookie permission | No claim |
| Per-request matched-rule feedback | Not enabled | Feedback permission intentionally omitted | Not observed |
| OS-level enforcement | Unsupported | Outside browser extension boundary | No claim |

## Deployment contract

1. Strictly validate the imported SPL object.
2. Compile only supported actions.
3. Preflight each regex using `isRegexSupported`.
4. Show a deployment preview and obtain explicit user confirmation in the extension options page.
5. Persist a pending operation and previous known-good managed rules.
6. Call `updateDynamicRules` with removal IDs and new instructions. Chromium documents this as atomic.
7. Query `getDynamicRules` and compare the installed Sentinel-managed set with the intended set.
8. Commit the snapshot and receipt to `chrome.storage.local`.
9. On failure after mutation, attempt to restore the previous managed snapshot and report any recovery failure.

Sentinel manages only its reserved dynamic rule-ID range. It does not remove dynamic rules outside that range.

## Verification states

- `installed`: the expected Sentinel-managed rules are present in the browser's dynamic rule store.
- `observed`: a relevant runtime event was exposed and captured. Not implemented for production request matching here.
- `verified`: an operation was confirmed by a documented query or integrity check; this is event-specific and not equivalent to per-request proof.
- `failed`: the requested operation failed or the expected state was absent.
- `unsupported`: the adapter cannot express the operation.
- `not_verified` / `inconclusive`: evidence is absent or insufficient.

The adapter must never describe successful configuration installation as proof of a production request outcome.
