# OI Games

The [OI Games website](https://www.oigames.info/) opens the games catalog at both `/` and `/games/`. A saved language only changes the catalog language. The [Labyrinth guide](https://www.oigames.info/labyrinth/) includes the rules, a first turn, a printable reference, 49 illustrated rooms and a video lesson in English, Spanish and Ukrainian. Prerelease builds ask search engines to skip indexing.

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
| `npm run release:check` | After building, checks that preview pages opt out of indexing and stable releases exclude the probe. |

The printed entries are `/`, `/lang/` and `/labyrinth/`. Localized pages under `/{en,es,uk}/labyrinth/` include `turn/`, `rules/#turn`, `cards/`, `cards/b4/` and `print/`. The client preserves links from earlier editions including `ua` and the hash routes. The main rules and directory work without JavaScript. At 56em the guide uses two columns. For a case-sensitive Pages deployment, build on Linux to include separate uppercase directories for LANG and LABYRINTH. Windows resolves those spellings to the same files locally. The verifier checks the file list, OI Games favicon, links, fragments and sitemap and prints a SHA-256 digest.

Check the GitHub project path with `SITE_BASE=/oigames.info/ npm test` on Linux. On PowerShell set `$env:SITE_BASE = '/oigames.info/'` before running `npm test`. Keep that value for preview. Clear it with `Remove-Item Env:SITE_BASE` and rebuild to restore the root path. The path base alone does not configure hosting or DNS.

## Video lesson and missing links

Use `npm run build` and `npm run preview` to test the complete site. The build adds the player after Astro generates the rules. The development server alone shows only the rules. Open `/en/labyrinth/video/?t=141.5` to try the fifth step. The player loads one rendition on demand. Check byte ranges, captions, language changes and the return link after publication. An unknown path must return HTTP 404 with room search, rules and game links. The error page stays out of the sitemap.

The reviewed package in `src/lesson/web/` contains `{en,es,uk}.mp4`, `{en,es,uk}.vtt`, `poster.webp`, `chapters.json` and `files.json`. All tracks share the same timeline. The chapter entries supply times in seconds and localized rule paths, while `files.json` lists the size and SHA-256 of each MP4 under `renditions[locale]`. Only web renditions, captions, poster and player assets are added to the verified site. Keep masters and intermediate media out of Git. To try a different pack outside the release, run `npx --no-install astro build` followed by `node scripts/with-lesson.mjs <media-directory> <new-output-directory>` with the same `SITE_BASE`. Use a new location outside `dist/`, the source tree and the media directory. Rebuild with `npm test` afterwards.

## Change the site

- Put game identifiers in `src/data/games.json` and language strings in `src/locales/`. Keep the same keys for English, Spanish and Ukrainian. Use `uk` for Ukrainian.
- Build routes under `src/pages/`, shared markup in `src/components/` and path helpers in `src/site.mjs`. Update the independent route expectations in `scripts/check.mjs` and tests in `tests/` together.
- Only add reviewed, optimized web assets to `public/`. Astro copies this directory as-is. Update the output allowlist and asset checks in `scripts/verify.mjs` deliberately. Preserve exact case even on Windows.
- Keep source archives, account records, raw illustrations, media masters, private game content, credentials and diagnostic captures outside the public tree. Inspect the staged diff, file metadata and history before a push. Never package the checkout for Pages.
- The lockfile fixes the dependency tree. The temporary `css-what` override brings the SVG toolchain to 8.1.0. Recheck it when upgrading Astro or SVGO. Dependency install scripts are disabled in `.npmrc`.

### Lesson links and languages

The local player uses the OIG19 audio and captions. In `src/lesson/catalog.json`, each chapter has a fractional `start` for the local film and a separate whole-second `seek` for YouTube. Keep both values from the approved chapter sheet. For example, the difficulty chapter starts at 218.8 seconds and the link opens at 219. The video ID in `youtube.videoId` is shared. Only set an entry such as `youtube.byLanguage.uk` after a separate language release is approved and public. The site never embeds YouTube.

Rules use the first matching scene unless a more specific cue is defined in `scripts/with-lesson.mjs`. For a rule with no scene, use `examples` to name the related rule that players will see. Test a direct link to `/es/labyrinth/rules/#teleports`, open the lesson, switch languages and check A2. Repeat from a room with a search and difficulty selection, and return using the player’s back link.

## Deployment and rollback

Every push to `main` triggers **Release to Pages** unless the commit explicitly skips CI. A local commit, a push to another branch or a pull request cannot publish the site. **Check static site** remains available as a separate read-only manual check of both base paths.

1. Run `npm test` and `npm run release:check`. Review the changes, record the last working SHA and push the approved revision to `main` without `[skip ci]`.
2. Follow **Actions > Release to Pages**. The build reads the configured Pages path, runs the checks and uploads only `dist/`. Only the deploy job can write Pages and request an identity token. It uses that attempt's artifact without a second checkout.
3. Check the deployment URL, a nested route with and without its trailing slash, and an image. Record the working SHA, version, path, digest and deployment URL.
4. To redeploy manually, choose **Release to Pages**, select `main` and enter its full reviewed SHA. A different branch or mismatched SHA skips the jobs.

Pages uses **GitHub Actions** with the **github-pages** environment restricted to `main`. The workflow never changes DNS. For a stable release, retire the preview and test image, update the output checks and set a stable semantic version in both package files. Use patch versions for fixes, minor versions for additions and major versions for incompatible changes to published routes.

Failed checks stop deployment. Cancel an active run from its Actions page. If deployment has started, verify the live result after cancellation. For rollback, restore the previous reviewed site and dependency lock with a revert. Keep current workflow protections. Repeat the checks, compare the digest for the same base and push the revert to `main`. Do not force-push or depend on an expired artifact.

See [GitHub's Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The site is for player support. Keep checkout, payments and account collection off this site.

## Code and assets

The [OI Games master](brand/oi-games.png) is a transparent 1254 × 1254 PNG. The [site logo](public/art/oi.webp) and [favicon](public/favicon.png) use the same artwork. The logo and [night portal](public/art/portal-2400.webp) were created with OpenAI ImageGen for OIG18. Only optimized copies ship with the site. The game guide keeps its printed artwork.

The profile links use the [YouTube icon](https://www.youtube.com/howyoutubeworks/resources/brand-resources/), [Instagram touch icon](https://static.cdninstagram.com/rsrc.php/yw/r/icwX0xAk0pz.webp) and [X logo](https://about.x.com/en/who-we-are/brand-toolkit). Each mark belongs to its respective owner and is subject to that owner's brand guidelines.

The guide uses web copies of the Labyrinth illustrations, the castle map and the six die directions from the printed game. The font licenses for Grenze Gotisch and Cormorant Garamond are distributed in `public/fonts/`. Third-party dependencies retain their respective licenses.

**Code.** No additional reuse license is granted for the original site code. Follow GitHub's terms for public repositories and ask the rights holder before redistribution.

**Game content and artwork.** Names, rules, illustrations and media remain with their respective rights holders. Permission to use a file in a game does not establish permission to distribute it on the web. Record the source, rights, web permission and required attribution for each asset before adding it.
