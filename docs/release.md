# Releasing Protein Cart

Build from the current source. Use `npm start` during development. Generated downloads, installed copies and the Pages site stay out of Git. Codex uses the [release skill](../.agents/skills/protein-cart-release/SKILL.md) when asked to trigger a release.

## Publish a new version

1. Confirm the GitHub owner, repository name and Pages URL in the README. Keep the `?play` query on the [solo link](https://mabr3112.github.io/protein-cart/?play). It lets players with v1.5.0 or earlier cached reach the new startup code.
2. In **Settings → Pages**, choose **GitHub Actions** as the source. GitHub serves only the solo site. No public game server or multiplayer account is needed.
3. Use `npm version patch --no-git-tag-version` for a patch release, or choose another higher version. Commit both package files with the game changes and push to `main`. Every push checks the version against the latest published release. An unchanged version skips the builds. A lower version or mismatched lockfile fails the check.
4. Follow the push run in **Actions → Protein Cart release** and start collecting the downloads. The workflow tests the solo site, multiplayer browser and five native builds in parallel. It creates the tag, publishes and verifies the downloads, then deploys the tested site from the same commit to the README link. A failed build leaves the current site in place.
5. Check the published links. Verify a download against its adjacent SHA-256 file, start a host and join with a second device on the same Wi-Fi. On Pages check that the title says **Solo** and that a race works after an offline reload.

Use **Run workflow** with publication disabled to check a branch. If a publishing run failed before creating a tag, rerun its failed jobs or push the fix to `main` with the same unpublished version. Publishing runs are serialized to prevent duplicate releases.

The desktop jobs build natively for Linux x64 and arm64, Windows x64, and both Intel and Apple silicon Macs. The arm64 Linux runner requires an eligible repository. Each build starts the finished executable in an empty folder and tests a host and a guest over loopback. Windows builds are unsigned. The macOS job uses an ad hoc signature and does not notarize the app. A successful test on the build runner cannot guarantee that another computer will allow the downloaded application to run.

## Recover a browser deployment

If publication succeeded but Pages failed, rerun the failed deployment job while the artifact is available. If it has expired, run **Actions → Solo browser edition** from `main` with deployment enabled. This rebuilds the latest published tag even if development has moved ahead. Both paths check the latest release commit before deploying, so retrying an older run cannot roll the site back. Keep the existing release and tag.

After deployment, the workflow compares the [bare URL](https://mabr3112.github.io/protein-cart/), the README play link and [offline.js](https://mabr3112.github.io/protein-cart/offline.js) with the tested files. If the check fails, compare all three responses with a fresh Pages build of the tag. Test the README link with a previous version still open in another tab. The new tab should show the released version and the existing race should keep running.

## Collect downloads

Use the pinned Node version and an authenticated GitHub CLI in the repository at the exact commit being built. For a publishing run, replace `RUN_ID` with the number from the Actions URL.

```sh
node tools/fetch-release.js --run RUN_ID --published
```

The command only reads from GitHub. It downloads each desktop artifact as soon as it appears, checks the five filenames and SHA-256 files, and waits for the workflow to succeed. With `--published` it also verifies the tag's commit and all ten published file digests before saving to `dist/releases/v<version>/`. Omit `--published` for a build check, which saves to `dist/checks/<run-id>/`. Use `--overwrite` to replace the entire local result after verification. If a download fails, retry the same run ID.

## Local checks

Use the official Node.js version in `.node-version` for packaging. Its distribution includes the license bundled with the executable. Run these commands in the repository root with Chrome available. Set `CHROME_PATH` if needed.

```sh
npm ci
npm test
npm run test:browser
npm run build:pages -- --overwrite
npm run test:pages
npm run build:desktop -- --overwrite
```

- On a trusted LAN, replace `npm run test:browser` with `npm run test:browser -- --lan`. This runs the same suite with the host on loopback and the guest on the private IP. Both browsers run on this computer.
- The workflows fetch root files, `public/`, `tools/` and `test/`. The Pages tests also need the reference MP3s in `theme_preview/overdrive/effects/sounds/`, the course, pilot and textures in `theme_preview/variants/`, and the six theme galleries listed in `pages.yml`. Include any new build or test inputs in the appropriate checkout.
- The start screen and lobby show the version from `package.json`. Check it on the solo site and the downloaded host.
- `dist/pages/` contains the complete static site. Serve it over HTTPS or local HTTP. The worker runs the shared room simulation for one player. On a return visit the startup script checks for an update before loading the game. Once the new cache is complete, only the starting tab reloads. The Pages test covers the upgrade, a fresh visit and offline play.
- `dist/desktop/` contains the native download and its SHA-256 file for the build computer. Each build stages and checks its output before replacing its own folder. The executable embeds the game files, dependencies and notices. Use `--no-open` to run a foreground host for testing.
- To update Node, refresh `.node-version` and the six corresponding official archive hashes in `tools/node-checksums.txt` together. Check both setup scripts in the release workflow.
