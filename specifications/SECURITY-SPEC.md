# Security Specification — Initial Release

## Implemented controls

- Strict allowlist schemas and unknown-field rejection for SPL input.
- Policy file size, rule count, domain count, string length and priority limits.
- No `eval`, `Function`, dynamic imports or user-provided executable policy data.
- Explicit hostname normalization and suffix-safe matching.
- Deterministic conflict resolution and protected block precedence.
- Stable, reserved DNR rule IDs with collision detection.
- Browser-side regex support preflight.
- Explicit user confirmation before extension deployment.
- Atomic DNR dynamic rule replacement and post-apply rule inspection.
- Previous managed snapshot and rollback attempt.
- Restricted extension messaging to pages belonging to the same extension ID.
- Least-privilege manifest: `storage` and `declarativeNetRequest` only.
- No host permissions, cookies, history, scripting, tabs or request-feedback permission.
- Strict Content Security Policy for the PWA dev server; no remote script origin.
- DOM escaping for imported/user-provided strings rendered in the UI.
- Authenticated AES-GCM encrypted backup format with unique random salt and IV; key derivation via PBKDF2-SHA256.
- SHA-256 evidence-chain verification.

## Important remaining risks

- PWA IndexedDB and extension storage are not encrypted at rest.
- A compromised extension update or malicious code with the same extension privileges can alter rules and local receipts.
- Hash chains can be rewritten by an attacker controlling the full local database.
- Browser API behavior and managed-policy restrictions vary by Chromium distribution and version.
- Exact-host regex support is preflighted, but the extension requires real cross-version browser tests before release.
- No formal penetration test, independent cryptographic review or ASVS assessment has been completed.

## Security release gate

Do not label a release production-ready until a security review checks the manifest, storage handling, update pipeline, extension message boundary, policy import path, DNR matching semantics, backup cryptography, service-worker recovery and the complete browser integration suite.
