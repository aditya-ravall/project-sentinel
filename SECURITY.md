# Security Policy

Project Sentinel 0.1.4 is a development MVP and has not received an independent security audit.

## Reporting a vulnerability

Do not publish details of an exploitable issue involving policy imports, extension messaging, DNR deployment, local evidence or encrypted backups before maintainers have had an opportunity to assess it. Use the repository host's private vulnerability reporting mechanism when available. If private reporting is unavailable, contact the project maintainer through a separately verified channel before publishing details.

## Supported security scope

Please include the version, browser and OS, exact reproduction steps, impact, whether the issue requires local profile access, and any test policy or proof of concept with secrets removed.

## Known limitations

See `docs/known-limitations.md`. Local storage is not encrypted at rest. Hash-chain evidence is not tamper-proof against a full database rewrite. Installation receipts are not per-request enforcement proof.
