# Protein Cart

## Check the local messageboard first

Before editing, read `MESSAGEBOARD.md` in the project root. Create it if missing and keep it out of Git. Check active work and append a dated entry with your name or task, scope and files. If work overlaps, leave a note for the other agent, reread the affected files and preserve their changes. Recheck the board before finishing and append a handoff or completion note. Keep other agents' entries intact.

## Development and releases

Work in the source files. Run the game with `npm start` and test with `npm test`. Build standalone downloads only for release requests or when testing packaging changes. Never edit generated executables or develop in `dist/`.

When asked to trigger a release, use the repository skill in `.agents/skills/protein-cart-release/SKILL.md` to build and verify the current game. Keep solo browser play independent of Node and LAN play on the host's computer. Guests use the host's browser link or QR code. There is no public multiplayer service.
