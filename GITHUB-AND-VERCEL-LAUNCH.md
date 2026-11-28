# Project Sentinel - GitHub and Vercel launch

**Project owner:** Aditya Raval · [adityaraval.in](https://adityaraval.in)

## 1. Publish the source to GitHub

The connected GitHub publishing integration can update files in existing repositories, but cannot create a new repository. Create the new public repository once:

1. Open <https://github.com/new?name=project-sentinel> while signed in as `aditya-ravall`.
2. Repository name: `project-sentinel`.
3. Select **Public**.
4. Leave **Add a README**, **.gitignore**, and **license** unchecked. The release already contains these files.
5. Create the repository.
6. Extract the complete Project Sentinel release ZIP.
7. Open PowerShell in the extracted project root (the directory containing `package.json`).
8. Run `.\PUBLISH-TO-GITHUB.ps1` in PowerShell.

The script initializes Git if needed, sets the origin to `https://github.com/aditya-ravall/project-sentinel.git`, commits the source and pushes `main`. Git for Windows and Git Credential Manager authentication are required.

Expected repository URL: <https://github.com/aditya-ravall/project-sentinel>

## 2. Deploy the PWA directly to Vercel

The repository root contains `vercel.json`. It configures:

- Install command: `npm ci`
- Build command: `npm run build:pwa`
- Output directory: `dist/pwa`
- Security response headers

For a direct first deployment from your extracted folder:

1. Open PowerShell in the project root.
2. Run `.\DEPLOY-TO-VERCEL.ps1`.
3. Sign in to Vercel when the CLI asks.
4. Follow the first-run prompts to create/select the project and confirm the production deployment.
5. Open and test the Production URL reported by Vercel.

Alternatively, after the GitHub repository is published, open <https://vercel.com/new>, import `aditya-ravall/project-sentinel`, keep Root Directory at `./`, and use the settings in `vercel.json`. Git-connected projects can create Preview deployments for branches/PRs and production deployments from their configured production branch. See <https://vercel.com/docs>.

No credentials or secrets belong in this repository. The PWA is static and does not require environment variables.

## 3. Connect the custom domain (optional)

After a production deployment is Ready, add a domain such as `sentinel.adityaraval.in` in Vercel Project Settings → Domains. Follow the exact DNS records Vercel gives you. Do not guess DNS records or remove existing portfolio records. Keep `adityaraval.in` serving your personal portfolio.

## 4. Release and scope

The deployed PWA is a policy authoring/simulation interface. Browser enforcement is provided by the separate Chromium MV3 extension for the supported network-domain rule subset and requires explicit user approval. Firefox and OS-wide enforcement are not implemented. Sentinel is a prototype/public preview and has not undergone an independent security audit or browser-store review.
