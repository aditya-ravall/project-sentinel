# Known Limitations — 0.1.4

## Product / policy format

- SPL 1.0 is strict JSON only; YAML parsing is not implemented.
- The SPL subject is limited to `network_request`.
- The only action values are `block`, `allow`, and `report`.
- Visual rule builder only adds a rule; complete existing-rule drag/drop editing and complex GUI form synchronization are not implemented.
- No time, initiator, resource-type, path, method, cookie, header or content conditions are exposed in SPL.

## Browser enforcement

- Chromium Manifest V3 only. Minimum declared version is 101 because the adapter uses `requestDomains`.
- Firefox adapter is a placeholder and is not functional.
- The adapter supports domain block and allow rules, plus exact-host regex matching when preflight passes.
- The extension's DNR permission is a browser permission that produces an install-time warning. It does not request host access permission separately.
- Request-by-request matched-rule telemetry is not enabled; `declarativeNetRequestFeedback` is not requested.
- `getDynamicRules` proves that rules appear in the browser's dynamic rule store, not that any individual production request has been acted upon.
- Browser managed settings, other extensions, VPNs, proxies and network layers can affect actual outcomes.
- PWA-to-extension integration is manual export/import; no privileged origin bridge exists.

## Local data and evidence

- PWA uses IndexedDB and extension uses `chrome.storage.local`; neither live store is encrypted at rest.
- Encrypted backup is user-triggered only.
- Hash chain has no external witness, trusted timestamp or signing key.
- Full local database rewrite can defeat the local hash-chain integrity check.
- PWA vault deletion does not remove extension-installed DNR rules.
- Extension disable removes only rules in its reserved ID range; other extension rules are untouched.

## UI and accessibility

- PWA is native HTML/CSS/ES modules rather than React/Vite because package registry access was unavailable during initial build and no cached dependencies were present.
- No formal WCAG 2.2 AA assessment has been performed.
- Mobile layout is responsive but device-specific accessibility testing remains necessary.
- No chart or graph renderer is implemented; the exposure map is an honest empty state.

## Security / release

- No independent penetration test or cryptographic review.
- No full OWASP ASVS verification.
- No Chrome Web Store publication, signed update process or production release pipeline.
- CI workflow and deployment automation are not fully configured.
- Browser E2E test is environment-dependent and must be run on actual supported Chrome/Chromium releases before release.

## Prior art

The broad concept overlaps existing projects and standards, especially ProtoConsent and P3P/APPEL. Sentinel has not established patent novelty or freedom to operate.


## Verification environment note

The real Chromium extension end-to-end test is present at `tests/browser/chromium_extension_e2e.py`. It could not execute here because the supplied system policy sets `ExtensionInstallBlocklist: ["*"]` and blocks all extension installation. This is reported as skipped, not passed. The service-worker transaction tests use a mocked `chrome.*` API and do not substitute for a live browser test. Run `npm run test:e2e` on an unmanaged Chromium profile before release.

## Public hosting

- The PWA is statically deployable to HTTPS hosting; the repository includes GitHub Pages, Cloudflare Pages, Netlify and Vercel configurations. Actual publication still requires a user-controlled hosting account and repository connection.
- No custom domain, DNS, certificate ownership, hosting quota or provider uptime is included in this source release.
- The Chromium extension is a developer-loadable MV3 package; it is not store-published or signed for automatic updates.
