# Development Guide

## Prerequisites

- Node.js 22 or later (Node 20+ may work; only Node 22.16.0 was used here).
- npm 10+.
- TypeScript compiler available as `tsc` on PATH (the current workspace has TypeScript 5.8.3 globally).
- Chromium 101+ to load and test the MV3 extension.

No third-party npm runtime packages are required.

## Commands

```bash
npm run build       # compile shared runtime and stage PWA + extension
npm run dev         # build and serve PWA on http://localhost:4173
npm run typecheck   # strict TypeScript type-check
npm test            # unit + integration + adversarial suites
npm run test:unit
npm run test:integration
npm run test:adversarial
npm run test:e2e    # real Chromium extension workflow, if system browser works
npm run lint        # JS syntax checks + TypeScript type-check
```

## Repository responsibilities

- `packages/runtime/src`: authoritative SPL, evaluation, DNR compilation, evidence, crypto and storage logic.
- `apps/pwa`: standalone policy authoring PWA.
- `apps/extension-chromium`: MV3 options page, worker and manifest.
- `specifications`: semantics of formats and adapters.
- `tests`: runtime and browser workflow tests.
- `research`: prior-art references and novelty assessment.

## Testing policy

A test with a fake browser API is a unit/contract test, not real browser enforcement. Only `tests/browser/chromium_extension_e2e.py` attempts to load the unpacked extension into a real Chromium process. A skipped or unavailable real-browser test must be reported as unverified.
