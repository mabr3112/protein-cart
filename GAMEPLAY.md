# Gameplay feedback

## Driving, track and items

- [x] 1. Enlarge oxygen pickup hitboxes. Give sugar, ATP and shield pickups a larger increase. A jumping kart in reach of a shield must never pass above it.
- [x] 2. Accept a new jump press just before touchdown. Jump once on landing without requiring a second tap.
- [x] 3. Reduce handling by 20% globally.
- [x] 4. Make karts follow bends less on their own across the course. Keep throttle behavior and the deliberate autopilot item.
- [x] 5. On outside helices, make cysteine ooze yellow sulfur from a ring segment across about one quarter of the circumference.
- [x] 6. Display speed in residues per second in place of km/h.
- [x] 7. Let shields absorb sulfur. The revised rules for slicks and shield breakage are in item 27.
- [x] 8. Apply full tanks, three rounds of heme, IPTG and autopilot immediately on pickup. No inventory action should be required. Shorten autopilot by 20% from 10 to 8 seconds.
- [x] 9. Add a random gravity item. It increases gravity for all opponents and shows a near-view visual cue only to affected players.

## Settings, lobby and Random Cup

- [x] 10. Add a dedicated settings gear beside sound settings with key bindings for everyone. Only the development host can adjust track width and bend.
- [x] 11. In developer mode, let the host tune inertia, speed and handling while paused and feel the changes on resume.
- [x] 12. Give each Random Cup race small controls to redraw just that protein or change just its theme. Leave the other races untouched.
- [x] 13. Show the chat in the multiplayer lobby together with the player list, chosen racers and ready status.
- [x] 14. Keep the lobby uncluttered on desktop and mobile. Use menus and pop-ups where helpful.

## Finish, combat and protein racers

- [x] 15. Record times at the line. Let every racer [boost through the arch and disappear](theme_preview/gameplay/finish.mp4) before changing views or showing results.
- [x] 16. Shorten mega-shot downtime by 30% to 1.82 seconds. [Launch the kart into a tumble](theme_preview/gameplay/mega-tumble.mp4) for that entire time. Give control back on landing.
- [x] 17. Reduce the mega-shot hitbox and visible fireball by 20%. Keep the warning and 12 m risk to the shooter.
- [x] 18. Spend five O₂ on a mega shot. Keep the single-round tap and three-round heme pickup. See item 35 for the new controls.
- [x] 19. Adjust box odds by position. Favor shields and lipids in front, attacks and shields in the pack, and speed items at the back.
- [x] 20. Show [RAD top speed in res/s](theme_preview/gameplay/rad-speed.jpg) alongside kcat and KM, using the current jets, track and speed settings.
- [x] 21. Make [16 protein characters](theme_preview/gameplay/protein-racers.jpg) playable alongside the six RADs. Add nine to the seven original CPU racers and rotate opponents between events.
- [x] 22. Leave helix exits open, then guard both sides of the ribbon for the next three residues or until the next helix approach.
- [x] 23. Start front left in two lanes staggered by half a row. Reverse the previous race's finish order on every later grid in a series.

## Windschatten and race balance

- [x] 24. Use the former 130% inertia as the new 100% setting and reduce normal and drift handling another 10%.
- [x] 25. Raise mid-pack speed items to 30%, taking eight percentage points each from defense and combat.
- [x] 26. Give each jet the same pad impulse and extra top speed, including on slow approaches.
- [x] 27. Let both kinds of slick bypass shields. Block one sulfur burst, spend all remaining charges and play a shattering sound.
- [x] 28. Add [Windschatten](theme_preview/gameplay/windschatten.jpg) after one second behind one moving kart, with a HUD meter and a 1.5-second pass window.
- [x] 29. Scale boost regeneration with sheet content, up to 60% faster than the helix rate. Show full refill time in the garage.

## Helices and β-sheet ramps

