---
name: protein-cart-release
description: Prepare, test or publish a Protein Cart release when asked to trigger a release, package the current game, or update the solo GitHub Pages edition. Keep ordinary development on the source tree.
---

# Protein Cart release

Read AGENTS.md and MESSAGEBOARD.md. Announce the release scope. Check Git status including untracked files, the current ref and remotes, and the version in package.json. Include current source changes when preparing local builds. Do not silently substitute an older commit for a dirty checkout.

## Verify the current game

Use the official Node distribution pinned in .node-version. In a clean checkout run `npm ci`. When another agent is using node_modules, work in a disposable copy of the current sources, including untracked game assets. Keep generated files out of the sources.

1. Run `npm test`, then `npm run test:browser` with Chrome available. Run browser checks sequentially so background builds do not cause input timeouts. Set CHROME_PATH when necessary. Use `npm run test:browser -- --lan` on a trusted LAN to check invitations.
2. Run `npm run build:pages -- --overwrite` and `npm run test:pages`. This checks the static site at a nested URL, offline play and a local import. Publish only dist/pages to Pages.
3. Run `npm run build:desktop -- --overwrite`. Each native build starts the finished executable in an empty directory and checks two WebSocket clients. Check the SHA-256 files in dist/desktop. Do not edit binaries. Fix source problems and rebuild.

For a local-only request, report the verified local outputs and stop here. For a Pages-only request, skip desktop packaging and use pages.yml if deployment is requested.

## Produce all platforms

For a release request, follow docs/release.md and run .github/workflows/release.yml on the matching pushed ref using GitHub Actions. Check that the selected commit contains all intended source, lockfile, workflow and game asset changes before dispatch. A messageboard update alone does not affect the build. The default run builds and tests all platforms without publishing. For example, use `gh workflow run release.yml --ref <branch>`. Watch that specific run to completion. Download its desktop artifacts into a fresh directory, verify all checksums and compare filenames with the matrix. Never mix outputs from different builds.

If the remote is unavailable or current changes have not been pushed, finish the local checks and native package. Identify the exact gap for the other platforms. Do not push unrelated changes or create a repository without authorization.

## Publication

Only when publication is requested, verify the release version, package lock and target commit agree, and that the version tag and release are unused. Dispatch release.yml with `-f publish=true`. Add `-f pages=true` to deploy the same build to an enabled Pages site. For a Pages-only update, dispatch pages.yml. Confirm the README links match the actual repository and Pages URL before publishing. No public game server is involved.

Check the run, release downloads and deployed solo page as applicable. If publication fails, inspect the run, tag and any draft before retrying. Never overwrite an existing release or move a tag. Report the exact source, verified targets, signing limitations, artifact paths or URLs and outstanding failures. Update MESSAGEBOARD.md.
