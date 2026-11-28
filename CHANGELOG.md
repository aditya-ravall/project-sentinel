## 0.1.4 — 2026-11-29

- Added Aditya Raval’s supplied portrait to the dedicated Founder section in the PWA and Chromium extension.
- Bundled the portrait as a local asset and included it in the PWA offline app shell.
- Bumped the application and extension release version to 0.1.4.

# Changelog

## 0.1.4 — 2026-11-29

- Added a dedicated FOUNDER navigation group and in-app Aditya Raval profile/story view inside the PWA.
- Kept a standalone founder story page for direct sharing and offline access.
- Added direct links to https://adityaraval.in from the PWA, extension dashboard and extension popup.
- Included the founder page in the PWA offline app shell and extension package.
- Bumped the release version and refreshed Windows/macOS/Linux launch and packaging documentation.


## 0.1.1 — 2026-11-29

Cross-platform release and deployment hardening:

- Fixed Windows compiler invocation by resolving the local TypeScript JavaScript entry point and providing a Windows-safe global fallback.
- Replaced Unix-only ZIP packaging with a deterministic Node.js core ZIP writer.
- Added SHA-256 release inventory covering the PWA, extension and generated archives.
- Reworked development server path validation for Windows/macOS/Linux and added HTTP method, MIME, traversal and missing-asset handling.
- Added security response headers to development and static hosting configurations.
- Added GitHub Pages deployment workflow, Cloudflare Pages configuration and Netlify build configuration.
- Added server smoke tests and cross-platform CI for Ubuntu and Windows.
- Pinned TypeScript 5.8.3 as a development dependency and committed its lockfile entry.

## 0.1.0 — 2026-11-29

Initial local-first MVP:

- Strict JSON SPL 1.0 validator and normalized policy model.
- Deterministic policy evaluator with protected-block precedence.
- Chromium MV3 DNR compiler and extension control panel.
- Atomic dynamic-rule replacement, installed-rule inspection and rollback snapshot.
- Local IndexedDB PWA, policy simulator and responsive navigation.
- SHA-256 hash-chain evidence ledger.
- AES-256-GCM encrypted backup export/import.
- Initial unit, integration-contract and adversarial test suites.
- Preliminary prior-art and patent landscape report.
