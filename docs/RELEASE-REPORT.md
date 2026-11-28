# Project Sentinel 0.1.4 — Founder Portrait Release Report

**Product:** PROJECT SENTINEL  
**Founder & CEO:** Aditya Raval  
**Official website:** https://adityaraval.in  
**Release:** 0.1.4  
**Date:** 2026-11-29

## Release changes

- Added the founder-provided portrait to the dedicated Founder section in the PWA.
- Added the same portrait to the standalone PWA founder story and Chromium extension founder page.
- Stored optimized JPEG copies as local project assets; no third-party image host is required.
- Added the PWA portrait to the service-worker app shell so it is available offline after installation/cache population.
- Bumped the application and Chromium extension version to 0.1.4.
- Preserved creator attribution and direct links to Aditya Raval's official website.

## Build outputs

- `dist/pwa/` — static PWA for HTTPS hosting.
- `dist/chromium-extension/` — unpacked Chromium Manifest V3 extension.
- `dist/sentinel-pwa-0.1.4.zip` — PWA package (29 files).
- `dist/sentinel-chromium-extension-0.1.4.zip` — extension package (27 files).
- `dist/RELEASE-MANIFEST.json` — SHA-256 inventory for 58 staged release artifacts.

## Verification performed

| Check | Result |
|---|---:|
| Automated unit, integration and adversarial tests | 51 passed, 0 failed |
| JavaScript syntax checks | 19/19 passed |
| TypeScript strict compilation | Passed |
| PWA/extension build | Passed |
| Founder portrait asset in PWA and extension output | Passed |
| Portrait in PWA offline app shell | Passed |
| Founder portrait served by local HTTP server with `image/jpeg` content type | Passed |
| Release artifact SHA-256 inventory | Generated; verified during integration tests |

## Not claimed

- A managed real-browser Chromium extension E2E run was not completed in this environment.
- No independent security audit or production certification has been performed.
- No public hosting deployment or extension-store publication is implied by this source release.
- The PWA is a policy authoring/simulation interface; the Chromium extension enforces only the documented supported network-domain rules. Firefox and OS-wide enforcement are not implemented.

## Launch

Extract the full release ZIP and run `launch-sentinel.cmd` on Windows, or `./launch-sentinel.sh` on macOS/Linux. Then open `http://localhost:4173`. The dedicated **FOUNDER → Aditya Raval** section displays the founder portrait and links to `https://adityaraval.in`.
