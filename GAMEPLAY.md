# Gameplay feedback

## Driving, track and items

- [x] 1. Enlarge oxygen pickup hitboxes. Give sugar, ATP and shield pickups a larger increase. A jumping kart in reach of a shield must never pass above it.
- [x] 2. Accept a new jump press just before touchdown. Jump once on landing without requiring a second tap.
- [x] 3. Reduce handling by 20% globally.
- [x] 4. Make karts follow bends less on their own across the course. Keep throttle behavior and the deliberate autopilot item.
- [x] 5. On outside helices, make cysteine ooze yellow sulfur from a ring segment across about one quarter of the circumference.
- [x] 6. Display speed in residues per second in place of km/h.
- [x] 7. Make shields block sulfur and lipid effects, including slips and blurred vision.
- [x] 8. Apply full tanks, three rounds of heme, IPTG and autopilot immediately on pickup. No inventory action should be required. Shorten autopilot by 20% from 10 to 8 seconds.
- [x] 9. Add a random gravity item. It increases gravity for all opponents and shows a near-view visual cue only to affected players.

## Settings, lobby and Random Cup

- [x] 10. Add a dedicated settings gear beside sound settings, with track width and key bindings.
- [x] 11. In developer mode, let the host tune inertia, speed and handling while paused and feel the changes on resume. Defer Easy, Medium and Hard calibration until playtesting.
- [x] 12. Give each Random Cup race small controls to redraw just that protein or change just its theme. Leave the other races untouched.
- [x] 13. Show the chat in the multiplayer lobby together with the player list, chosen racers and ready status.
- [x] 14. Keep the lobby uncluttered on desktop and mobile. Use menus and pop-ups where helpful.

## Quick playtest

- In the lobby, open the gear beside Sound. Change the track width or select a key to rebind it.
- Join from a second browser, send a message and press **Ready**. Check both racers and their status above the chat. Expand the chat beside **Send** to see more of the conversation.
- Open **Random Cup** and choose **From library**. Redraw one protein and change another race's theme. Check the other two races, then choose **Use Random Cup** to share the order.
- Run the development game with `npm start`. As host, press **Esc** during a race and open **Developer tuning**. Inertia sets how quickly steering and sideways motion respond. Speed scales the lobby preset. Handling changes the turn rate. The sliders run from 25% to 200% and apply to all racers on resume.
- At 100% handling, the new 20% reduction is already in effect. Try 125% to compare with the previous turn rate on the same bend. The new steering behavior on bends and pads still applies.
- Press Jump within 150 ms of landing to chain two jumps. Under [Centrifuge](theme_preview/gameplay/centrifuge.png), jump closer to the obstacle. Each pulse adds 40% gravity for eight seconds.
- In T4 Overdrive (168L), look for the [sulfur spill at Cys97](theme_preview/gameplay/sulfur.png) on the outside of the helix.
