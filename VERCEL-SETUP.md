# Vercel setup summary

Project Sentinel's deployable web application is `dist/pwa`. It is built from the TypeScript runtime and the PWA source by `npm run build:pwa`.

The root `vercel.json` now specifies:

```json
{
  "installCommand": "npm ci",
  "buildCommand": "npm run build:pwa",
  "outputDirectory": "dist/pwa"
}
```

It also defines security headers. Vercel must run from the repository root. Do not set the project root to `apps/pwa`, because the build uses the shared runtime in `packages/runtime`.
