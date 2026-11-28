# Sentinel Evidence Specification — MVP

## Record shape

Each record has: random UUID, 1-based sequence, ISO-8601 timestamp, policy ID, optional rule and adapter IDs, event type, result (`success | failure | inconclusive`), verification level/method/confidence/limitations, previous-event hash and event hash.

## Canonical serialization

The runtime recursively sorts object keys lexicographically and emits compact JSON. Arrays preserve order. Only JSON-compatible values and finite numbers are accepted. UTF-8 is used as the SHA-256 input encoding.

For event `E[n]`, the digest is SHA-256 of the canonical event object with `eventHash` excluded and `previousEventHash` included. The first event uses `null` as its previous hash. Sequence numbers start at 1.

## Verification

The verifier checks sequence continuity, previous hash linkage, timestamp parseability and recomputed event hashes. It stops at the first invalid event and reports the sequence.

## Trust boundary

The chain provides tamper evidence relative to the present local checkpoint. It is not tamper-proof if an attacker can rewrite the complete local database and recompute all hashes. No external checkpoint, signature, trusted timestamp, transparency log or remote witness is currently provided.

## Enforcement receipts

A Chromium `rules_deployed` receipt uses `getDynamicRules` after `updateDynamicRules` and labels the result `installed`. It records that actual request matching is not observed. The evidence engine cannot prove what a remote server received, stored or did.

## Retention and export

Events are stored locally in IndexedDB for the PWA or `chrome.storage.local` for the extension. Exports include the event data and chain links. The independent verifier is `npm run verify:evidence -- file.json` after building the TypeScript runtime.
