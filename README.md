# OI Games

This is the static support site for players of Labyrinth. The current build is a local routing preview. It contains no playable game, rulebook, shop or production artwork. The release guard blocks publication of the preview.

## Run locally

Use Node.js 24.24.0 with its bundled npm 11.21.3 on Windows or Linux. The versions are pinned in `.nvmrc` and `package.json`. Use a fresh directory for a second checkout.

```sh
git clone https://github.com/karnauhov/oigames.info.git
cd oigames.info
node --version
npm --version
npm ci
npm test
npm run preview
```

Open [the Spanish rules route](http://127.0.0.1:4321/es/labyrinth/rules/) directly, then remove the trailing slash and reload. Use the port printed by Astro if 4321 is taken. Stop with Ctrl+C. For development run `npm run dev`. On PowerShell you can use `npm.cmd` for all commands.

| Command | Result |
| --- | --- |
| `npm run check` | Validates the route and translation contract and runs rejection tests. |
| `npm run build` | Checks input, generates directory indexes in `dist/`, inspects the exact output tree and probes it over HTTP. |
| `npm run verify` | Repeats file and HTTP checks on the existing output. |
| `npm test` | Runs check and build. The temporary server binds only to loopback and stops after verification. |
| `npm run release:check` | Stops on prerelease versions and preview files. A failure is expected for this revision. |

The five routes are `/`, `/lang/`, `/en/labyrinth/rules/`, `/es/labyrinth/rules/` and `/uk/labyrinth/rules/`. Each has its own HTML file. The only other output is `assets/probe.svg`. The verifier prints a SHA-256 digest of sorted file paths and bytes. Use the same base path when comparing builds.

Check the GitHub project path with `SITE_BASE=/oigames.info/ npm test` on Linux. On PowerShell set `$env:SITE_BASE = '/oigames.info/'` before running `npm test`. Keep that value for preview. Clear it with `Remove-Item Env:SITE_BASE` and rebuild to restore the root path. The path base alone does not configure hosting or DNS.

## Change the site

- Put game identifiers in `src/data/games.json` and language strings in `src/locales/`. Keep the same keys for English, Spanish and Ukrainian. Use `uk` for Ukrainian.
- Build routes under `src/pages/`, shared markup in `src/components/` and path helpers in `src/site.mjs`. Update the independent route expectations in `scripts/check.mjs` and tests in `tests/` together.
- Only add reviewed, optimized web assets to `public/`. Astro copies this directory as-is. Update the output allowlist and asset checks in `scripts/verify.mjs` deliberately. Preserve exact case even on Windows.
- Keep source archives, account records, raw illustrations, media masters, private game content, credentials and diagnostic captures outside the public tree. Inspect the staged diff, file metadata and history before a push. Never package the checkout for Pages.
- The lockfile fixes the dependency tree. The temporary `css-what` override brings the SVG toolchain to 8.1.0. Recheck it when upgrading Astro or SVGO. Dependency install scripts are disabled in `.npmrc`.

## Manual release and rollback

Neither workflow runs on a push or pull request. A manual check has read-only access. A release always rebuilds and tests the selected main revision, even if a separate check passed.

1. Replace the probe pages and image with approved material, adapt the output tests and remove preview-only indexing restrictions. Keep the release checks. Set a stable semantic version in both package files. Use patch versions for fixes, minor versions for additions and major versions for incompatible changes to published routes.
2. Before the first approved deployment, set the Pages source to **GitHub Actions** and restrict the **github-pages** environment to `main`. Require a deployment review if available. Confirm the intended site address separately. The workflow never enables Pages or changes DNS.
3. In **Actions**, run **Check static site** on `main`. Confirm that both base paths pass. Review the full commit SHA, output paths and digests. Record the last working SHA, version, base path, digest and deployment URL before proceeding.
4. Choose **Release to Pages**, select `main` and enter the full reviewed SHA. A different branch or mismatched SHA skips the jobs. The build reads the configured Pages path and runs the tests and release guard before uploading only `dist/`. The deploy job has no checkout and uses only that attempt's artifact. Only this job can write Pages and request an identity token.
5. Check the deployment URL, a nested route with and without its trailing slash, and an image. Record the working release. A skipped or cancelled job is not a successful release.

If a check fails, stop before deployment. Cancel an active run from its Actions page and withhold any pending environment approval. If deployment has started, verify the live result after cancellation. For rollback, restore the previous reviewed site and dependency lock through a reviewed revert on `main`. Keep current workflow protections. Run both checks again, compare the digest for the same base and release the new main SHA through the same manual procedure. Do not force-push, depend on an expired artifact or deploy a pull request.

See [GitHub's Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The site is for player support. Keep checkout, payments and account collection off this site.

## Code and assets

The Astro scaffold and the three-dot test SVG were made for this repository. No code, fonts, text or artwork were imported from the earlier site. The preview uses system fonts. Third-party dependencies retain their respective licenses.

**Code.** No additional reuse license is granted for the original site code. Follow GitHub's terms for public repositories and ask the rights holder before redistribution.

**Game content and artwork.** Names, rules, illustrations and media remain with their respective rights holders. Permission to use a file in a game does not establish permission to distribute it on the web. Record the source, rights, web permission and required attribution for each asset before adding it.
