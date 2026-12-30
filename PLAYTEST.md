# Playtest feedback · 30 December 2026

- [x] Give racers five minutes after the first finish, including a CPU finish.
- [x] Offer Skip wait once all human racers finish.
- [x] Show a larger countdown only for the final 30 seconds, with Cancel beside it. Explain why a race ended.
- [x] Keep the start of every beta slide free of holes.
- [x] Place amino-acid sugar pickups in pairs and respawn them in three seconds.
- [x] Apply the same pairing and respawn time to track ATP.
- [x] Fill the whole cooldown box and keep its text legible throughout.
- [x] Increase outside and ragged helix radii by 10%.
- [x] Add a host toggle for a team tournament, with team scoring and results.
- [x] Make the bare GitHub Pages URL load the same release as the repository play link.
- [x] Split the racers and chat panel from race selection below the message field.
- [x] Enlarge the Grand Prix selector and order it Standard, Disulfides, Wild Folds.
- [x] Show distances in residues throughout the game.
- [x] Reduce centrifuge odds for back ranks.
- [x] Raise glycine odds with each fall.
- [x] Raise Relaxed and Medium driving speeds by 10%. Keep full Shift boost speeds unchanged and reduce drift boosts less. Check Fast separately.
- [x] Verify that RAD35, the 16 other proteins and uploads share one base speed and acceleration before modifiers.
- [x] Finish the tutorial with two laps of a flat, guardrailed oval against three Easy CPUs. Put O₂, shields and item boxes on the two β-sheet straights.
- [x] Name the two teams Helix and Sheet.
- [x] Make Tutorial and How to play a bit smaller and less prominent than Play on the start screen.
- [x] Match Create private lobby to Tutorial in width, height and type size.

## Playtest notes

- The first finisher starts the clock. Any participating driver can cancel it in the final 30 seconds. Once canceled, it stays off for that heat. Skip wait ends the heat when only CPUs are left. Unfinished racers earn zero points.
- The host can turn on Team tournament for a single race, a series or a cup. Players alternate between Helix and Sheet, followed by CPUs. Each team’s score is its cumulative points divided by its starting number of racers. Equal scores share the win.
- Sugar and ATP each return three seconds after collection. The old timer was 2.8 seconds. Each side of a pair respawns independently, so a second racer can take the other pickup immediately.
- Centrifuge’s last-place weight dropped from 3 to 1. Full tank received the other two points. Each fall adds 3 to Glycine’s weight at any rank, except on Boomer where guardrails are already continuous.
- Relaxed and Medium retain 95% of the previous drift bonus on top of faster cruising. A full-speed Shift boost, including one stacked with drift, reaches its previous maximum.
- Race lengths count residues across all laps. The HUD uses the spacing between actual residues for speed and gaps. The garage and guide use the selected track’s mean spacing.
- The last lesson uses Relaxed speed. Finish in any place, with no time limit, then choose Race again to repeat just the two laps.

## Verification

- All 401 automated tests passed. Browser checks included solo and LAN play, mobile controls, a two-team series, the Grand Prix menu, offline startup, all 13 lessons and all 16 themes.
- With the browser offline, the solo build completed the twelve drills, both laps, replay and the return to the main menu. A separate simulation let all CPUs finish and waited past the normal race deadline before driving both laps.
- Checked the start screen at 13 viewport sizes. All three secondary buttons match wherever they appear, including with a public lobby open.
- 4,896 host and client checks verified acceleration and top speed for stock racers and matching uploads across all jets, speed presets and CPU levels.
- A scan of 50 courses at four track levels found 268 clear slide entrances and 5,175 complete pickup pairs.
- 14,688 before-and-after driving comparisons used identical racer stats. Every Shift peak matched, and every cruising speed changed by the requested amount.
- The [short address](https://mabr3112.github.io/protein-cart/) and the [README link](https://mabr3112.github.io/protein-cart/?play) both served v1.5.1 on 30 December 2026. A browser with an older offline copy can refresh it by opening the README link once while online. The playtest changes are local pending release.
