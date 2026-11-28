# Chromium DNR Adapter

The working adapter lives in `apps/extension-chromium/`. This directory records the adapter contract and DNR-specific implementation constraints.

- Manifest V3.
- Chromium 101+ baseline because `requestDomains` is used.
- Permissions: `storage`, `declarativeNetRequest`.
- Dynamic rules only; Sentinel uses a reserved numeric ID range.
- Exact-host rules use `regexFilter` after `isRegexSupported` preflight.
- `updateDynamicRules` replaces Sentinel-managed rules atomically.
- `getDynamicRules` verifies the installed configuration.
- The build does not request `declarativeNetRequestFeedback`, so production request matches are not observed.

See `specifications/ADAPTER-SPEC.md` and `docs/architecture.md`.
