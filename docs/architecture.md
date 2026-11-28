# Project Sentinel Architecture

## 1. Product boundaries

Sentinel has two execution surfaces and one shared policy runtime.

```text
┌──────────────────────────────┐       SPL JSON export/import
│ Standalone PWA               │ ─────────────────────────────────┐
│ policy authoring / simulator │                                  │
│ IndexedDB / evidence         │                                  ▼
└──────────────────────────────┘                     ┌────────────────────────┐
                                                     │ Chromium MV3 extension │
┌──────────────────────────────┐                     │ options page           │
│ Shared TypeScript runtime    │ ◄────────────────── │ service worker         │
│ validation / IR / evaluator  │                     │ DNR deployment         │
│ compiler / crypto / evidence │                     │ chrome.storage.local   │
└──────────────────────────────┘                     └────────────┬───────────┘
                                                                 ▼
                                                   Chromium declarativeNetRequest
```

The PWA is unprivileged. It can author, validate, simulate, persist and export policy documents. It cannot deploy extension rules or intercept traffic. The extension options page is the authoritative browser enforcement control plane.

## 2. Shared runtime

`packages/runtime/src/` contains strict SPL validation, normalized policy types, deterministic evaluation, Chromium DNR compilation, hash-linked evidence, backup encryption and IndexedDB storage. TypeScript compiles with the globally available TypeScript compiler. The browser surfaces consume the generated ES modules.

The current normalized SPL representation is the MVP IR. A separate IR wire format is postponed until a second adapter requires different platform semantics.

## 3. PWA

`apps/pwa/` is a dependency-free static PWA using native ES modules and CSS. It offers a navigation shell, policy editor, visual rule-add form, validation, offline simulation, capability matrix, evidence ledger, encrypted backup and local data deletion. IndexedDB stores the policy and evidence documents. The service worker caches the same-origin app shell.

## 4. Chromium extension

`apps/extension-chromium/` contains a Manifest V3 extension. It requests only `storage` and `declarativeNetRequest`. It has no host permissions, content scripts, tabs, cookies, scripting, webRequest or matched-rule feedback permission.

The options page imports SPL JSON and asks for explicit deployment approval. The service worker revalidates input, compiles the policy, checks exact-host regex support, writes a pending-operation snapshot, atomically replaces Sentinel-managed DNR rules, queries the resulting rule store and commits local metadata. If a post-mutation step fails, it attempts to restore the previous managed rule snapshot.

Sentinel manages only DNR rule IDs in the reserved range 1,500,000,000–1,999,999,999. It never removes IDs outside that range.

## 5. DNR precedence

Ordinary SPL rules map to DNR priority `1,000,000 + priority`. Protected block rules map to `2,000,000 + priority`. This makes a protected block higher precedence than any ordinary allow/block rule in this SPL release. Equal-priority overlapping opposing rules are rejected during validation.

`domain_and_subdomains` uses DNR `requestDomains`, which matches the listed domain and subdomains. `exact` uses an anchored URL regex and is preflighted with `isRegexSupported` on the current browser.

## 6. Evidence

PWA and extension evidence are separate local stores. Each is a canonical JSON SHA-256 linked chain. Extension deployment receipts use post-deployment `getDynamicRules` inspection and are labeled `installed`, not `observed` or `verified request block`. The PWA ledger records only PWA-local actions.

## 7. Build/deployment model

No runtime third-party JavaScript dependencies are required. `scripts/build.mjs` compiles the TypeScript runtime and copies static output to `dist/pwa` and `dist/chromium-extension`. `npm run dev` builds then serves the PWA on port 4173. The extension folder is loaded unpacked from Chrome's extension page. The extension can be zipped for manual distribution; no store publication is implied.
