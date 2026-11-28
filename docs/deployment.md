# Deployment Guide — Project Sentinel 0.1.4

## 1. Build locally

Prerequisites: Node.js 22+ and npm. From the repository root:

```bash
npm ci
npm run lint
npm test
npm run build
```

The build is OS-independent. It produces:

- `dist/pwa/` — static PWA with compiled shared runtime and hosting headers.
- `dist/chromium-extension/` — unpacked Chromium Manifest V3 extension.
- `dist/sentinel-pwa-0.1.4.zip` — compressed PWA package.
- `dist/sentinel-chromium-extension-0.1.4.zip` — compressed extension package.
- `dist/RELEASE-MANIFEST.json` — SHA-256 inventory for built PWA, extension and ZIP assets.

ZIP generation uses Node core modules and does not require a system ZIP utility.

## 2. Local launch

```bash
npm run dev
```

Open `http://localhost:4173`. The server binds to `0.0.0.0` for local network testing. To access it from a phone on the same Wi-Fi, use the development computer's LAN IPv4 address and port `4173`, and keep the process running. `localhost` and the LAN IP are separate origins and therefore have separate IndexedDB data.

To serve an existing build without rebuilding:

```bash
npm run serve:dist
```

The PWA is standalone. It does not install browser-wide network rules.

## 3. Static public hosting

Publish only the contents of `dist/pwa/`. No API server or database is required. Use HTTPS; service workers and PWA installability require a secure context (localhost is the local-development exception).

### GitHub Pages

1. Push the repository to GitHub on `main` or `master`.
2. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy-pages.yml` builds `dist/pwa` and deploys it after branch pushes or a manual workflow dispatch.
4. Use the URL shown in the workflow's `github-pages` environment.

The site is publicly accessible after publication. Review the repository for private information before enabling Pages.

### Cloudflare Pages

For Git integration, use repository root as the root directory, `npm ci && npm run build:pwa` as the build command and `dist/pwa` as the output directory. The `wrangler.jsonc` file records the Pages output directory; `_headers` in `apps/pwa/` is copied to the deployment output.

For Direct Upload, build locally and upload `dist/pwa/` using the Cloudflare dashboard or authenticated Wrangler CLI. Direct Upload does not itself create a Git-connected build pipeline; choose Git integration when automatic repository deployments are required.

### Netlify

Import the repository. `netlify.toml` provides the build command, output directory and security response headers.

### Vercel

Import the repository into Vercel. `vercel.json` declares the PWA build command, output directory and security response headers.

### Other static hosts

Upload the contents of `dist/pwa/` to an HTTPS static host. The host must serve JavaScript ES modules and `.webmanifest` with appropriate MIME types, preserve relative paths and allow service-worker registration in the deployed scope. The app uses hash navigation and does not require a server-side SPA rewrite.

Free-tier limits, account eligibility, bandwidth quotas, domain charges and deployment limits are controlled by each provider and may change. No hosting account or token is included in the source package.

## 4. Install Chromium extension

1. Run `npm run build:extension`.
2. Open `chrome://extensions` in Chrome or a compatible Chromium browser.
3. Enable **Developer mode**.
4. Choose **Load unpacked**.
5. Select the absolute folder `dist/chromium-extension/`.
6. Open the Sentinel extension menu and choose **Open enforcement dashboard**.
7. Import a SPL JSON policy exported from the PWA or load the sample.
8. Validate and inspect the preview.
9. Explicitly approve deployment.

The extension requests `storage` and `declarativeNetRequest`. It does not request broad host access, cookies, history, tabs, page scripting or production request-feedback permission.

## 5. Disable and rollback

Use **Disable Sentinel rules** to remove rules only from Sentinel's reserved DNR ID range. Use **Restore previous rule set** to apply the last saved managed snapshot. These operations do not change rules owned by other extensions.

## 6. Release / store publication

The ZIP is an unpacked developer distribution, not a signed browser-store package. Chrome Web Store and Edge Add-ons publication still require publisher accounts, store-specific disclosures, icons/assets, reviewer instructions, privacy declarations and marketplace review. No store listing has been submitted by this repository build.

## 7. Recovery

Keep a copy of the last release folder and source revision. If a new extension version fails, load the previous tested folder and inspect the dynamic rule store. The extension rollback control restores the previous Sentinel-managed snapshot; it is not a browser-profile backup.
