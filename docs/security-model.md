# Security Model

Sentinel's security claims are intentionally bounded.

## Enforcement authority

The PWA is not privileged. Only the installed Chromium extension can apply its own DNR rules. The extension has no content script and no access to page DOM or content. The chosen DNR permission lets Chromium evaluate declarative rules without exposing request contents to Sentinel JavaScript.

## Permission model

Manifest permissions are `storage` and `declarativeNetRequest`. The DNR permission triggers the browser's DNR permission notice; no broad host permissions are requested. The `declarativeNetRequestFeedback` permission is omitted, so the release does not record real-time matched-rule counts.

## Data protection

Policies and evidence in IndexedDB and `chrome.storage.local` are not encrypted at rest. Only user-triggered exported backups use AES-GCM. The passphrase is not persisted.

## Evidence trust

The hash chain makes modification detectable when an attacker cannot rewrite all prior records and recompute the chain. It is not signed and has no external witness. A local attacker with profile access can replace the entire database.

## Secure coding decisions

- Parse data, never execute it.
- Reject unknown fields at every supported object boundary.
- Bound imported files and collections.
- Normalize hostnames before matching.
- Never silently convert unsupported actions.
- Keep the extension message API narrow.
- Treat browser installation, runtime observation and verification as separate statuses.

## Audit status

No independent security audit or formal OWASP ASVS assessment has been performed. The repository includes a threat model and automated tests; these are not substitutes for a professional review.
