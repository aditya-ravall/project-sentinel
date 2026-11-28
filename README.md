# PROJECT SENTINEL

**Your digital identity. Your devices. Your rules. Your control.**

**Live public preview:** https://project-sentinel-mu-ashen.vercel.app

**Source code:** https://github.com/aditya-ravall/project-sentinel

Project Sentinel is a local-first privacy policy authoring and enforcement prototype. It converts a strict, user-authored JSON policy into deterministic decisions and, where supported, Chromium Manifest V3 Declarative Net Request rules. The extension inspects its installed rules and records local evidence receipts with explicit verification limits.

**Founded and led by [Aditya Raval](https://adityaraval.in) — Founder & CEO of Project Sentinel.**

Open the dedicated **FOUNDER → Aditya Raval** section inside the PWA to read the founder story, or visit [adityaraval.in](https://adityaraval.in).

> **Release status — 0.1.4:** deployable public preview. This is not a production security product, formal audit, universal privacy shield, or claim of originality. The product's enforcement scope is deliberately limited to supported Chromium network-domain rules.

## Included in this release

- Strict JSON SPL 1.0 parsing and validation. Unknown fields and executable-looking extra data are rejected.
- Hostname normalization, exact-host and domain-plus-subdomain matching.
- Deterministic policy evaluation, protected-block precedence, conflict handling and explanations.
- Typed Chromium DNR compilation with stable rule IDs and explicit capability reporting.
- A Chromium Manifest V3 extension with explicit approval, rule preflight, atomic dynamic-rule replacement, installed-rule inspection, pending-operation recovery and rollback snapshot.
- A standalone responsive PWA with local IndexedDB, policy editor, rule-add form, simulator, capability matrix, evidence ledger, encrypted backup export/import, offline app shell and a dedicated in-app founder section featuring Aditya Raval’s local portrait and direct website link.
- SHA-256 hash-linked evidence receipts and an independent JSON evidence verifier.
- Cross-platform build packaging, SHA-256 release manifest and static-host deployment configurations.

## Requirements

- Node.js 22 or newer.
- npm 10 or newer (bundled with supported Node.js releases).
- Internet access on the first dependency install so npm can fetch the pinned TypeScript compiler. Runtime dependencies: none.

## Run locally (Windows, macOS or Linux)

```bash
npm ci
npm run dev
```

Open `http://localhost:4173`. Keep the terminal process running while using the PWA. On PowerShell, use the same commands from the project root directory (the directory containing `package.json`).

## Build release artifacts

```bash
npm ci
npm run lint
npm test
npm run build
```

The build is cross-platform and creates:

- `dist/pwa/` — static PWA ready for HTTPS hosting.
- `dist/chromium-extension/` — unpacked Chromium MV3 extension.
- `dist/sentinel-pwa-0.1.4.zip` — static PWA package, including the standalone founder page; the in-app founder section is part of index.html.
- `dist/sentinel-chromium-extension-0.1.4.zip` — extension package.
- `dist/RELEASE-MANIFEST.json` — SHA-256 hashes for release files.

ZIP creation uses Node.js core modules; it does not depend on the Unix `zip` utility. `npm run serve:dist` serves the built PWA on port 4173.

## Publish the PWA

The PWA is a static site; no server-side database, account system, API or paid service is required. Deploy only the contents generated in `dist/pwa/`.

### GitHub Pages (automated)

1. Push this repository to GitHub on the `main` or `master` branch.
2. In repository **Settings → Pages**, set the source to **GitHub Actions**.
3. The included `.github/workflows/deploy-pages.yml` builds and deploys the PWA on each push to those branches, or when manually triggered.
4. The deployment URL is shown in the workflow's `github-pages` environment.

GitHub Pages publishes the site publicly. Check repository contents for secrets or private material before enabling it.

### Cloudflare Pages (Git integration)

Create a Pages project connected to this repository and configure:

- Build command: `npm ci && npm run build:pwa`
- Build output directory: `dist/pwa`
- Root directory: repository root

The root `wrangler.jsonc` and PWA `_headers` file are provided as deployment configuration. For manual deployment, run `npm ci`, `npm run build:pwa`, authenticate Wrangler, create a Pages project, then deploy `dist/pwa/` with `wrangler pages deploy`.

### Netlify

The included `netlify.toml` sets the build command, publish directory and security response headers. Import the repository into Netlify and use the detected configuration.

### Vercel

The included `vercel.json` configures the static build output and security response headers. Import the repository into Vercel and deploy with the detected settings.

### Other static hosts

Upload the *contents* of `dist/pwa/` to any HTTPS static host that supports JavaScript ES modules, correct `.webmanifest` MIME type, and service-worker scope. The PWA uses relative paths and is designed to run at a domain root or repository subpath. PWA installation and offline support require a secure context (HTTPS, or localhost during local development).

Hosting-provider quotas, free-tier eligibility and custom-domain costs are controlled by each provider and can change. The live public preview is hosted on Vercel at https://project-sentinel-mu-ashen.vercel.app. The Chromium extension remains a separate installable package and is not deployed as part of the PWA website.

## Install the Chromium extension

```bash
npm ci
npm run build:extension
```

Then:

1. Open `chrome://extensions` in Chrome or a compatible Chromium browser.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Select `dist/chromium-extension`.
5. Open the Sentinel toolbar icon → **Open enforcement dashboard**.
6. Import a `.spl.json` policy exported from the PWA.
7. Validate, inspect the rule preview and explicitly approve deployment.

Full details: [apps/extension-chromium/INSTALL.md](apps/extension-chromium/INSTALL.md).

This is an unpacked extension build. Chrome Web Store and Edge Add-ons submissions, signing/distribution, store-policy declarations and review have not been performed.

## Transfer a policy from PWA to extension

The PWA and extension deliberately do not share privileged cross-origin messaging. In the PWA, use **Privacy Constitution → Export JSON**. In the extension options page, choose **Choose JSON**, load the exported file, validate it and approve deployment. Each side validates the document independently.

## Commands

| Command | Purpose |
|---|---|
| `npm ci` | Install exact locked development dependencies |
| `npm run dev` / `npm run launch` | Build and serve PWA on port 4173 |
| `npm run build` | Compile runtime and package PWA + extension |
| `npm run build:pwa` | Build PWA and its ZIP archive |
| `npm run build:extension` | Build extension and its ZIP archive |
| `npm run serve:dist` | Serve the already-built PWA |
| `npm run typecheck` | Strict TypeScript typecheck |
| `npm run lint` | JavaScript syntax checks and TypeScript typecheck |
| `npm test` | Unit, integration, build-artifact and adversarial tests |
| `npm run test:e2e` | Real Chromium extension test harness; depends on local Playwright/Chromium availability and extension-install policy |
| `npm run verify:evidence -- file.json` | Verify an exported evidence chain |

## Policy format

SPL is strict JSON version 1.0. YAML ingestion is not implemented. Example:

```json
{
  "version": "1.0",
  "policy": {
    "id": "personal-policy",
    "name": "My Privacy Constitution",
    "enabled": true,
    "rules": [
      {
        "id": "block-analytics",
        "subject": "network_request",
        "action": "block",
        "priority": 100,
        "when": { "request_domains": ["analytics.example"] },
        "scope": { "match": "domain_and_subdomains" },
        "protected": true,
        "require_confirmation": false
      }
    ]
  },
  "defaults": {
    "unsupported_capability": "report",
    "enforcement_failure": "notify"
  }
}
```

See [SPL-SPEC.md](specifications/SPL-SPEC.md) for exact semantics and limits.

## Capability boundary

| Feature | Status |
|---|---|
| User-defined network domain blocking | Implemented for Chromium DNR |
| User-defined network allow rules | Implemented for Chromium DNR; only relative to Sentinel rules |
| Exact hostname and subdomain matching | Implemented; exact regex is preflighted by Chromium |
| Policy simulation | Implemented offline; not a live network interception test |
| Installed rule inspection | Implemented; does not prove a real request was blocked |
| Report-only policy entries | Recognized but not enforced |
| Tracking-parameter cleanup | Unsupported |
| Cookie inspection/rewrite | Unsupported |
| Production per-request match telemetry | Not enabled; no feedback permission requested |
| Firefox enforcement | Not implemented |
| File metadata transformation | Not implemented |
| OS-wide or other-app enforcement | Unsupported |
| Encrypted live database | Not implemented; only exported backups are encrypted |
| Remote/cloud backend | Not implemented and not required |

## Security and privacy notes

- No accounts, external API, analytics or telemetry are configured.
- The extension does not request broad host permissions, browsing history, cookies, tabs or page scripting.
- User policy data is parsed as data; it is never executed as code.
- Live PWA and extension storage is not encrypted at rest.
- SHA-256 hash chaining is tamper-evident relative to the local chain, not tamper-proof against a complete local database rewrite.
- A deployment receipt confirms installed browser rule configuration, not remote server behavior or every production request outcome.
- The project has not undergone an independent security audit, penetration test, formal ASVS assessment or store review.

Read [docs/threat-model.md](docs/threat-model.md), [docs/security-model.md](docs/security-model.md), [docs/known-limitations.md](docs/known-limitations.md) and [docs/RELEASE-REPORT.md](docs/RELEASE-REPORT.md).

## Originality

Existing work overlaps the broad idea. In particular, ProtoConsent describes local purpose-based privacy preferences, declarative network enforcement and observation. W3C P3P/APPEL are historical privacy-policy/preference prior art. A preliminary patent search identified adjacent documents. See [research/originality-report.md](research/originality-report.md). No global originality, patentability or freedom-to-operate claim is made.

## Repository layout

```text
apps/
  pwa/                       # standalone authoring/simulation app
  extension-chromium/        # MV3 enforcement control plane
packages/runtime/            # shared TypeScript policy/evidence runtime
adapters/                    # platform adapter notes/stubs
specifications/              # SPL, IR, adapter, evidence, security, privacy
research/                    # preliminary prior-art and competitor analysis
docs/                        # architecture, threat model, deployment, limitations
tests/                       # unit, integration, adversarial, browser
launch-sentinel.cmd         # one-step Windows launcher
launch-sentinel.sh          # one-step macOS/Linux launcher
.github/workflows/           # cross-platform CI + GitHub Pages deployment
netlify.toml                 # Netlify static-host configuration
vercel.json                  # Vercel static-host configuration
wrangler.jsonc               # Cloudflare Pages configuration
dist/                        # generated release outputs (after build)
```

## Licensing

Project Sentinel's original code is MIT-licensed. See `LICENSE`. The pinned TypeScript compiler is a development-only dependency and is not shipped as a runtime dependency.

## Launch helpers

- `GITHUB-AND-VERCEL-LAUNCH.md` — create the public source repository and deploy the PWA.
- `PUBLISH-TO-GITHUB.ps1` — initialize Git (when needed), configure the project remote, commit and push `main`.
- `DEPLOY-TO-VERCEL.ps1` — run lint/tests, authenticate with Vercel CLI and start a production deployment.
- `LINKEDIN-LAUNCH-POST.md` — copy-ready project announcement.

The dedicated source repository must first be created as an empty public repository at `aditya-ravall/project-sentinel`; the GitHub publishing script then pushes the current source tree.
