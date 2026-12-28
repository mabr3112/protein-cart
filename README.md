# Protein Cart

**[Play solo in your browser](https://mabr3112.github.io/protein-cart/)** · **[Download the game](https://github.com/mabr3112/protein-cart/releases/latest)** · [Set up from source](#set-up-from-source)

Race along a protein backbone alone or with up to seven friends on one local network. Strap jets to a RiffDiff retro-aldolase or [fly your own protein](#race-your-own-protein) from the N-terminus to the C-terminus. Pick one of 32 Grand Prix circuits, enter a four-race cup, or build a series from PDB IDs, local structures and saved tracks. Lysozyme Sprint and T4 Overdrive are also available under **Classics**.

![Protein Cart title screen with RAD29](docs/title.jpg)

![GFP races through a helix and overtakes other karts on Adaptin Arc](docs/gameplay.webp)

## Play solo

Choose **Play**, pick a course and press **Start race**. Set **CPU racers** to zero for a time trial. Use the garage arrows to try six RADs and [16 more protein racers](docs/circuits.md#cpu-racers) with your current equipment. Open **Proteins** to inspect a kart and choose **Use setup** to take its jets and buffer too. Flags show the CPU lineup. You need a browser with WebGL 2 and a keyboard or touchscreen.

The browser edition runs each race in its own tab. Once your browser has cached the site, you can reopen it offline while the cache lasts. Local structure files and library draws work offline. Looking up a PDB ID or drawing from RCSB requires internet access. Reloading ends a solo race. Use **My tracks → Download** to transfer saved tracks between editions.

## Host a race

Only the host needs the download. Pick your platform in the [latest release](https://github.com/mabr3112/protein-cart/releases/latest).

| Computer | What to open |
| --- | --- |
| Windows x64 | Run `ProteinCart-Windows-x64.exe`. |
| Mac | Open the `.dmg` for Apple silicon (`arm64`) or Intel (`x64`). Drag **Protein Cart** to Applications and open it. |
| Linux | Extract the `.tar.gz` for `x64` or `arm64` and run **ProteinCart**. If your file manager does not run programs, open a terminal in the extracted folder and run `./ProteinCart`. |

The launcher opens your browser automatically. Keep the host computer awake and any launcher window open. The downloads include the runtime. Windows may show an unknown publisher warning and macOS may block the app because these builds lack publisher signing and Apple notarization. The solo browser edition works without running a downloaded program.

On a trusted network, choose **Play** and then **Invite**. Friends connect to the same Wi-Fi, scan the QR code or open the shared link and choose **Join**. Guests only need a browser. The host can remove a racer with **✕** in the racer list. The game runs on your computer without a public multiplayer service. Close all game tabs to stop the launcher after about 30 seconds.

### Set up from source

If you have the repository ZIP instead of a release, extract it first. Run setup once with internet access. It checks the Node.js download against the included checksums, installs a private copy and the game dependencies in `.protein-cart`, and creates **Play Protein Cart** in the extracted folder. Keep the folder together.

- **Windows** — Double-click `Setup.cmd`, then `Play Protein Cart.cmd`.
- **macOS** — Open `Setup.command`, then `Play Protein Cart.command`. If the ZIP lost the executable flag, run `sh Setup.command` in the folder.
- **Linux** — Run `sh Setup.command`, then open `Play Protein Cart.desktop`. If your desktop does not launch shortcuts, run `./.protein-cart/play`.

To refresh an installation, close the game and run `Setup.cmd --overwrite` or `sh Setup.command --overwrite`. Run setup again if you move the Linux folder. Delete the generated launcher and `.protein-cart` to uninstall. Browser saves are separate.

### Racing with friends

- Enter your name in the **You** row. Pick a racer with **Proteins**, the arrows or the RAD swatches, or choose **Upload** for your own structure. Drag the model to inspect the fold. Choose jets and click the flask to cycle buffers.
- The multiplayer lobby shows each player's racer and ready status above the chat. Type a message and press **Enter** or **Send**. The expand button next to **Send** gives the list and chat more space. Tap it again to bring back race setup. The room keeps up to 50 messages in memory until everyone leaves.
- The host selects the course and CPU count. Choose **CPU level**, **Track level** and **Race speed** independently. Choose zero CPUs for a time trial or a race with friends. Human drivers get priority over CPUs at the eight-kart limit.
- Choose **Single Race**, **Grand Prix** or **Random Cup** above the course. The gold highlight shows the active format. **Single Race** keeps just the first course in the current order.
- Open **My tracks** to save the lobby course or load a route. Click its scenery thumbnail to change the environment. With **+ PDB**, you can pick a theme before fetching an ID or opening a local structure. The preview keeps your choice when you change chains or residue ranges.
- Guests press **Ready**. The host presses **Start race**. Each heat opens with a 5.5-second flyover. The protein ribbon unfolds into the course, then the camera settles behind your kart for **3, 2, 1**. Your device’s reduced-motion setting replaces the orbit with a steady view and a fade to the grid.
- Join mid-race with **Watch**. Tap **Next kart** or use your steering or jump keys to switch views. A free seat is reserved for you when the series returns to the lobby. With eight human racers, spectators can still watch and return to the title when the lobby reopens.
- Reloading the same tab recovers a seat for eight seconds. If the host leaves, the next player takes over.
- The clock stops at the checkered line. Watch your kart [boost through the arch](theme_preview/gameplay/finish.mp4) before following the next driver. The classics have a four-minute limit and a 35-second cutoff after the first finish. Longer courses extend those limits. At the end of the series, the host can return everyone to the lobby or wait 20 seconds for the automatic return.

![Multiplayer lobby with the racers, ready status, chat and race setup](docs/lobby.jpg)

The host listens on loopback and detected private IPv4 addresses and accepts peers on the corresponding subnet. Guest Wi-Fi, firewalls and client isolation may block invitations. Restart after changing networks to refresh the QR code. Launch with `--local` for this computer only. The launcher tries ports 8080–8090 in order. A different port has a separate browser library.

### Invite racers over the internet

The game itself never listens on a public address. To play with friends on other networks, run an HTTPS reverse proxy such as [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel) on the host computer and set `PUBLIC_URL` to its address. After `npm ci`, start the game and then the proxy in a second terminal.

```sh
PUBLIC_URL=https://name.example.ts.net node server.js --local
```

```sh
tailscale funnel 8080
```

In PowerShell, start the game with `$env:PUBLIC_URL='https://name.example.ts.net'; node server.js --local`. Run `Remove-Item Env:PUBLIC_URL` before you host a LAN game from the same window.

The server then also accepts this exact host and origin from the proxy, and the invite link and QR code point to it. Use an HTTPS address without a path. The proxy must run on the same computer and keep the original `Host` header. Without `PUBLIC_URL` the server only answers on this computer and your local network.

Published games use lobbies. **Play** joins a public lobby that is waiting for racers, or opens one if there is none. When no more lobbies can open, it lets you watch a public race instead. The title screen lists all public lobbies with their hosts and offers **Watch** for a running race. **Create private lobby** makes you the host of one that is not listed. Its invite link, QR code and six-character code are under **Invite**. Guests open the link or type the code on the title screen, then press **Join**. Anyone with the code can join, so share it only with people you want to race. Each lobby has its own racers, chat, tracks and races. When the host removes a racer, the lobby also gets a new code and link. That keeps a guest out of a private lobby, but anyone can return to a public one. An empty lobby closes after about half a minute.

The address itself is not secret, since HTTPS certificates are listed publicly. Strangers who find it can join public lobbies and read their chat. They cannot see or join a private lobby without its code, but they can create their own and use up the free ones. Each lobby runs on its own thread, which keeps heavy work away from races in the others. One that runs out of memory closes alone. A series holds up to 32 races.

Up to four lobbies can run at once. Set `MAX_LOBBIES` to a number from 1 to 16 to change that. Stay near the number of processor cores and allow about 125 MB of memory for each. When all are in use, the title screen says so. Stop the proxy after playing if you do not need it. LAN games still use one open room without a code.

## Grand Prix

Open **Grand Prix** in the lobby. Switch between **Standard** and **Wild folds** for two versions of the Lantern, Orbit, Helix and Prism cups. Both sets visit the same 16 themes in the same order. Wild folds starts with short, helical courses and ends with a 19.67 km run across four fibronectin repeats.

Each cup shows four rotating tracks, their environments, distances and residue counts. The color bars show helices, sheets and loops. The points preview updates with the size of the grid. The protein name and function appear in the preview, on the starting flyover, while you wait for other drivers to finish and on the standings.

The host chooses **Use** on a cup, waits for guests to ready up, then presses **Start Grand Prix**. Selecting a cup replaces the current order. Open the cup again to change it or **Keep first race only**. See [cup orders, protein sources and measurements](docs/circuits.md).

![Four protein tracks in the Helix Cup](theme_preview/helix-cup.jpg)

### Random Cup

Choose **Random Cup** to draw four proteins from the [RCSB Protein Data Bank](https://www.rcsb.org/) and four different random themes. Review the models and distances, then choose **Use Random Cup** and **Start Random Cup**. You can redraw or close the preview without changing the lobby. **From library** draws from matching built-in tracks and works offline.

To edit one race, open **Random Cup** and use the controls under the protein name. **↻ Redraw** replaces only that protein. Choose **From RCSB** or **From library**. The theme stays the same. To change just the scenery, pick a theme from the dropdown. Themes used by the other three races are unavailable. Choose **Use Random Cup** to share the changes with everyone, or close the preview to discard them.

Each chain has 150–500 observed residues. Helices and sheets must each make up 30–70% of their combined residue count. Loops still form part of the track. For example, 60 helix, 40 sheet and 100 loop residues give a 60/40 split on a 200-residue course.

Only the host contacts RCSB. To keep downloads small, the [Search API](https://search.rcsb.org/) query selects experimental entries with one model and at most 18,000 deposited atoms. The game samples across the index, then checks the specific chain and its annotations in the downloaded mmCIF. The host shares the four accepted tracks with seated players. Everyone gets the same order, scenery and points rules.

![A Random Cup draw with four protein models, random themes and helix-to-sheet ratios](docs/random-cup.jpg)

### Make your own series

The host chooses the first course and presses **+ Add race** underneath it for each additional sprint. Select **Tracks** or **PDB ID or file**, choose the theme and press **Add to series**. Use ↑ and ↓ to change the order. The list scrolls and accepts repeat courses, including the same structure in different environments. Editing the list clears guest readiness.

**Start series** keeps the same racers and equipment through the last heat. Custom series and preset cups use the same scoring and awards.

### Standings and the crown

The grid has two staggered lanes. The first kart starts front left and the second starts half a row back on the right. Each later race reverses the previous heat's finish order, including CPU racers. The winner starts last. Drivers who didn't finish start ahead of the finishers, with the least distance covered first.

The winner earns one point per kart in that heat. Each following finisher gets one fewer point. A DNF earns zero. The [scoreboard](theme_preview/standings.jpg) shows each driver's latest finish, points earned, total, gap to the leader and places gained or lost. The latest race breaks points ties. The host can press **Next race** or wait 12 seconds.

The last track hosts a [crowning ceremony](theme_preview/ceremony.mp4) for the top three drivers who scored. Use **View podium** to hide the standings. Returning to the lobby clears the scores and keeps the track order for a replay. Save individual tracks to keep them after the room empties.

## Controls

| Key | Action |
| --- | --- |
| W or ↑ | Accelerate |
| S or ↓ | Brake |
| A / D or ← / → | Tap to adjust your line or hold to turn. Release to keep your new heading. |
| 1 | Tap to fire one O₂. Hold for 1 s and release to fire a mega shot using five O₂. |
| 2 | Use the first queued item. With an empty queue, drop a collected lipid. |
| Shift | Tap halfway through **2** for the strongest free rocket start. After **GO**, tap to spend one boost unit, even without throttle. |
| Alt | Hold while turning to drift. Release on gold for stage I or on pink for stage II. |
| Space | Jump over proline walls, slicks, oxygen shots or another kart |
| Esc | As host, pause or resume the race for everyone. As a guest, open or close your own menu. |
| M / F | Toggle sound / fullscreen |

On touchscreens hold **Go** and use the steering arrows. Hold **Drift** while steering. Tap the red O₂ button to shoot or hold and release to fire a mega shot. The button next to it shows your active item. Tap the lightning bolt to boost or **Jump** to hop. Sound starts after the first interaction.

In solo play or as the LAN host, press **Esc** or tap the pause button to stop the race, including the countdown and audio. Close the menu to resume. Guests and spectators can change their own settings while the host controls the pause.

Open the speaker on the title or lobby screen, or press **Esc** in a race. **Sound → Race music** starts on **Overdrive** unless you saved a different preference. Choose **Original** to switch back. Each of the 16 environments has [two arrangements](docs/themes/soundtrack.md). On Lava Caldera, choose between the industrial techno of *Cinder Pulse* and the faster drum and bass of *Core Breach*. Each player can switch independently at the current point on the race clock.

All six sound sliders start at 80%. Open the **Settings** gear beside the speaker for **Key bindings**, **Show start boost helper**, **Item reel size** and **How to play**. Click a binding and press the desired key. **Esc** cancels an edit. **Backspace** clears an alternate. Assigning a key already in use swaps the bindings. Turning off the start helper hides the guide and touch highlight without changing the launch timing. These preferences stay in your browser.

**Power-ups** controls the sound of opening an item box. **Shots & impacts** controls shots, hits and incoming alarms. A mega-shot warning speeds up as the shot closes in and stops when the kart escapes. Listen for the dive after a tele-shot locks on. The shooter and the target hear the impact only if it lands.

![Lobby settings with key bindings, start helper and item reel size](docs/settings.jpg)

![The two staggered lanes on Lysozyme Sprint, seen from the back of the grid](docs/grid.jpg)

For a **rocket start**, hold the accelerator and tap Boost as the marker passes between the two white lines during **2**. On a phone, tap the lightning bolt. Your first tap during the countdown sets the acceleration for the first second of the race and costs no charge. Tap with **1.4–1.6 seconds left**, including either edge, to add the same stage II burst you earn on a long drift. The strongest start is at 1.5 seconds. Skip the tap for a normal start. Boost taps during the flyover are ignored.

| Time left before GO | First second of acceleration before the stage II bonus |
| --- | --- |
| More than 2 seconds | 20% of normal |
| 2 to 1.5 seconds | Rises from 120% to 180% of normal |
| 1.5 to 1 second | Falls from 180% to 120% |
| 1 to 0.5 seconds | Falls from 120% to normal at 0.75 seconds, then to 20% |
| 0.5 seconds or less | 20% of normal |

The mirror at the top shows the track behind you. The name, color and distance identify the nearest trailing kart. A boost makes collisions shove rivals sideways. The speedometer reads **residues per second (res/s)** along the track. You pass more residues per second where the backbone folds into a compact helix.

**Jumping.** A jump normally reaches 3.9 m in about 0.36 seconds and lands after about 0.72 seconds, even on a tunnel ceiling. Press Jump again in the last 0.15 seconds to launch as soon as you touch down. Holding it gives just one jump. Stay low for O₂, sugar and ATP. A jump over a purple slick always reaches the shield badge, even at the top of the arc.

On **blind bends**, gold guardrails catch the kart on either side. You can slide along a rail at speed, even after a bump. Helix entrances and the unfolding exit stay open. Aim for the turquoise lines. Once you reach the flat ribbon, rails protect both sides for three residues or until the next helix approach. Lamps and signs are scenery.

On **open edges**, your kart's center can skim up to 1.2 m beyond the curb. Farther out, you have 0.32 seconds to steer back. If you're already moving back toward the road, you get another 0.12 seconds to finish the recovery. Crossing 3 m beyond the edge while grounded triggers a fall immediately. A fall sets you back 32 m.

**Steering.** To change lanes, tap toward the lane, then tap the other way to straighten up. If the two keys overlap, the most recent press wins. The wheel takes a moment to reverse, so start your correction a little early. Steer through bends even on the sides of a cylinder. Boosts soften steering per metre, even when you stack a pad, a drift and Shift.

**[Windschatten](theme_preview/gameplay/windschatten.jpg).** Follow the same moving racer for three seconds. Stay within 36 m behind them and 3 m to either side. A blue meter fills as you follow. When it turns gold you get 30% more acceleration and 10% more top speed, without spending boost. Pull out to pass and the bonus lasts another 1.5 seconds. Falling or tumbling cancels it.

**Incoming oxygen.** Line up before firing. Regular shots acquire rivals within 4.5 m to either side and can steer sideways at up to 6.75 m/s. Only the driver in the line of fire hears the warning. Beeps start up to 0.82 seconds before impact and rise in pitch and speed. Jump as they speed up. A close-range shot gives less warning. Adjust the alert with **Shots & impacts**.

**Drifting.** Once you're up to speed, hold either Alt key and turn. The threshold scales with race speed. Steer into the turn to tighten it, let go of the steering key to hold a gentle arc, or steer against the slide to go wider. Braking, jumping, hitting a proline, getting shot or slipping interrupts the drift. You can rebind Drift under **Esc** if your desktop reserves Alt.

Release Alt to claim the highest stage you've reached. Both boosts last 0.64 seconds and cost no charge.

| Stage | Slide distance | Cue | Extra speed at normal pace |
| --- | ---: | --- | ---: |
| I | 22 m | Gold sparks | 14 m/s |
| II | 88 m | Larger, vibrating pink jets | 18.2 m/s |

![A fully charged drift with pink jets and a stage II release prompt](theme_preview/drift/stage2.jpg)

Every five seconds, racers still on the road get a speed adjustment based on their distance behind the leader. The last kart gets up to 10% more top speed and boost speed. The advantage scales down when the entire pack is within 18 m. A solo run gets no bonus.

### Race your own protein

1. In the lobby, click **Upload** above the protein name. Open a local PDB, ENT, CIF or mmCIF file, or enter an ID such as `1AVD` and press **Fetch PDB**. Any driver can look up a structure at RCSB. Both options accept up to 64 MiB.
2. Choose one chain or keep all of them. Drag the protein left, right, up or down to rotate it between the jets. You can also focus the preview and use the arrow keys. **Roll** turns the fold in 15° steps. **Reset** restores the starting angle. Toggle **Inspect kart** to turn the whole kart without changing the fit.
3. Pick **Structure** to color helices, sheets, loops and the translucent shell separately. **Solid** uses one color for the entire protein. **Spectrum** runs from blue at the N terminus to red at the C terminus of each chain. Gaps leave the gradient intact. Rotation and colors have no effect on driving.
4. Give your racer a label and press **Use racer**. Closing the preview discards edits. You can change jets and buffers in the lobby. An arrow or a swatch in the garage returns you to a stock model. Reopen **Upload** to edit or reuse your last fold in the same tab while you stay in the room.

![1AVD with the Pulse Trio jets in the racer preview](docs/custom-racer.jpg)

The game reads the first model and counts observed Cα positions in chains with at least three residues. A racer can have 3–3,072 residues and up to 64 ribbon segments. For a larger assembly the preview selects the longest chain that fits. Chain boundaries and gaps over 7 Å start new segments. The translucent surface follows the simplified trace. Two short clips fasten the engines directly to the protein.

The colored strip counts residues in helices, sheets and loops. If a chain has no secondary structure annotations, the game estimates them from the Cα positions.

Local files stay on your device. **Fetch PDB** sends the ID to RCSB. In solo play the racer stays in your tab. In multiplayer, **Use racer** shares the label, scaled Cα trace, helix/sheet pattern, orientation and colors with the host, other drivers and spectators. The game leaves out the sequence, atom records and filename.

**Size.** A 200-residue racer has 100% mass. A 50-residue protein accelerates about 9% faster than a 500-residue one. In an ordinary side bump the lighter one gets about 1.6 times the sideways kick. The larger one keeps about 4.5 percentage points more speed after an oxygen or proline hit. Going beyond 500 residues gives at most another 3.3% mass. Every racer has the same collision width.

**Shape.** More sheet among the structured residues means tighter turns, faster boost regeneration and slightly less top speed. From all helix to all sheet, the full difference is 5% in speed and 12% in steering rate. A fold with only loops gets the midpoint. Uploads start with the same base values regardless of the previous stock choice. The preview and garage show top speed in residues per second (res/s) using your current jets and the average spacing between residues on the selected track.

### Jets and buffers

The [RAD garage](theme_preview/gameplay/rad-speed.jpg) shows top speed in **res/s** alongside kcat and KM. It uses your jets, the race speed setting, host speed tuning and the track's mean residue spacing. Boosts and catch-up bonuses apply during the race.

Use the arrows or tap the jet and flask symbols to cycle equipment. **Jet speed** shows the engine contribution alone. Try the wide green Vortex Ring turbines for a faster start with a heavy protein, or the three narrow Pulse Trio nozzles on each side to gain straight-line speed with a sheet-rich fold.

Each jet has its own boost sound. [Try the jets with the race HUD](theme_preview/overdrive/selected/index.html) or [listen to all five](theme_preview/rocket-boosts.mp3) in table order, three seconds each. Adjust **Rocket boost** in the sound menu to change their volume independently of the engines.

| Jet | Speed | Handling | Acceleration | Boost sound |
| --- | ---: | ---: | ---: | --- |
| Ion Comet | 100% | 100% | 100% | Atlas + Ratchet |
| Solar Flare | 106% | 85% | 100% | Quasar |
| Plasma Twin | 94% | 117% | 100% | Twin Coils |
| Vortex Ring | 97% | 108% | 106% | Maglev |
| Pulse Trio | 103% | 93% | 100% | Bit Rocket |

The bar to the right of your speed starts with one boost. Each press spends a whole cell. Tap again to extend the burst. Holding the key only spends the first cell. The garage shows your full refill time. Every buffer takes 40 seconds on an all-helix racer, 30.8 seconds at an even split and 25 seconds on an all-sheet racer. Each extra 10 percentage points of sheet among the helices and sheets adds 6% of the base refill rate. A sugar restores one whole cell. The flask appears in the garage and its color carries over to the afterburner.

| Buffer | Boost cells | Strength | Duration | Flame |
| --- | ---: | ---: | ---: | --- |
| Phosphate | 4 | +24 m/s | 1.00 s | Cyan |
| HEPES | 3 | +34 m/s | 0.85 s | Orange |
| MOPS | 5 | +16 m/s | 1.10 s | Green |
| TRIS | 4 | +19 m/s | 1.35 s | Violet |
| MES | 5 | +21 m/s | 0.85 s | Pink |
| Citrate | 3 | +22 m/s | 1.45 s | Gold |

Hover over either flask or focus it with Tab for the buffer’s useful pH range and a racing tip. The ranges come from the [Merck Biological Buffers Selection Guide](https://www.merckmillipore.com/deepweb/assets/sigmaaldrich/marketing/global/documents/406/052/biological-buffers-selection-guide-ps3138en-mk.pdf) and the [Buffer Reference Center](https://b2b.sigmaaldrich.com/US/en/technical-documents/protocol/protein-biology/protein-concentration-and-buffer-exchange/buffer-reference-center). The boost effects are fictional.

### Race speed and developer settings

The host sets **Race speed** for everyone, including CPUs, across the whole series. **Medium** keeps the original pace. **Slow** runs at 70% of that speed and **Fast** at 130%. Acceleration, braking and boost thrust scale with the setting. Steering response, jump time, projectile speeds and item timers stay the same.

Only the host running the development game with `npm start` can adjust the track in the lobby’s **Settings** menu. The browser game and regular downloads use the level presets. Release a slider to update the whole room.

- **Track width** scales the road, helix radii and pad widths together from 75% to 125%. **Reset** restores 100%, which matches the old 130% width on every level.
- **Track bend** adjusts how much a loop banks to turn a climb or dip into a corner, from 0% to 150%. The protein backbone stays fixed. **Reset** and changing levels both restore the selected level’s bend.

The development host can also pause with **Esc** and use **Developer tuning**. Higher **Inertia** slows the steering response and lets the kart slide longer. **Speed** multiplies the lobby speed setting. **Handling** changes how fast the kart turns. Each slider runs from 25% to 200% and affects every kart on resume. The values carry over to later heats. **Reset all** or an empty room restores **100% on all three sliders**. The new inertia default matches the former 130% setting. Normal and drift steering are 10% gentler at the same handling setting.

### Track level

The host sets one level for the whole series. It also applies to single races and imported courses. Hard keeps the full loop bend. Medium and Easy soften it in ten percentage point steps. The table compares road widths with Easy. Helix radii are the same across levels. Karts and their collision hulls are 15% smaller than in version 1.2.0.

| Level | Loop bend | Loop and sheet width | Proline clearance | Helix exit |
| --- | ---: | ---: | ---: | --- |
| Easy | 80% | 100% | 1.85 m | The whole cylinder opens into the road. |
| Medium | 90% | 95% | 2.20 m | Aim between the amber guides. |
| Hard | 100% | 95% | 2.55 m | Aim between the amber guides. |

On Medium and Hard, aim for the turquoise lane. The amber guides spread from the road-facing half to the curbs as the cylinder opens. If you enter the red side, steer back while there’s still pavement under the kart. A fall starts only after you go past the actual edge and exhaust the usual recovery margin. You can jump across a gap if you land back on the road.

| Section | Driving tip |
| --- | --- |
| Loop | The ribbon is 24.79 m wide on Easy. Floating gold arrows show the next turn over a crest. Downward arrows mean a straight drop. |
| Gold β-sheet | The road opens to 44.59 m on Easy and flares near the arrowhead. Choose a pickup lane or pass a rival. |
| Red α-helix | Choose reachable pads on the outer cylinder or inside wall. The exit sign points toward the outgoing road even when it is hidden. In the last 120 m, follow the turquoise arrows and straighten up between the lines. A double stripe marks where the cylinder starts to open. |

Both kinds of helix limit steering to about 26.6° from the track axis. Even on full lock, you travel at least two metres forward for each metre you steer around the cylinder. Gold pads preserve your heading and slide. At Medium race speed, every jet gets the same 10 m/s kick and 20 m/s extra top speed for 0.85 s. Chaining pads refreshes the timer. Pads and ATP share one pickup boost. Line up the exit before you take the last pad. Shift still works on top of a pad.

![Following the turquoise guide lines toward the helix exit](docs/tunnel.jpg)

| Object | Effect |
| --- | --- |
| Red O₂ pair | Glutamate gives three lanes and aspartate gives two. Each pickup adds one shot up to seven. A hit slows an opponent for 1.65 s. |
| Gold β-D-glucose | Each threonine offers one sugar that refills one boost unit. |
| Green ATP molecule | Appears in gaps between residues and gives an immediate 1.65 s burst. |
| Floating lipid | Isoleucine gives a lipid with a purple head and two gold tails. Carry up to three in reserve. When the item queue is empty, press **2** to drop one. Allow 0.8 s between drops. Each slick catches the first rival to drive over it or disappears after 10 seconds. Your own drops are harmless to you. |
| Purple lipid slick | Shields neither stop slicks nor lose a charge to them. All slicks take 10% of your speed and make you slide for 1.4 s. Jump through the badge over a permanent valine or leucine slick for a one-hit shield lasting 5 s. A stronger shield stays in place. |
| Yellow [sulfur burst](theme_preview/drift/sulfur.jpg) | On an outer helix, cysteine spills [yellow sulfur from one ring segment](theme_preview/gameplay/sulfur.png) across a quarter of the cylinder. Elsewhere, avoid a twisting column up to 35% of the road width. Even in midair, contact costs 10% speed, makes you slip for 1.4 s and blurs the road for 5 s. A shield blocks all three effects and shatters, even with charges left. |
| Gold Cα chevrons | Boost along your chosen line for 0.85 s. |
| Proline | Jump the striped barrier. An unshielded hit costs a standard kart 66% of its speed on every level, up from 44%. The wall spans the whole road, even inside a helix. Follow the gold section over a Cα pad to earn its boost in midair. |
| Glycine | Mint diamond tiles mark a short, shifting bottleneck on a loop or β-sheet. Helices keep their radius. |

The game uses the wwPDB Chemical Component Dictionary models for [β-D-glucopyranose](https://www.rcsb.org/ligand/BGC) and [ATP](https://www.rcsb.org/ligand/ATP). The road and the icons use the same heavy atoms, ideal geometry and bond orders. Hydrogens are implicit. The six flask models come from [PO4](https://www.rcsb.org/ligand/PO4), [EPE](https://www.rcsb.org/ligand/EPE), [MPO](https://www.rcsb.org/ligand/MPO), [TRS](https://www.rcsb.org/ligand/TRS), [MES](https://www.rcsb.org/ligand/MES) and [CIT](https://www.rcsb.org/ligand/CIT). Colors, effects and handling values are game choices.

## Item boxes

The first ten seconds are clear of item boxes. After that, look for four floating brass cases about every ten seconds at Medium cruising speed. Jump for the rows above proline walls. Gaps without a suitable proline get a row on another residue, clear of glycine. You can collect one case per row. Each case returns after two seconds.

The [item reel](theme_preview/overdrive/selected/reel-150.jpg) spins halfway down the right side, above the **Next** slot. In **Settings** or the **Esc** menu, choose **Item reel size** to switch between 150% (default) and 200%. The [bottom strip](theme_preview/overdrive/selected/dashboard.jpg) shows oxygen and lipids on the left, speed in the middle and boost on the right. Your active and queued items sit just above the boost bar.

**Sugar, full tanks, shields, heme, IPTG and super boost apply immediately** and leave both inventory slots alone. Press **2** to use the oldest carried item. A third carried item replaces the oldest.

| Item | How to use it |
| --- | --- |
| Heme | Instantly loads three O₂, even above seven. With at least five rounds, hold **1** for 1 s and release to fire a mega shot. The fireball homes in at 99.2 m/s. Jump as the alarm speeds up. A shooter within 12 m of impact also gets hit. |
| Telepathic shot | Flies over the field and hovers above first place for 1.5 s. Start a fresh boost in the first 0.1 s of the dive to dodge it. A held key, a jump and a shield cannot stop it. |
| Shield | Blocks up to three hits for 10 s. Both shields stop regular shots, mega shots and insulin darts. A sulfur burst consumes the whole shield. Lipids still make you slip. |
| IPTG | Use Boost freely for 20 s. Hold the button for continuous thrust. |
| Sugar | Immediately restores one cell up to your normal capacity. A full tank takes sugar out of the draw. |
| Full tank | Immediately adds a whole tank to your current charge. Blue cells show the surplus. Only this item can overfill the tank. |
| Insulin | Fire a pink dart that empties the target's boost tank, including any surplus. |
| Triple lipid | Drop three slicks, one tap per slick. Remaining drops stay together in one slot. |
| Lipid | Drop one slick behind you. |
| Super boost | Autopilot immediately takes over for 8 s, accelerates and guides you through bends and over hurdles. |
| [Centrifuge](theme_preview/gameplay/centrifuge.png) | Press **2** to raise gravity by 40% for every rival for 8 s. Only affected drivers see the violet edges and timer. Their jumps are lower and shorter, so jump closer to a hurdle. |

A [mega shot sends a kart tumbling](theme_preview/gameplay/mega-tumble.mp4) for 1.82 seconds. A telepathic shot lasts 2.6 seconds. Hold the throttle to drive away the instant you land. The charge bar appears beside your ammo when you have five O₂. Watch the [gameplay preview with sound effects](theme_preview/width/gameplay.mp4) or see the [desktop](theme_preview/width/desktop.jpg), [phone](theme_preview/width/phone.jpg) and [landscape phone](theme_preview/width/landscape.jpg) layouts.

Item boxes use your position when you open them. The leader usually gets shields or lipids. At the midpoint, the base odds are 30% speed (12% sugar, 10% full tank, 8% IPTG), 32% defense (20% shield, 6% lipid, 6% triple lipid) and 38% combat (11% heme, 18% insulin, 9% centrifuge). A full tank removes sugar from the draw and the remaining weights scale to 100%. Drivers at the back get more sugar, full tanks, IPTG and super boosts. Odds change gradually between positions. Finishers still count ahead of you. Super boosts and telepathic shots require a spot in the last third and a gap of at least 260 m to the leader. A telepathic shot also needs an opponent still racing ahead.

## The proteins

The [Standard library](docs/circuits.md#standard) pairs each theme with one distinct PDB chain. Its 16 routes have 156–293 observed residues. Each has 30–70% helix among the structured residues and at most 40% loop overall. [Wild folds](docs/circuits.md#wild-folds) adds 16 chains of 153–368 residues. Try a 281-residue helix on Tropomyosin Spire, a β-barrel on OmpA Ramparts or 62% loops on Pectate Spiral. The two classics below use chain A.

The game smooths the Cα trace, shortens each helical axis and uses a moving local coordinate frame to keep the ribbon continuous. Each helical Cα gets one pad, with angular spacing taken from the trace. Outside cylinders have an 8.36 m radius. Where the route has clearance, half the helices become tunnels with an 11.88 m radius. Distances include the grid and finish straight.

| Course | Source | Residues | Helices | Pads | Distance |
| --- | --- | ---: | ---: | ---: | ---: |
| Lysozyme Sprint | [1LYZ, hen egg-white lysozyme](https://www.rcsb.org/structure/1LYZ) | 129 | 4 | 35 | 4.87 km |
| T4 Overdrive | [168L, T4 lysozyme](https://www.rcsb.org/structure/168L) | 164 | 10 | 107 | 5.40 km |

The roster uses the six highest kcat/KM values among the 30 parent fits in the local RiffDiff figure data. Higher kcat gives higher top speed. Lower KM gives stronger acceleration. Logarithmic scaling compresses the range to keep the race competitive. Your jets modify the kart's base speed and turning rate.

| Kart | kcat (s⁻¹) | KM (µM) |
| --- | ---: | ---: |
| RAD29 | 0.0314 | 107 |
| RAD35 | 0.0366 | 347 |
| RAD30 | 0.0151 | 211 |
| RAD26 | 0.00113 | 67.7 |
| RAD34 | 0.00226 | 189 |
| RAD32 | 0.0111 | 1420 |

The models come from the RiffDiff design files mapped by `rad_names_mapping.csv`. See [Computational enzyme design by catalytic motif scaffolding](https://www.nature.com/articles/s41586-025-09747-9). The translucent envelopes approximate the smoothed heavy-atom shapes. The internal ribbons follow the corresponding Cα paths and DSSP assignments.

## Build a course from a protein

1. As host, select **+ PDB** beside **Course**. Enter a PDB ID such as `1LYZ` or `168L` and press Enter. Your browser requests the mmCIF from the [RCSB file service](https://www.rcsb.org/docs/programmatic-access/file-download-services). This step needs internet access. You can also open a local PDB, ENT, CIF or mmCIF file. Both paths accept up to 64 MiB.
2. Select a protein chain from the first model. The first and last Cα positions count from 1 along the available trace, including insertion codes. Pick 3–1,024 positions. For a longer chain, select the part to race.
3. Check the rotating preview, distance and speed pad count. Enter a course name and select a theme. Choose **Save track** to keep it for later, **Download** to take it elsewhere or **Use course** to race it now.

The browser reads coordinates and helix and sheet annotations locally. For alternate positions it prefers the highest occupancy. On an unannotated chain, a shape heuristic estimates sections for gameplay. Missing portions are bridged between available Cα atoms. Very large gaps, duplicate points or a path that folds exactly back on itself may require a smaller selection.

## Save a track or change its theme

Open **My tracks** in the lobby. The first entry is the course that was in the lobby when you opened the menu. Choose a saved track from the same list. Its model turns against a preview of the selected sky.

![Saved Lysozyme Sprint with the Winter Observatory sky](docs/my-tracks.jpg)

- **Save track** keeps a copy in this browser on this game address. Guests can save the current course too. A new name or theme lets you **Save copy** without replacing the original. **Delete** removes only the chosen local copy after confirmation.
- **Download** writes a portable `.pc-track.json` file. On a different computer, browser, host address or port, select **My tracks → Open file**. Preview it, then choose **Save track** to add it to that browser. Browser saves use IndexedDB. Clearing site data or closing a private session can remove them. Download any course you want to keep long term.
- **Theme** pairs any protein with any of 16 environments. Each changes the sky, scenery, paving, lamps, start and finish arches, and race music. The route, driving physics and item rows stay the same. Lysozyme Sprint starts in Moonlit Valley. T4 Overdrive and new structure imports start at Winter Observatory.
- **Use course** applies the selection to the room. Only the host can do this. A new custom course replaces the previous custom slot and clears readiness. The room forgets this slot when the last seat leaves. Saved copies survive.

Save files contain the course name, structure and chain label, selected Cα coordinates, helix and sheet ranges, markers for residues that affect racing, and the theme ID. These markers determine pickups and hazards for everyone in the race. Older saves still load. To add sulfur bursts to a custom track saved before cysteine markers were included, import the original structure again.

The original file stays in the browser. The selected coordinates reveal the fold. Only share a file or use a course with people who may see that structure. The server keeps queued recipes in memory. Racers and spectators receive the custom course and can keep copies. Your private library stays on your device.

## Preview the themes

Open [theme_preview/index.html](theme_preview/index.html) locally to compare the original 14 environments and hear their music. Use ← and → to switch themes and ↑ and ↓ to change views. Choose **Last Spectrum** for rainbow loops and β-sheets, **Lava Caldera** for the lava falls or **Polymerase Drift** for a close look at the DNA and [human polymerase δ complex](https://www.rcsb.org/structure/6TNY).

Select **Race reel** to [watch one sprint across all 14 themes](theme_preview/race-reel.mp4). The edited preview changes scenery on the beat. In a race your theme stays with you to the finish. **Garage** opens the [desktop](theme_preview/garage.jpg) and [phone](theme_preview/garage-phone.jpg) equipment previews. **Grand Prix** opens the Helix Cup film, all four cup menus, seven CPU kart previews and the scoreboards.

[Boost & HUD](theme_preview/overdrive/selected/index.html) plays the same overtake with either reel size and any of the five jets. In [Race effects](theme_preview/overdrive/effects/index.html), **In game · 7** plays the seven selected sounds. Compare the three takes for each cue with the original. Star favorites and use **My picks** to replay or copy them. Both pages work offline.

The [theme guide and fourteen art briefs](docs/themes/README.md) include [Polysome Passage](docs/themes/13-polysome-passage.md), where ribosomes translate a shared messenger RNA, and [Shadow of M87](docs/themes/14-shadow-of-m87.md), inspired by the Event Horizon Telescope image. Both appear in the Prism Cup. The [review notes](docs/themes/review.md) document the original gallery.

Generate a comparison sheet of the same eight in-game views on the two classics, or render a full music cue with a local Chrome installation.

```sh
node tools/preview-theme.js --theme moonlit-valley --output .test-output/pc-valley.jpg --overwrite
node tools/preview-theme.js --theme last-spectrum --circuit-at 6820 --output .test-output/pc-atg7.jpg --overwrite
node tools/preview-theme.js --theme winter-observatory --output .test-output/pc-winter.jpg --overwrite
node tools/preview-music.js --theme polymerase-drift --output .test-output/pc-counterstrand.wav --overwrite
node tools/preview-music.js --theme polysome-passage --mix overdrive --output .test-output/pc-frameshift.wav --overwrite
node tools/preview-music.js --theme shadow-of-m87 --mix overdrive --output .test-output/pc-last-transmission.wav --overwrite
node tools/preview-music.js --podium --output .test-output/pc-the-laurel.wav --overwrite
```

## Development

Edit the source and run it directly. With Node.js 18 or newer and npm in the repository root, run

```sh
npm ci
npm start
```

Open [the local game](http://127.0.0.1:8080). Stop it with Ctrl+C. Use `PORT=8081 npm start` to change the port or `npm start -- --local` to restrict access to this computer. The setup launcher runs a separate snapshot. [Release instructions](docs/release.md) cover the standalone packages and GitHub Pages.

- `npm test` exercises the physics, molecular assets, theme registry, portable track files, lobby, server and real WebSocket connections.
- `npm run test:hud` checks the dashboard, inventory, rear-view mirror and both reel positions and sizes in Chrome. It renders all seven race effects and tests the five jets through ignition, sustained boost and release.
- `npm run test:racers` tests private previews, local files, PDB lookup with a fixture, rotation, colors, chain selection, equipment, flask tips and two-player racing through the podium on desktop and touch screens.
- `node test/racer-balance.js` races eight sizes on all 34 courses. Each size takes every grid slot once per course, with the same mix of AI drivers, jets, buffers and secondary structures.
- `npm run test:browser` runs two independent Chrome clients and a spectator with a temporary local server. It exercises the garage meters, simultaneous boost and drift controls, the start helper, shared item rows, charged shots, shield hits, targeted warnings, helix exit cues, touch input, the QR invite, pickups, jumping, the mirror, course import, local saves, file transfer, deletion, reconnection, results, rematches and host transfer. Set `CHROME_PATH` to select a custom Chrome executable.
- `npm run test:browser -- --lan --full` uses both loopback and a private IP and drives a full race. Both browsers run on the host. The optional `--gpu` flag selects headless Vulkan on compatible Linux systems.
- `npm run test:series` exercises two complete short races with lobby chat, ready status, equipment, key bindings, sound settings, paused developer tuning, themes, reordering and reconnection. Add `-- --online --lan --gpu` to use real RCSB coordinates over a private LAN with Vulkan. The default uses a local structure fixture.
- `npm run test:prix` opens two Chrome clients, previews the cups and CPU models, then checks four fast-forwarded heats, points, the podium, music, reduced motion, reconnection and replay.
- `npm run test:random` tests the theme gallery, a failed lookup, offline and RCSB draws, single-race edits, guest previews and all four heat transitions with local fixtures. Add `-- --online --lan --gpu` for live RCSB data and two browsers on the host’s LAN interface with Vulkan.
- `npm run test:themes` checks the saved music preference, races through every environment on a disposable server, switches mixes in each heat and checks rendering, boost and scoring with fast-forwarded finishes.
- `node test/performance.js` samples five 5-second windows of an eight-kart sprint at a 1080p viewport in headless Chrome with Vulkan. Use `--theme winter-observatory` to compare backgrounds or `--readback` to disable GPU compositing on drivers that need it. The output includes the active graphics device and actual canvas resolution.
- The Node server simulates at 60 Hz and sends snapshots at 20 Hz. Clients predict motion between updates. The renderer builds nearby road sections, instances collectibles and effects, uses smaller meshes for opponents and adjusts render resolution for slow frames. A small secondary camera refreshes the mirror at up to about 30 Hz.
- `structure-worker.js` and `structure.js` read local structures. `course.js` and `protein.js` check course and racer data on both sides of the connection. `fold-mesh.js` builds racer surfaces in the browser. `track.js` handles every route, including the built-ins. `race.js` supplies shared driving physics and the server's item and collision rules.
- **Night Watch** plays in the lobby. Moonlit Valley opens with **Redline** or **Switchback**. [Race scores](public/scores/index.js) use Web Audio and the race clock. See [music.js](public/music.js) for the instruments and [sound.js](public/sound.js) for the mixer, rocket and gameplay sounds.
- [Environment artwork and generation prompts](docs/art.md) cover all 16 skies, road textures and the models for Polymerase Drift, Polysome Passage and Shadow of M87.
- The server caches its public assets at startup. Restart it after editing. Only game assets and selected library files are served.

### Optional art rebuild

All necessary assets are already in `public/assets`. The [standard tracks and CPU karts](docs/circuits.md#rebuild-the-models-and-courses) have their own rebuild instructions. An art rebuild for the classics and player karts uses Python with NumPy, SciPy, scikit-image, MDTraj and Biopython. The original RiffDiff checkout needs the parent fits in `experiments/rad/figure3_kinetic_data` and the design models in `manuscript/data/design_models`. Set `RIFFDIFF_DIR` to the RiffDiff checkout and `PDB_DIR` to the directory containing the two mmCIF files.

```sh
python tools/bake.py --riffdiff "$RIFFDIFF_DIR" \
  --lysozyme "$PDB_DIR/1LYZ.cif" --t4 "$PDB_DIR/168L.cif" \
  --output public/assets --overwrite
```

The baker stages the complete set before replacing generated models and metadata. It leaves the hand-drawn logo and other files intact. Neither Python nor the original research directories are needed to play.

To rebuild just the eight small molecules, download the CCD files named `BGC.cif`, `ATP.cif`, `PO4.cif`, `EPE.cif`, `MPO.cif`, `TRS.cif`, `MES.cif` and `CIT.cif` from RCSB into one directory. Set `CCD_DIR` to that directory. Run `python tools/bake_chemistry.py "$CCD_DIR" public/assets/chemistry.js --overwrite` with NumPy and Biopython installed.

## Credits

- **[mabr3112](https://github.com/mabr3112)** created Protein Cart, designed the racing mechanics and directed the artwork, music and playtesting.
- **Astra (OpenAI Codex)** wrote the game code, created artwork for the tracks and built the visual effects.

## License

Protein Cart is available under the [MIT License](LICENSE). Third-party libraries, fonts and data retain their own terms. The desktop and browser builds include the project license and third-party notices in `notices.txt`. See [protein sources](docs/circuits.md) and [art credits](docs/art.md) for asset provenance.
