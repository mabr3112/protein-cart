# Releasing Protein Cart

Build from the current source. Use `npm start` during development. Generated downloads, installed copies and the Pages site stay out of Git. Codex uses the [release skill](../.agents/skills/protein-cart-release/SKILL.md) when asked to trigger a release.

## First publication

1. Confirm the GitHub owner, repository name and Pages URL in the README. The project is [mabr3112/protein-cart](https://github.com/mabr3112/protein-cart) and the [solo site](https://mabr3112.github.io/protein-cart/) uses that name. Push the sources, lockfile, hidden configuration files and workflows to the default branch.
2. In **Settings → Pages**, choose **GitHub Actions** as the source. GitHub serves only the solo site. No public game server or multiplayer account is needed.
3. In **Actions → Protein Cart release**, select the intended branch and **Run workflow**. The default run builds and checks downloads and the solo site. Inspect the artifacts on the run page.
4. To publish, use the same workflow with **Publish a new GitHub release** enabled. Pick an unused version in `package.json` and `package-lock.json` before pushing the release commit. The workflow creates the matching tag at the selected commit. Enable **Deploy the solo edition** to update Pages too. For a separate site update use **Actions → Solo browser edition**.
5. Check the published links. Verify a download against its adjacent SHA-256 file, start a host and join with a second device on the same Wi-Fi. On Pages check that the title says **Solo** and that a race works after an offline reload.

The desktop jobs build natively for Linux x64 and arm64, Windows x64, and both Intel and Apple silicon Macs. The arm64 Linux runner requires an eligible repository. Each build starts the finished executable in an empty folder and tests a host and a guest over loopback. Windows builds are unsigned. The macOS job uses an ad hoc signature and does not notarize the app. A successful test on the build runner cannot guarantee that another computer will allow the downloaded application to run.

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

- `dist/pages/` contains the complete static site. Serve it over HTTPS or local HTTP. The worker runs the shared room simulation for one player. The offline cache contains only published game files. A new cache takes over after the old tabs close.
- `dist/desktop/` contains the native download and its SHA-256 file for the build computer. Each build stages and checks its output before replacing its own folder. The executable embeds the game files, dependencies and notices. Use `--no-open` to run a foreground host for testing.
- To update Node, refresh `.node-version` and the six corresponding official archive hashes in `tools/node-checksums.txt` together. Check both setup scripts in the release workflow.
