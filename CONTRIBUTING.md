# Contributing

Contributions should improve correctness, explainability, accessibility, privacy or reproducibility. Avoid adding features that imply capabilities the browser or operating system does not expose.

## Development

1. Fork the repository and create a focused branch.
2. Run `npm run typecheck`, `npm test` and `npm run lint`.
3. For extension changes, run `npm run test:e2e` on a supported Chromium build.
4. Update the relevant specification and known-limitations document.
5. Include a test that proves the behavior and a negative test for unsupported/failed behavior.

## Policy changes

SPL changes must be versioned. Do not silently alter matching, conflict or precedence semantics. Unknown fields remain rejected unless a versioned schema explicitly supports them.

## Security and privacy

Do not add mandatory telemetry, remote inference, broad host permissions or third-party APIs without a threat model and a clear user-visible purpose. Never store credentials in source control. Report vulnerabilities privately according to `SECURITY.md`.

## Prior art and attribution

New policy or adapter ideas require a prior-art note and source links. Do not claim originality based on implementation effort alone. Attribute third-party work and review license compatibility before copying code or assets.
