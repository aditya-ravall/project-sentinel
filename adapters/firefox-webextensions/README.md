# Firefox WebExtensions Adapter — Not Implemented

This directory is an architecture placeholder only. No Firefox extension package, API calls, manifest or working enforcement path is provided. Do not claim Firefox support based on the shared TypeScript policy runtime.

Implementation gate:

1. Review current official Firefox `declarativeNetRequest` and `webRequest` support.
2. Build a browser-specific capability registry from actual APIs and permission semantics.
3. Compile only capabilities that Firefox exposes.
4. Add a real Firefox extension package and browser integration tests.
5. Keep unsupported policy actions explicit.
