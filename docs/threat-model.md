# Sentinel Threat Model

## Assets

- SPL policies and policy versions.
- Rule compiler semantics and DNR deployment state.
- Extension runtime privileges and message handlers.
- PWA IndexedDB and extension local storage.
- Encrypted backup files and passphrases supplied by the user.
- Evidence records, hash links and previous known-good snapshots.

## Adversaries

- Malicious websites attempting to influence imported policy content.
- Malicious or compromised browser extensions.
- Malicious policy and backup files.
- Compromised or malicious dependencies / build tooling.
- Local malware or another process with access to the browser profile.
- Malicious or compromised software updates.
- A browser distribution that differs from tested Chromium behavior.

## Trust boundaries

| Boundary | Input | Controls |
|---|---|---|
| User file → policy parser | Untrusted JSON | Size limit, JSON parser, strict schema, unknown-field rejection, bounded arrays/strings |
| PWA → extension | Exported/imported SPL document | No privileged messaging bridge; extension revalidates independently |
| Options page → worker | Extension runtime messages | sender ID + extension URL check, typed command allowlist, strict policy validation |
| Policy IR → DNR compiler | Validated typed data | Bounded rule count, stable IDs, deterministic mapping, regex preflight |
| Worker → DNR API | Compiled instructions | Explicit user approval, reserved IDs, atomic replacement, installed-state inspection, rollback attempt |
| Local store → evidence verifier | Potentially modified records | Sequence, previous hash, timestamp and SHA-256 validation |
| Passphrase/file → backup cryptography | Untrusted user input | PBKDF2, random salt and IV, AES-GCM authentication tag, strict backup format |

## Attack scenarios and mitigations

### Malicious policy import

A policy may contain unknown executable-looking keys, malformed domains, huge arrays or conflicting rules. All imports are JSON data and pass a bounded validator. Unknown keys are errors; no input is evaluated as code.

### Domain matching confusion

Naive suffix matching can treat `notexample.com` as a child of `example.com`. Matching requires exact equality or a `.` label boundary. Exact host rules use an anchored browser-tested regex.

### Rule-ID collision or deletion of unrelated rules

Sentinel derives stable IDs from rule IDs and checks collisions. It replaces only IDs inside its reserved range and never removes other IDs.

### Failed deployment / service-worker termination

DNR replacement is atomic. A pending-operation record and previous managed-rule snapshot are persisted before deployment. Startup/installed recovery reconciles the pending snapshot against the browser's current managed rules. This recovery path still requires real interruption tests across browser versions.

### Extension message spoofing

Only messages from the same extension ID and extension URL are accepted. There is no content script or externally-connectable web origin in this release.

### Evidence tampering

The ledger detects partial or unsynchronized modifications. It does not protect against an attacker who can rewrite the entire database and recompute every hash. No trusted checkpoint or signature is used.

### Backup confidentiality

An explicit user-triggered backup uses PBKDF2-SHA256 and AES-256-GCM with fresh random salt and IV. The live database remains plaintext. Malware executing with same-origin / same-extension privileges is outside the protection offered by backup encryption.

## Residual risks

- Compromised browser/extension update channel.
- Browser bugs or different DNR semantics on Chromium derivatives.
- Concurrent extensions changing network outcomes.
- Local profile compromise.
- Social engineering causing the user to approve harmful rules.
- Misinterpretation of `installed` as per-request enforcement.

## Out of scope

OS-wide traffic, non-browser applications, firmware, remote server compliance, ISP visibility, anonymity guarantees and a complete browser fingerprint defense.
