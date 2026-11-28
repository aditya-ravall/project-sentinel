# Privacy Model

## Default behavior

Sentinel has no account, backend, analytics endpoint, mandatory API provider or telemetry. The PWA app shell is self-hosted/static and its service worker only caches same-origin assets. The extension does not make network requests to external providers.

## Stored data

PWA: user-authored policies, policy versions, settings and local PWA event records in IndexedDB.

Extension: active policy metadata, last-known-good rule snapshot, pending deployment state and evidence records in `chrome.storage.local`; DNR instructions in the browser's extension rule store.

## Data not read

The extension does not request tabs, browsing history, cookies, scripting, page content, clipboard, camera or microphone permissions. It does not install a content script. DNR handles network matching declaratively.

## Export and deletion

The user initiates policy export, evidence export and encrypted vault backup. The PWA's delete operation removes only PWA IndexedDB data. The extension's disable function separately removes Sentinel-managed DNR rules. Uninstalling the extension follows browser-controlled storage semantics.

## Limits

Local-first is not the same as encrypted-at-rest. Browser profile data may be readable to local processes or software with access to the profile. Browser updates and browser vendor communications are outside Sentinel's application-level network behavior.
