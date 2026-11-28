$ErrorActionPreference = 'Stop'
$repoUrl = 'https://github.com/aditya-ravall/project-sentinel.git'

Write-Host ''
Write-Host 'PROJECT SENTINEL - GITHUB PUBLISH' -ForegroundColor Cyan
Write-Host 'Repository target: aditya-ravall/project-sentinel' -ForegroundColor Gray
Write-Host ''

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw 'Git is not installed. Install Git for Windows, reopen PowerShell, then rerun this script.'
}

if (-not (Test-Path '.\package.json')) {
  throw 'Run this script from the Project Sentinel root folder (the folder containing package.json).'
}

# The repository must be created empty at https://github.com/new?name=project-sentinel
# Do not initialize it with a README, .gitignore, or license.
if (-not (Test-Path '.\.git')) {
  git init
  if ($LASTEXITCODE -ne 0) { throw 'git init failed.' }
}

$existingOrigin = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $existingOrigin) {
  if ($existingOrigin -ne $repoUrl) {
    git remote set-url origin $repoUrl
    if ($LASTEXITCODE -ne 0) { throw 'Could not update the origin remote.' }
  }
} else {
  git remote add origin $repoUrl
  if ($LASTEXITCODE -ne 0) { throw 'Could not add the GitHub origin remote.' }
}

git branch -M main
if ($LASTEXITCODE -ne 0) { throw 'Could not set branch to main.' }

git add --all
if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }

$staged = git diff --cached --quiet
if ($LASTEXITCODE -eq 1) {
  git commit -m 'Release Project Sentinel 0.1.4'
  if ($LASTEXITCODE -ne 0) { throw 'Git commit failed. Configure your Git author identity and rerun.' }
} elseif ($LASTEXITCODE -gt 1) {
  throw 'Could not inspect staged changes.'
}

git push --set-upstream origin main
if ($LASTEXITCODE -ne 0) {
  throw 'Push failed. Ensure the GitHub repository exists, is empty, and you are authenticated in Git Credential Manager.'
}

Write-Host ''
Write-Host 'Published source to https://github.com/aditya-ravall/project-sentinel' -ForegroundColor Green
