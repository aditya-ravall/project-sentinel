# Privacy Specification — Initial Release

## Data processed

- User-authored privacy policies and policy versions.
- Policy simulator inputs entered by the user.
- Local operation/evidence records.
- User-selected policy and backup files.
- Browser extension deployment state and rule snapshots.

## Data not intentionally collected

- No user account, email, browsing history, page content, cookies, form fields, camera, microphone or clipboard data.
- No mandatory analytics or telemetry.
- No remote database, AI API, tracker feed or threat-intelligence provider.
- No automatic upload of local files or policy files.

## Storage boundaries

- PWA policies and evidence are stored in IndexedDB for the current origin/profile.
- Extension rules and receipts use `chrome.storage.local` and Chromium's DNR store.
- The PWA has no extension privileges and cannot control the extension.
- Encrypted backups are explicit user-triggered downloads.

## External communications

The core PWA makes no application API calls. The PWA service worker fetches same-origin static resources only. The extension performs no remote fetches. Browser update and extension installation traffic is controlled by the browser/vendor and is outside Sentinel's application data plane.

## Retention and deletion

The PWA provides a user-triggered local vault deletion. That action does not remove DNR rules already installed by the extension. The extension offers a separate disable action. There is no automatic retention policy in the current release.

## Encryption caveat

Encrypted backup protects the exported backup file only. It does not encrypt active IndexedDB or `chrome.storage.local` records, and it does not protect against malicious same-origin or same-extension code.
