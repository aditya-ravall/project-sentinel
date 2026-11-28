$ErrorActionPreference = 'Stop'

Write-Host ''
Write-Host 'PROJECT SENTINEL - VERCEL PRODUCTION DEPLOY' -ForegroundColor Cyan
Write-Host ''

if (-not (Test-Path '.\package.json')) {
  throw 'Run this script from the Project Sentinel root folder (the folder containing package.json).'
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'Node.js and npm are required. Install Node.js 22 or newer, reopen PowerShell, then rerun.'
}

npm ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. Check your internet connection and npm registry access.' }

npm run lint
if ($LASTEXITCODE -ne 0) { throw 'Lint/typecheck failed; deployment stopped.' }

npm test
if ($LASTEXITCODE -ne 0) { throw 'Tests failed; deployment stopped.' }

if (-not (Get-Command vercel -ErrorAction SilentlyContinue)) {
  npm install --global vercel
  if ($LASTEXITCODE -ne 0) { throw 'Could not install the Vercel CLI.' }
}

vercel whoami *> $null
if ($LASTEXITCODE -ne 0) {
  vercel login
  if ($LASTEXITCODE -ne 0) { throw 'Vercel login did not complete.' }
}

# vercel.json sets npm ci, build:pwa, dist/pwa and security response headers.
vercel --prod
if ($LASTEXITCODE -ne 0) { throw 'Vercel production deployment failed. Read the CLI output above.' }

Write-Host ''
Write-Host 'Vercel reported a production deployment. Open the Production URL printed above and test the PWA.' -ForegroundColor Green