- [x] 30. Increase the radius of outward-facing helices by 20%. Keep tunnel radii unchanged.
- [x] 31. Add a ramp at the first Phe, Tyr or Trp in each sheet. Boost the kart forward and upward, then show a timing bar for a slam near the peak. Preserve speed, hit nearby rivals below and behind, and raise one track-wide wall per sheet for 30 seconds.

## C14, jumps and race HUD implementation checklist

- [x] 32. Add C14 to item boxes. Press 2 to raise a jumpable proline wall ahead of the next racer for 30 seconds. Keep C14 if there’s no target or no room.
- [x] 33. Raise the centrifuge to 1.6 g for opponents. Show violet spirals at the edges of their screens and an eight-second timer.
- [x] 34. Keep normal jumps at 3.9 m. Apply the 20% jump height bonus only under Centrifuge. At 1.6 g the 2.925 m peak clears a Hard proline.
- [x] 35. Fire a five-O₂ mega shot on a double tap of 1 or the touch fire button within 300 ms. Keep single shots and remove the charge bar.
- [x] 36. Lengthen the item reel spin by 50% to 0.93 seconds and animate the winning item's name as it locks in.
- [x] 37. Center the active item symbol above the speed indicator. Keep item names off the dashboard.

## Boomer, lobby and race awards

- [x] 38. Span the inside of a tunnel with cysteine sulfur and rotate it around the helix axis so racers can dodge it.
- [x] 39. Add Boomer to the left of Easy. Use Easy settings and guard the entire course.
- [x] 40. Above 30% loop content, guard an increasing share of loops using seed 42. Favor glycine and tight bends.
- [x] 41. Remove a player-laid lipid when another racer drives through it.
- [x] 42. Let players import a PDB entry for an individual Grand Prix race or a single race. Add a single-race random draw.
- [x] 43. Simplify the lobby layout.
- [x] 44. Let players ring a lobby bell for the others and mute it in their own sound settings.
- [x] 45. Make keypad driving the primary binding and WASD the secondary binding.
- [x] 46. Give the insulin user one fuel bar per hit plus fuel drained from the opponent.
- [x] 47. Show funny, stat-based player descriptions beside each race leaderboard. See the revised award rules below.
- [x] 48. Guard every loop stretch of three or more consecutive glycines at every difficulty.
- [x] 49. Add Glycine – backbone only for racers far behind. Give only that racer guardrails for 20 seconds.
- [x] 50. Show prominent countdowns for timed items on the left of the race view, excluding shields.

## Disulfide circuits

- [x] Add four Disulfides cups with four new RCSB proteins each. Keep bridge endpoints 25–199 positions apart for curated and random races.
- [x] Let hosts set 1–9 laps, starting at three. Count laps at one shared gate and keep the drivers in race order across the line.
- [x] Let imported tracks run both ways over any qualifying bridge or simple combination of bridges. Choose the starting bridge. Warn above 200 residues and allow longer routes.
- [x] Give each of the 16 themes a [distinct bridge deck](theme_preview/disulfides.jpg). Show bridges in green on the map and preview.

## Steering and guardrails

- [x] Check that the arrow keys and WASD give the same steering response for identical inputs.
- [x] Reduce maximum speed by 10% while sliding along a guardrail, including during boosts. Remove the cap on leaving the rail.

## Disulfide starts and results

- [x] Show the full cartoon for three seconds on every Disulfides cup course, including copies with a different theme. Fade to the circuit before zooming to the grid.
- [x] Hold the results for 30 seconds after every race. Put **Skip wait** below the rankings and advance early when every human racer votes.
- [x] Show three individual cards to the right of the rankings, stacked below them on narrow screens. Highlight at least two different human racers when available.
- [x] Rename the sugar award **Prediabetic**. Add darker jokes and favor unusual race statistics over routine results.

## β-sheet slam follow-up

- [x] Count down in seconds to a 0.28-second slam window near the peak. Keep the same timing at every speed.
- [x] Boost a successful landing for one second, adding 8 m/s at normal pace. Raise the wall 10 m behind the landing.
- [x] Protect the kart from rival slams from the start of the dive through the landing boost. Smash temporary walls and pass fixed prolines without slowing.

