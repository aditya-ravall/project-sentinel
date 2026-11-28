# Engineering Decisions

**Date:** 2026-11-29

## Environment inspection

- Workspace had no pre-existing project repository; only the supplied prompt was present.
- Node.js 22.16.0 and npm 10.9.2 available.
- Global TypeScript 5.8.3 available.
- pnpm not installed.
- Chromium and Python Playwright available in the execution environment.
- npm package registry lookup timed out, and the npm cache was empty.

## Decisions

1. Use npm scripts and no runtime npm dependencies for the first working release. This keeps the build reproducible in the restricted environment and avoids an unverified package-install path.
2. Use native HTML, CSS and ES modules for the PWA and extension control panel rather than an unbuildable React/Vite scaffold. The supplied architecture listed React/Vite, but package registry access was unavailable and no React/Vite install was present. This is a deliberate implementation deviation, not a claim of stack compliance.
3. Keep the shared core strongly typed TypeScript and compile with the available global `tsc`.
4. Define SPL 1.0 as strict JSON only. YAML parsing is deferred; no custom YAML parser is introduced.
5. Restrict the first browser adapter to Chromium Manifest V3 DNR. Firefox is an interface/compatibility research item only.
6. Start with manually authored domain block/allow rules. No tracker intelligence feed, cookies API, tracking parameter cleanup, host permission, per-request feedback permission or OS-level module is added.
7. Keep PWA and extension data boundaries separate. No privileged cross-origin integration is implemented; users export/import policy JSON between the PWA and extension.
8. Represent installation with `installed` evidence, not `verified` request blocking. The extension queries `getDynamicRules` and documents the absence of request-by-request feedback.
9. Use a SHA-256 hash chain as tamper-evidence only. No signature or remote checkpoint is claimed.
10. Encrypt portable backup files with Web Crypto; do not claim that live IndexedDB or extension storage is encrypted.
11. Use MIT for the original project code, subject to future legal review and explicit third-party attribution.
12. Treat current prior art, especially ProtoConsent, as substantial overlap. Do not make global originality or patentability claims.

13. The Chromium MV3 system integration test is implemented with Python Playwright. In this execution environment it is skipped because the system-managed Chromium policy blocks all extensions (`ExtensionInstallBlocklist: ["*"]`). We do not bypass that policy. Mocked service-worker tests exercise approval, DNR replacement, rollback, failure preservation, evidence and message-origin rejection separately.
14. IndexedDB schema version 2 creates dedicated compiled-rule, capability, enforcement-event and checkpoint stores so the local vault is ready for subsequent adapter work; current release features do not yet populate every store.
