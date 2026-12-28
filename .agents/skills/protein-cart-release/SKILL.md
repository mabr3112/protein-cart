---
name: protein-cart-release
description: Prepare, test or publish a Protein Cart release when asked to trigger a release, package the current game, or update the solo GitHub Pages edition. Keep ordinary development on the source tree.
---

# Protein Cart release

Read AGENTS.md and MESSAGEBOARD.md. Announce the release scope. Check Git status including untracked files, the current ref and remotes, and the version in package.json. Include current source changes when preparing local builds. Do not silently substitute an older commit for a dirty checkout.

## Verify the current game

Use the official Node distribution pinned in .node-version. In a clean checkout run `npm ci`. When another agent is using node_modules, work in a disposable copy of the current sources, including untracked game assets and the reference MP3s under theme_preview/overdrive/effects/sounds. Keep generated files out of the sources.

1. Run `npm test`. Run the multiplayer browser suite once. On a trusted LAN use `npm run test:browser -- --lan` to cover both the local host and an invited guest. Elsewhere use `npm run test:browser` and report that the LAN invitation was not tested. Set CHROME_PATH when needed. Run local browser checks sequentially to avoid input timeouts.
2. Run `npm run build:pages -- --overwrite` and `npm run test:pages`. This checks the static site at a nested URL, offline play and a local import. Publish only dist/pages to Pages.
3. Run `npm run build:desktop -- --overwrite`. Each native build starts the finished executable in an empty directory and checks two WebSocket clients. Check the SHA-256 files in dist/desktop. Do not edit binaries. Fix source problems and rebuild.

For a local-only request, report the verified local outputs and stop here. For a Pages-only request, skip desktop packaging. Use `gh workflow run pages.yml --ref main -f deploy=true` to restore the latest published release. A manual run with deployment disabled tests the selected ref without publishing it.

## Produce all platforms

Follow docs/release.md. Confirm the selected pushed ref matches HEAD and includes all intended source, lockfile, workflow and game asset changes. If the remote is unavailable or current changes have not been pushed, finish the local checks and native package. Identify the exact gap for the other platforms. Do not push unrelated changes or create a repository without authorization.

Dispatch release.yml once. Choose the flags before starting.

- For checks only use `gh workflow run release.yml --ref <branch>`. This does not publish.
- Only when publication is requested, verify that the version, package lock and target commit agree, the version tag and release are unused, and the README links match the repository and Pages URL. Run `gh workflow run release.yml --ref main -f publish=true`. Every release automatically deploys the tested solo game to the README link after the downloads are published. No public game server is involved.

Take the run ID from the dispatch URL. If needed, match the exact dispatch, ref and commit on GitHub. From the checkout at that commit, immediately start `node tools/fetch-release.js --run <id>`. Add `--published` for a publishing run. This watches the run and downloads each native artifact as soon as it appears. It checks all five packages and their checksums, then compares all ten files with GitHub for a published release. Use `--overwrite` to replace an existing local output only after verification. Never mix runs. Inspect job progress while it runs and check the deployed solo page as soon as Pages finishes.

## Handoff

Confirm workflow success and release download links. For every published release, verify the live solo game's offline.js hash against the build from the release tag. If only deployment failed, retry the deployment job or follow the Pages recovery procedure in docs/release.md. If collection fails, inspect the run, tag and any draft before retrying. Retry the collector on the same successful run for download errors. Never overwrite an existing release or move a tag. Report the exact source, verified targets, signing limitations, artifact paths or URLs and outstanding failures. Update MESSAGEBOARD.md.