## Testosterone and personal guardrails

- [x] Add Testosterone to the item reel, inventory and controls. Show armor on the kart and a ten-second countdown.
- [x] Raise speed by 20% and acceleration by 50% for those ten seconds. Keep shield charges intact while armor absorbs attacks.
- [x] Shove a rival sideways and deal one hit per contact. Keep ram hits separate from oxygen hits.
- [x] Break through lipid slicks, proline, C14 and slam walls without slowing. Animate the wall breaking for everyone.
- [x] Extend Glycine's personal guardrails and countdown to 20 seconds.

## Windschatten

- [x] Start drafting after one second behind another kart.
- [x] Show a short burst of wind streaks around the kart as the speed bonus starts.

## Vortex Ring and racer mass

- [x] Raise Vortex Ring jet speed from 97% to 99% and add 0.10 Race-Dalton. Keep its Maglev sound, handling and acceleration.
- [x] Show a Racer mass bar and the actual value in Race-Daltons for the chosen racer and engine.

## Theme-specific sections

- [x] Vary regular ramp centers across the middle 60% of the road, clear of the curbs.
- [x] Assign eight themes to 40% β-slides and eight to ragged outer helices. Give each a distinct [dark deck](theme_preview/variants/lineup.jpg).
- [x] Choose about one slide per 75 residues from sheets with a clear approach and a bend at the exit. Widen it 15%, add 38% speed and halve both steering rates.
- [x] Increase the racer’s upward tilt by 30% while keeping the 40% slope, draw fading contact traces and show the fall through jagged holes and broken edges. Jump for a box over large gaps or O₂ and shields over small gaps.
- [x] Give boosts on β-slides 80% of their usual extra speed and acceleration. Keep their usual cost and duration, including when a boost starts before the descent.
- [x] Allow regular and mega shots during slide jumps. Give the slide trial five O₂ rounds and keyboard and touch fire controls.
- [x] Choose roughly one suitable outer helix per 50 residues. Raise a 14-panel spiral with two spike plates per turn. Lose 20% speed per low crest crossing. Collect ground-level shields and sugar in place of slicks and pads.

## Lobby and collision follow-up

- [x] Fill the grid to 12 with CPUs by default. Respect the host’s chosen count as people join or leave.
- [x] Keep the bell visible in every lobby and let a lone racer hear it. Respect the mute setting.
- [x] Keep theme previews the same size when Random loads a protein or circuit.
- [x] Cross natural and dropped lipid slicks without slipping during a slam or its landing boost.
- [x] Use a deeper mega-shot impact for breaking barriers. Keep the glass sound for shields.

## Moving spikes and item rows

- [x] Raise two spikes per 14-panel turn and move both forward one panel each second. Time warnings and CPU steering to the approaching spike.
- [x] Put shared O₂ pickups on six of the twelve open crest panels per turn. Let a jump collect it while avoiding the 20% speed loss.
- [x] Fit up to six cases across a regular item row. Leave space between cases, including above prolines and inside tunnels.

## Quick playtest

- Open [Track trials](theme_preview/variants/README.md) and drive **BPTI Eclipse**. Jump the three gaps for ammo, a box and a shield. Boost on the descent and double-tap fire during a jump.
- Drive **GCN5 Spiral** and check the first crossing near the end of turn one. Jump through the O₂, then watch the spikes move one panel per second and steer around them. Watch a guided run to compare lines.

