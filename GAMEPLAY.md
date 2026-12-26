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
- [x] 18. Charge five O₂ for a mega shot. Keep the one-second hold, single-round tap and three-round heme pickup.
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
- [x] 28. Add [Windschatten](theme_preview/gameplay/windschatten.jpg) after three seconds behind one moving kart, with a HUD meter and a 1.5-second pass window.
- [x] 29. Scale boost regeneration with sheet content, up to 60% faster than the helix rate. Show full refill time in the garage.

## Quick playtest

Compare the [wider road and smaller karts](theme_preview/gameplay/wide-road.jpg), the [development lobby](theme_preview/gameplay/track-settings.jpg), the [regular settings menu](docs/settings.jpg) and the [driving defaults](theme_preview/gameplay/driving-settings.jpg).

- In the lobby, open the gear beside Sound and select a key to rebind it. Regular games and guests should have no track sliders.
- Host with `npm start` and open the lobby gear. **Track width** starts at 100%, equivalent to the old 130%. **Track bend** starts at 80% on Easy, 90% on Medium and 100% on Hard. Change bend and switch levels to restore the preset. Width stays where you set it.
- Join from a second browser, send a message and press **Ready**. Check both racers and their status above the chat. Expand the chat beside **Send** to see more of the conversation.
- Open **Random Cup** and choose **From library**. Redraw one protein and change another race's theme. Check the other two races, then choose **Use Random Cup** to share the order.
- As development host, press **Esc** during a race and open **Developer tuning**. Inertia sets how quickly steering and sideways motion respond. Speed scales the lobby preset. Handling changes the turn rate. The sliders run from 25% to 200% and apply to all racers on resume. **Reset all** restores all three to 100%. Inertia now matches the previous 130% setting.
- Try 111% handling to approximate the previous turn rate. For Windschatten, stay within 36 m of a driver and no more than 3 m to the side. Pull out when the meter turns gold and check the 1.5 s countdown.
- Press Jump within 150 ms of landing to chain two jumps. Under [Centrifuge](theme_preview/gameplay/centrifuge.png), jump closer to the obstacle. Each pulse adds 40% gravity for eight seconds.
- In T4 Overdrive (168L), look for the [sulfur spill at Cys97](theme_preview/gameplay/sulfur.png) on the outside of the helix.
- Try **Proteins → Sliding clamp → Use setup**. The kart comes with Pulse Trio jets and HEPES. Switch back to a RAD with a swatch and change jets to see the top speed update.
- Race with a friend. Fire with four O₂, then hold **1** for a second and release with five. On the receiving side, keep the throttle down through the tumble. Check that you move as soon as the kart lands.
- On Lysozyme Sprint, follow the turquoise exit lines. Press toward the outside of the first bend as the road flattens. Try the far side of the helix on Hard to check that a missed exit still drops you.