- On **Boomer**, steer hard toward the edge as a tunnel opens. The rails should catch you. In Lysozyme Sprint, watch both ends of the yellow column at Cys30 rotate across the tunnel.
- Use the dice beside **PDB** for one race. Then go to **Grand Prix**, replace race two with a PDB ID and check the other three races before sharing. Reopen the cup on a second device.
- Ring the bell in chat. Turn on **Mute lobby bell** on the receiving device and ring again after three seconds. The notice should still appear.
- Use **Glycine** on an open stretch. Watch the cyan rails and left-side timer disappear together after 20 seconds. Check that the other racer can still fall.
- Activate **Testosterone** with **2**. Check the armor and ten-second timer. Ram a rival, drive over a slick and break a C14 wall. The victim should move sideways and the wall should scatter into yellow pieces for both racers.
- Finish with two human racers and two CPUs. Check that the same three award cards appear on both screens and feature both humans. On a phone, scroll below the standings. Vote once each to skip, then let the next 30-second countdown run out.
- Open **Grand Prix → Disulfides → Lantern Cup**. Set two laps. Watch the full cartoon fade to the circuit before the zoom. Check that the gate changes to **FINISH** for lap two and the first crossing preserves speed.
- Load **5RSA** in **PDB**, choose a three-bridge route and reverse it. Move the start to another bridge, save and reopen the track, then check its route and deck in another theme.

Compare the [wider road and smaller karts](theme_preview/gameplay/wide-road.jpg), the [development lobby](theme_preview/gameplay/track-settings.jpg), the [regular settings menu](docs/settings.jpg) and the [driving defaults](theme_preview/gameplay/driving-settings.jpg).

- In the lobby, open the gear beside Sound and select a key to rebind it. Regular games and guests should have no track sliders.
- Host with `npm start` and open the lobby gear. **Track width** starts at 100%, equivalent to the old 130%. **Track bend** starts at 80% on Easy, 90% on Medium and 100% on Hard. Change bend and switch levels to restore the preset. Width stays where you set it.
- Join from a second browser, send a message and press **Ready**. Check both racers and their status above the chat. Expand the chat beside **Send** to see more of the conversation.
- Open **Random Cup** and choose **From library**. Redraw one protein and change another race's theme. Check the other two races, then choose **Use Random Cup** to share the order.
- As development host, press **Esc** during a race and open **Developer tuning**. Inertia sets how quickly steering and sideways motion respond. Speed scales the lobby preset. Handling changes the turn rate. The sliders run from 25% to 200% and apply to all racers on resume. **Reset all** restores all three to 100%. Inertia now matches the previous 130% setting.
- Try 111% handling to approximate the previous turn rate. For Windschatten, stay within 36 m of a driver and no more than 3 m to the side for one second. Look for wind streaks beside the kart as the meter turns gold. Pull out and check the 1.5 s countdown.
- Equip a RAD with Vortex Ring. Check for 99% jet speed, a 1.10 Race-Dalton reading and the Maglev boost sound. Hover over the mass bar to see 53% speed retained on a hit and 35% on a wall. Change back to Ion Comet and check for 1.00 Race-Dalton, 52% and 34%.
- Press Jump within 150 ms of landing to chain two jumps. When violet spirals appear, jump closer to the obstacle. Centrifuge raises gravity by 60% for eight seconds for everyone except the user.
- Check the item reel on the right. The name should pop into place as the reel stops. The active symbol should sit over speed even with a second item queued.
- Press **2** with C14 behind another racer. Check the yellow wall ahead of them. Jump the wall, then try using another C14 while in the lead and check that you keep it.
- On Lysozyme Sprint, take the cyan ramp at Phe3. Try different speeds and tap Jump during the 0.28-second green window. Check the landing boost and the pink wall 10 m behind you. Follow in another kart, slam through the wall and check that the sheet raises no second wall.
- In T4 Overdrive (168L), look for the [sulfur spill at Cys97](theme_preview/gameplay/sulfur.png) on the outside of the helix.
- Try **Proteins → Sliding clamp → Use setup**. The kart comes with Pulse Trio jets and HEPES. Switch back to a RAD with a swatch and change jets to see the top speed update.
- Race with a friend. Fire with four O₂, then double-tap **1** or the touch fire button with five. On the receiving side, keep the throttle down through the tumble. Check that you move as soon as the kart lands.
- On Lysozyme Sprint, follow the turquoise exit lines. Press toward the outside of the first bend as the road flattens. Try the far side of the helix on Hard to check that a missed exit still drops you.
