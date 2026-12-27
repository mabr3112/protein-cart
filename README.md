# Protein Cart

**[Play solo in your browser](https://mabr3112.github.io/protein-cart/?play)** · **[Download the game](https://github.com/mabr3112/protein-cart/releases/latest)** · [Desktop app](#desktop-app) · [Set up from source](#set-up-from-source)

Race along a protein backbone alone or with up to 11 friends on one local network. Strap jets to a RiffDiff retro-aldolase or [fly your own protein](#race-your-own-protein) on a sprint or a [disulfide circuit](#disulfide-circuits). Pick one of 48 Grand Prix tracks, enter a four-race cup, or build a series from PDB IDs, local structures and saved tracks. Lysozyme Sprint and T4 Overdrive are also available under **Classics**.

![Protein Cart title screen](docs/title.jpg)

![GFP races through a helix and overtakes other karts on Adaptin Arc](docs/gameplay.webp)

## Play solo

Choose **Tutorial** to practise on a short track with guardrails. Each lesson pauses until you press **OK**. Practise the start boost with the countdown gauge, then learn to drive and steer. The kart accelerates automatically during the remaining drills. If you miss an action, press **OK** to try again or **Skip lesson** to move on.

The final lesson is a **two-lap race** against three Easy CPUs. Hold the accelerator again and steer right through both bends of the flat, guardrailed oval. Collect O₂, shields and item boxes on the two β-sheet straights. Finish in any place to see your time and position. Choose **Race again** to repeat just the race. The entire tutorial runs in your tab and never joins a lobby.

Choose **Play**, pick a course and press **Start race**. CPUs fill the grid to 12 racers by default. Choose a smaller number under **CPU racers**, or set it to zero for a time trial. Use the garage arrows to try RAD35 and [16 more protein racers](docs/circuits.md#cpu-racers) with your current equipment. Open **Proteins** to inspect a kart and choose **Use setup** to take its jets and buffer too. Flags show the CPU lineup. You need a browser with WebGL 2 and a keyboard or touchscreen.

The [short address](https://mabr3112.github.io/protein-cart/) and the Play solo link open the same game. If a browser still shows an old title screen, open [Play solo](https://mabr3112.github.io/protein-cart/?play) once while online to refresh the offline copy.

The browser edition runs each race in its own tab. Once your browser has cached the site, you can reopen it offline while the cache lasts. Local structure files and library draws work offline. Looking up a PDB ID or drawing from RCSB requires internet access. Reloading ends a solo race. Use **My tracks → Download** to transfer saved tracks between editions.

## Desktop app

The optional Electron app opens Protein Cart in its own window. Press **F** or **F11** for fullscreen. The built-in tracks work offline. For a LAN race, choose **Play → Invite** and share the link or QR code with friends on your network. Closing the window stops the host.

To install from this checkout, use the Node version in `.node-version`. Run these commands from the project root with internet access.

```sh
npm ci
npm ci --prefix desktop
npm run install:desktop
```

On Linux, open **Protein Cart** from the applications menu. The installer copies the game and runtime into `~/.local/share/protein-cart-desktop` and adds a menu entry under `~/.local/share/applications`. It honors `XDG_DATA_HOME`. To refresh the installed copy, close the app and run `npm run install:desktop -- --overwrite` after updating the checkout and dependencies.

For development, skip the install step and run `npm run desktop`. The app uses port 18081 by default. Choose **Play on this computer only** from the Linux launcher’s context menu or run `npm run desktop -- --local` for a loopback-only game. Saved tracks and settings are separate from your browser and tied to the port. Use **My tracks → Download** and **Open file** to move tracks.

For [internet hosting](#invite-racers-over-the-internet), set `PUBLIC_URL` when starting the app and point the proxy at the same port. For example, run `PUBLIC_URL=https://name.example.ts.net npm run desktop` and `tailscale funnel 18081` in separate terminals. The desktop host listens only on loopback when `PUBLIC_URL` is set. Stop the proxy after the game.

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

- Enter your name in the **You** row. Pick a racer with **Proteins**, the arrows or the RAD35 button, or choose **Upload** for your own structure. Drag the model to inspect the fold. Choose jets and click the flask to cycle buffers.
- The multiplayer lobby shows each player's racer and ready status above the chat. Type a message and press **Enter** or **Send**. The expand button beside the bell gives the list and chat more space. Tap it again to bring back race setup. The room keeps up to 50 messages in memory until everyone leaves.
- Ring the **bell** beside **Send** to get the other racers’ attention. When you’re alone, you hear the bell yourself. In solo play it sits beside **My tracks**. You can ring once every three seconds. Open the speaker menu and check **Mute lobby bell** to keep the visual notice without the chime.
- The host selects the course and can lower the CPU count. By default, CPUs fill any open spots on the 12-kart grid. Choose **CPU level**, **Track level** and **Race speed** independently. Choose zero CPUs for a time trial or a race with friends. Human drivers get priority over CPUs at the 12-kart limit.
- Choose **Single Race**, **Grand Prix** or **Random Cup** above the course. The gold highlight shows the active format. **Single Race** keeps just the first course in the current order.
- Open **My tracks** to save the lobby course or load a route. Click its scenery thumbnail to change the environment. With **PDB**, you can pick a theme before fetching an ID or opening a local structure. The preview keeps your choice when you change chains or residue ranges.
- In **Single Race**, the dice beside **PDB** draw a protein from RCSB. Check the preview and pick a chain and range. Choose **Random** to draw again or **Use course** to race. For an offline draw use **My tracks → Random**.
- Guests press **Ready**. The host presses **Start race**. On **ATP Synthase Spin** and the 16 Disulfides courses, the full protein cartoon appears for three seconds, then fades to just the race route. Every course has a 5.5-second flyover. The protein ribbon unfolds into the course, then the camera settles behind your kart for **3, 2, 1**. Your device’s reduced-motion setting replaces the orbit with a steady view and a fade to the grid.
- Join mid-race with **Watch**. Tap **Next kart** or use your steering or jump keys to switch views. A free seat is reserved for you when the series returns to the lobby. With 12 human racers, spectators can still watch and return to the title when the lobby reopens.
- Reloading the same tab recovers a seat for eight seconds. If the host leaves, the next player takes over.
- The clock stops at the checkered line. Watch your kart [boost through the arch](theme_preview/gameplay/finish.mp4) before following the next driver. The classics have a four-minute limit and a 35-second cutoff after the first finish. Longer courses extend those limits. Everyone stays on the results screen for 30 seconds before the next race or the return to the lobby. To leave early together, all human racers press **Skip wait** below the rankings. Spectators and CPUs have no vote.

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

Published games use lobbies. **Play** joins a public lobby that is waiting for racers, or opens one if there is none. When no more lobbies can open, it lets you watch a public race instead. The title screen lists all public lobbies with their hosts and offers **Watch** for a running race. **Create private lobby** makes you the host of one that is not listed. The lobby shows its six-character code once you click the dots, and **Copy** works without uncovering it. During a race, both are in the race menu. **Invite** shows the code together with the link and QR code. Guests open the link or type the code on the title screen, then press **Join**. Anyone with the code can join, so share it only with people you want to race. Each lobby has its own racers, chat, tracks and races. When the host removes a racer, the lobby also gets a new code and link. That keeps a guest out of a private lobby, but anyone can return to a public one. An empty lobby closes after about half a minute.

The address itself is not secret, since HTTPS certificates are listed publicly. Strangers who find it can join public lobbies and read their chat. They cannot see or join a private lobby without its code, but they can create their own and use up the free ones. Each lobby runs on its own thread, which keeps heavy work away from races in the others. One that runs out of memory closes alone. A series holds up to 32 races.

Up to four lobbies can run at once. Set `MAX_LOBBIES` to a number from 1 to 16 to change that. Stay near the number of processor cores and allow about 125 MB of memory for each. When all are in use, the title screen says so. Stop the proxy after playing if you do not need it. LAN games still use one open room without a code.

### Keep the best times

Set `BEST_TIMES` to a file to save the five best times for every course, theme, race speed and track level. On a circuit, the fastest lap counts, whatever the number of laps. Imported courses count too:

```sh
BEST_TIMES=best-times.json node server.js
```

In PowerShell, use `$env:BEST_TIMES='best-times.json'; node server.js`. The best three appear before the start, and all five in the course preview and after a single race. A series only shows a new best time. Only people who finish are listed, once for each name. Names are not protected, so anyone can race under any name. Racers without a name share entries such as **Racer 1**. An imported course is recognized by its shape, even under another name. The same course has separate times for every theme, since hazards and pickups differ. Lists for the 300 most recently improved imports are kept. All lobbies share the file. Without `BEST_TIMES`, and with `--dev`, nothing is saved.

List the saved times with their numbers, or remove some of them, even while the game is running:

```sh
node tools/best-times.js best-times.json
node tools/best-times.js best-times.json remove 12 15
```

## Grand Prix

Open **Grand Prix** in the lobby. Choose **Standard**, **Disulfides** or **Wild Folds** for the Lantern, Orbit, Helix and Prism cups. All three sets visit the same 16 themes in the same order. Wild Folds starts with short, helical courses and ends with a 368-residue run across four fibronectin repeats.

Each cup shows four rotating tracks, their environments, distances and residue counts. The color bars show helices, sheets, loops and any bridge anchors. The points preview updates with the size of the grid. The protein name and function appear in the preview, on the starting flyover, while you wait for other drivers to finish and on the standings.

To replace a race, choose **PDB** on its card. Enter an ID, open a local file or choose a saved track. **Replace race** updates the preview. You can change several races before choosing **Use custom Grand Prix** to share all four. Close the preview to discard your edits. Reopen **Grand Prix** to see the shared lineup.

The host chooses **Use** on a cup, waits for guests to ready up, then presses **Start Grand Prix**. Selecting a cup replaces the current order. Open the cup again to change it or **Keep first race only**. See [cup orders, protein sources and measurements](docs/circuits.md).

![Four protein tracks in the Helix Cup](theme_preview/helix-cup.jpg)

### Disulfide circuits

Choose **Grand Prix → Disulfides** for 16 closed tracks on 16 new proteins. Start with **Crambin Crescent** in the Lantern Cup. The gate sits halfway across a disulfide bridge. Cross it to complete a lap. The gate shows the next lap number, then **FINISH** on the final lap. Green sections on the map mark bridges. Each of the [16 themes has its own bridge deck](theme_preview/disulfides.jpg).

Circuits default to **3 laps**. Once a circuit is in the race order, the host can choose **1–9 laps** in the lobby. The setting applies to every circuit in that series. Sprints still have one finish line. The distance shown in the lobby and cup preview includes all laps.

For a single draw, open **PDB**, choose **Disulfide circuit** beside **Random**, then click **Random**. The game finds a suitable protein at RCSB and selects a bridge and direction. You can change both before racing.

For your own circuit, open **PDB** and load a structure such as [5RSA](https://www.rcsb.org/structure/5RSA). Select a chain marked **S–S**. Under **Race route**, choose a single bridge or a combination. Try **Reverse** under **Direction** or change the **Start bridge** on a combined route. The preview lists each stretch of backbone in driving order. **Show more routes** reveals further combinations on proteins with many bridges.

### Random Cup

Choose **Random Cup** to draw four proteins from the [RCSB Protein Data Bank](https://www.rcsb.org/) and four different random themes. Review the models and distances, then choose **Use Random Cup** and **Start Random Cup**. You can redraw or close the preview without changing the lobby. **From library** draws from matching built-in tracks and works offline.

To edit one race, open **Random Cup** and use the controls under the protein name. **↻ Redraw** replaces only that protein. Choose **From RCSB** or **From library**. The theme stays the same. Choosing **PDB ID or file** lets you pick a protein outside the draw rules and turns the lineup into a custom Grand Prix. To change just the scenery, pick a theme from the dropdown. Themes used by the other three races are unavailable. Choose **Use Random Cup** to share the changes with everyone, or close the preview to discard them.

Choose **Disulfides** in the draw menu for four circuits. Every selected bridge joins cysteines 25–199 residues apart, counting along the observed chain. A single bridge gives 26–200 residues including both ends. The same limits apply to the built-in Disulfides cups.

In **Sprints**, each chain has 150–500 observed residues. Helices and sheets must each make up 30–70% of their combined residue count. Loops still form part of the track. For example, 60 helix, 40 sheet and 100 loop residues give a 60/40 split on a 200-residue course.

Only the host contacts RCSB. To keep downloads small, the [Search API](https://search.rcsb.org/) query selects experimental entries with one model and at most 18,000 deposited atoms. The game samples across the index, then checks the specific chain and its annotations in the downloaded mmCIF. The host shares the four accepted tracks with seated players. Everyone gets the same order, scenery and points rules.

![A Random Cup draw with four protein models, random themes and helix-to-sheet ratios](docs/random-cup.jpg)

### Make your own series

The host chooses the first course and presses **+ Add race** underneath it for each additional sprint or circuit. Select **Tracks** or **PDB ID or file**, choose the theme and press **Add to series**. Use ↑ and ↓ to change the order. The list scrolls and accepts repeat courses, including the same structure in different environments. Editing the list clears guest readiness.

**Start series** keeps the same racers and equipment through the last heat. Custom series and preset cups use the same scoring and awards.

### Team tournament

The host can turn on **Team tournament** beside the start button for a race, a series or a cup. You need at least two racers. CPUs count. Players alternate between Helix and Sheet in lobby order, then CPUs fill out the teams. Your team stays the same throughout the tournament.

Both teams earn the usual finishing points. Each team’s score is its total divided by its starting number of racers, so an extra kart on an odd grid gives no automatic advantage. A tie stands. At the end of a series, the top scorers on the winning team take the podium.

### Standings and the crown

After the first racer finishes, even a CPU, everyone else gets five minutes of race time. A countdown appears for the last 30 seconds. Press **Cancel** to remove the deadline and keep racing. Once all human racers finish, any of them can press **Skip wait** to end the race. Unfinished CPUs score zero. The results explain whether time ran out or the players skipped the wait.

The grid has two staggered lanes. The first kart starts front left and the second starts half a row back on the right. Each later race reverses the previous heat's finish order, including CPU racers. The winner starts last. Drivers who didn't finish start ahead of the finishers, with the least distance covered first.

The winner earns one point per kart in that heat. Each following finisher gets one fewer point. A DNF earns zero. The [scoreboard](theme_preview/standings.jpg) shows each driver's latest finish, points earned, total, gap to the leader and places gained or lost. The latest race breaks points ties. The separate 30-second wait on the scoreboard ends early if all players vote **Skip wait**.

Hover over a CPU racer's underlined name in the standings to read about its protein. You can also tap the name or focus it with Tab.

Cards beside the standings highlight unusual performances from that heat. **Air time** tracks the distance covered in jumps. **Windschatten** counts residues with a slipstream boost. Other cards count shield saves, barriers smashed and item boxes opened. A sugar binge can still earn **Prediabetic**.

Every racer hit by a telepathic shot within 15 seconds of crossing the finish line gets a **Victim** card. The usual three cards expand as needed to include every victim and at least two human racers when available. On a narrow screen, scroll below the standings to see them.

The last track hosts a [crowning ceremony](theme_preview/ceremony.mp4) for the top three drivers who scored. Use **View podium** to hide the standings. Returning to the lobby clears the scores and keeps the track order for a replay. Save individual tracks to keep them after the room empties.

## Controls

| Key | Action |
| --- | --- |
| ↑ or Num 8, W | Accelerate |
| ↓ or Num 5, S | Brake |
| ← / → or Num 4 / 6, A / D | Tap to adjust your line or hold to turn. Release to keep your new heading. |
| 1 | Fire one O₂ immediately on press. Carry up to three rounds. |
| 2 | Use the first queued item, including mega shots. With an empty queue, drop a collected lipid. |
| Shift | Tap halfway through **2** for the strongest free rocket start. After **GO**, tap to spend one boost unit, even without throttle. |
| Alt | Hold while turning to drift. Release on gold for stage I or on pink for stage II. |
| Space | Jump over obstacles or slam down near the peak of a β-sheet ramp jump |
| Esc | As host, pause or resume the race for everyone. As a guest, open or close your own menu. |
| M / F | Toggle sound / fullscreen |

On touchscreens hold **Go** and use the steering arrows. Hold **Drift** while steering. Tap the red O₂ button to shoot. Tap the active item beside it to fire a mega shot or use another item. Tap the lightning bolt to boost or **Jump** to hop. Sound starts after the first interaction.

In solo play or as the LAN host, press **Esc** or tap the pause button to stop the race, including the countdown and audio. Close the menu to resume. Guests and spectators can change their own settings while the host controls the pause.

Open the speaker on the title or lobby screen, or press **Esc** in a race. **Sound → Race music** starts on **Overdrive** unless you saved a different preference. Choose **Original** to switch back. Each of the 16 environments has [two arrangements](docs/themes/soundtrack.md). On Lava Caldera, choose between the industrial techno of *Cinder Pulse* and the faster drum and bass of *Core Breach*. Each player can switch independently at the current point on the race clock.

All six sound sliders start at 80%. Open the **Settings** gear beside the speaker for **Key bindings**, **Show start boost helper**, **Item reel size** and **How to play**. Click a binding and press the desired key. **Esc** cancels an edit. **Backspace** clears an alternate. Assigning a key already in use swaps the bindings. The tutorial shows the start gauge and touch highlight. In races the helper starts off. Enabling it leaves launch timing unchanged. These preferences stay in your browser.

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

Race distances count the residues on the route once per lap. For short distances and speeds below, the examples use the mean spacing on Lysozyme Sprint. The in-game guide uses the selected course. The speedometer and gaps to rivals use the local spacing between residues.

The mirror at the top shows the track behind you. The name, color and distance identify the nearest trailing kart. A boost makes collisions shove rivals sideways. The speedometer reads **residues per second (res/s)** along the track. You pass more residues per second where the backbone folds into a compact helix.

**Jumping.** A jump normally reaches a height of about 0.11 residues in about 0.36 seconds and lands after about 0.72 seconds, even on a tunnel ceiling. Press Jump again in the last 0.15 seconds to launch as soon as you touch down. Holding it gives just one jump. Stay low for O₂, sugar and ATP. A jump over a purple slick always reaches the shield badge, even at the top of the arc.

**β-sheet ramps.** Look for cyan arrows across the gold road. Each ordinary sheet gets one ramp at its first phenylalanine (F), tyrosine (Y) or tryptophan (W), if it has one. Ramp centers vary across the middle 60% of the road and stay in the same lane on each lap. Drive up the ramp for a free boost and a high jump. On Lysozyme Sprint the first ramp is at Phe3.

**Slam.** Tap **Space** or your Jump key during the 0.28-second green window near the peak. The timer counts down in seconds at every speed. On touchscreens, **Jump** changes to **Slam** and lights up. You keep your speed through the dive and get an extra one-second boost on landing. The slam hits rivals within 0.33 residues directly beneath or behind your landing, including airborne karts below the height where you started the dive. A shield can block it.

**Slam protection.** From the start of the dive until one second after landing, you’re immune to rival slams. You can smash through pink slam walls and yellow C14 walls, pass fixed proline barriers and cross lipid slicks at full speed. The first successful slam on each sheet raises a pink wall across the track 0.27 residues behind the landing. It lasts 30 seconds unless someone smashes it. Later drivers can still slam for a hit and a boost. Without slam protection, jump the wall like a proline.

On **blind bends**, gold guardrails catch the kart on either side. Sliding along any rail cuts your maximum speed by 10%, including during a boost. Steer clear to regain full speed. Most helix entrances and unfolding exits stay open. Aim for the turquoise lines. Once you reach the flat ribbon, rails protect both sides for three residues or until the next helix approach. Lamps and signs are scenery.

**Boomer** adds rails along every exposed edge. At every level, a loop with three or more consecutive glycines gets rails along the entire run. Above 30% loop content, the game guards a growing share of loop positions, up to every loop on an all-loop track. A seeded draw (42) favors glycines and tight turns and gives every racer the same layout.

On **open edges**, your kart's center can skim up to 0.033 residues beyond the curb. Farther out, you have 0.32 seconds to steer back. If you're already moving back toward the road, you get another 0.12 seconds to finish the recovery. Crossing 0.082 residues beyond the edge while grounded triggers a fall immediately. A fall sets you back 0.87 residues.

**Steering.** To change lanes, tap toward the lane, then tap the other way to straighten up. If the two keys overlap, the most recent press wins. The wheel takes a moment to reverse, so start your correction a little early. Steer through bends even on the sides of a cylinder. Boosts soften steering per residue, even when you stack a pad, a drift and Shift.

**[Windschatten](theme_preview/gameplay/windschatten.jpg).** Follow the same moving racer for one second. Stay within 0.98 residues behind them and 0.082 residues to either side. When the blue box turns gold, wind streaks sweep past your kart. You get 30% more acceleration and 10% more top speed without spending boost. Pull out to pass and the bonus lasts another 1.5 seconds. Falling or tumbling cancels it.

**Incoming oxygen.** Line up before firing. Regular shots acquire rivals within 0.12 residues to either side and can steer sideways at up to 0.13 res/s. CPU aim can be off by up to 0.037 residues to either side. An O₂ shot can clear a dropped slick, clear a natural slick for 2.8 seconds or pop one lipid trailing a rival. Listen for the pop. Only the driver in the line of fire hears the warning. Beeps start up to 0.82 seconds before impact and rise in pitch and speed. Jump as they speed up. A close-range shot gives less warning. Adjust the alert with **Shots & impacts**.

**Drifting.** Once you're up to speed, hold either Alt key and turn. The threshold scales with race speed. Steer into the turn to tighten it, let go of the steering key to hold a gentle arc, or steer against the slide to go wider. Braking, jumping, hitting a proline, dropping below drift speed or slipping interrupts the drift. You can rebind Drift under **Esc** if your desktop reserves Alt.

Release Alt to claim the highest stage you've reached. Both boosts last 0.64 seconds and cost no charge. CPU racers also drift into bends, countersteer and release for a boost on the way out.

| Stage | Slide distance | Cue | Extra speed on Medium |
| --- | ---: | --- | ---: |
| I | 0.6 residues | Gold sparks | 0.31 res/s |
| II | 2.4 residues | Larger, vibrating pink jets | 0.40 res/s |

![A fully charged drift with pink jets and a stage II release prompt](theme_preview/drift/stage2.jpg)

### Race your own protein

1. In the lobby, click **Upload** above the protein name. Open a local PDB, ENT, CIF or mmCIF file, or enter an ID such as `1AVD` and press **Fetch PDB**. Any driver can look up a structure at RCSB. Both options accept up to 64 MiB.
2. Choose one chain or keep all of them. Drag the protein left, right, up or down to rotate it between the jets. You can also focus the preview and use the arrow keys. **Roll** turns the fold in 15° steps. **Reset** restores the starting angle. Toggle **Inspect kart** to turn the whole kart without changing the fit.
3. Pick **Structure** to color helices, sheets, loops and the translucent shell separately. **Solid** uses one color for the entire protein. **Spectrum** runs from blue at the N terminus to red at the C terminus of each chain. Gaps leave the gradient intact. Rotation and colors have no effect on driving.
4. Give your racer a label and press **Use racer**. Closing the preview discards edits. You can change jets and buffers in the lobby. Select RAD35 to return to the default model. Reopen **Upload** to edit or reuse your last fold in the same tab while you stay in the room.

![1AVD with the Pulse Trio jets in the racer preview](docs/custom-racer.jpg)

The game reads the first model and counts observed Cα positions in chains with at least three residues. A racer can have 3–3,072 residues and up to 64 ribbon segments. For a larger assembly the preview selects the longest chain that fits. Chain boundaries and gaps over 7 Å start new segments. The translucent surface follows the simplified trace. Two short clips fasten the engines directly to the protein.

The colored strip counts residues in helices, sheets and loops. If a chain has no secondary structure annotations, the game estimates them from the Cα positions.

Local files stay on your device. **Fetch PDB** sends the ID to RCSB. In solo play the racer stays in your tab. In multiplayer, **Use racer** shares the label, scaled Cα trace, helix/sheet pattern, orientation and colors with the host, other drivers and spectators. The game leaves out the sequence, atom records and filename.

Each lobby keeps up to 64 uploaded racers until the lobby closes, even if the uploader changes racers or leaves. Open **Proteins** and select a lobby upload to use it with your own equipment. Only the host can choose **Remove from lobby**. Anyone using that racer returns to RAD35 and must ready up again.

**Racer mass.** The purple bar shows your protein and jets together in Race-Daltons (RD). Hover over it to see how much speed you keep on impact. A 200-residue racer weighs 1.00 RD with standard jets or 1.10 RD with Vortex Ring. The extra mass reduces sideways knockback and raises the speed you keep from 52% to 53% on an O₂ hit, ram or slam, and from 34% to 35% on a wall hit. Mass has no effect on tumble duration.

**Size.** With the same standard jets, a 50-residue protein accelerates about 9% faster than a 500-residue one. In an ordinary side bump the lighter one gets about 1.6 times the sideways kick. The larger one keeps about 4.5 percentage points more speed after an oxygen or proline hit. Going beyond 500 residues gives at most another 3.3% mass. Every racer has the same collision width.

**Shape.** With the same base stats and gear, an all-helix racer has about 9.5% more top speed than an all-sheet racer. The all-sheet racer gets 15.75% stronger buffer boosts, 12% faster steering and 60% faster boost regeneration. Each bonus scales with the corresponding share of structured residues. An even split gives half of each bonus, as does a fold with only loops. Uploads start with the same base values regardless of the previous stock choice. The preview and garage show top speed in residues per second (res/s) using your current jets and the average spacing between residues on the selected track.

### Jets and buffers

The [RAD garage](theme_preview/gameplay/rad-speed.jpg) shows top speed in **res/s** alongside kcat. It uses your jets, the race speed setting, host speed tuning and the track's mean residue spacing. Boosts apply during the race.

Use the arrows or tap the jet and flask symbols to cycle equipment. **Jet speed** shows the engine contribution alone. Try the wide green Vortex Ring turbines for a faster start with a heavy protein, or the three narrow Pulse Trio nozzles on each side to gain straight-line speed with a sheet-rich fold.

**Ironclad** has the highest top speed and adds 0.30 RD. It takes longer to accelerate and needs more room to turn. A standard RAD with Ironclad keeps 55% of its speed after a hit and 37% after hitting a wall.

The motor pitch follows your speed. Hover over the jet icon to see its motor and boost sound. Adjust **Engines** and **Rocket boost** separately in the sound menu. [Listen to the first five boosts](theme_preview/rocket-boosts.mp3) in table order or [hear Ironclad's Backfire](public/assets/rockets/backfire.mp3).

| Jet | Speed | Handling | Acceleration | Mass change | Motor | Boost sound |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Ion Comet | 100% | 100% | 100% | — | Big Block | Atlas + Ratchet |
| Solar Flare | 106% | 85% | 100% | — | Big Block | Quasar |
| Plasma Twin | 101% | 117% | 100% | −0.40 RD | Singularity | Twin Coils |
| Vortex Ring | 99% | 108% | 106% | 0.10 RD | Earthmover | Maglev |
| Pulse Trio | 103% | 93% | 100% | — | Singularity | Bit Rocket |
| Ironclad | 110% | 78% | 90% | 0.30 RD | Earthmover | Backfire |

The bar to the right of your speed starts with one boost. Each press spends a whole cell. Tap again to extend the burst. Holding the key only spends the first cell. The garage shows your full refill time. Every buffer takes 40 seconds on an all-helix racer, 30.8 seconds at an even split and 25 seconds on an all-sheet racer. Each extra 10 percentage points of sheet among the helices and sheets adds 6% of the base refill rate. A sugar restores one whole cell. The flask appears in the garage and its color carries over to the afterburner.

These are the boost gains for RAD35 with Ion Comet on Lysozyme Sprint at Medium speed. Check the garage for your current setup.

| Buffer | Boost cells | Extra speed | Duration | Flame |
| --- | ---: | ---: | ---: | --- |
| Phosphate | 4 | +0.43 res/s | 1.00 s | Cyan |
| HEPES | 3 | +0.66 res/s | 0.85 s | Orange |
| MOPS | 5 | +0.25 res/s | 1.10 s | Green |
| TRIS | 4 | +0.32 res/s | 1.35 s | Violet |
| MES | 5 | +0.36 res/s | 0.85 s | Pink |
| Citrate | 3 | +0.39 res/s | 1.45 s | Gold |

Hover over either flask or focus it with Tab for the buffer’s useful pH range and a racing tip. The ranges come from the [Merck Biological Buffers Selection Guide](https://www.merckmillipore.com/deepweb/assets/sigmaaldrich/marketing/global/documents/406/052/biological-buffers-selection-guide-ps3138en-mk.pdf) and the [Buffer Reference Center](https://b2b.sigmaaldrich.com/US/en/technical-documents/protocol/protein-biology/protein-concentration-and-buffer-exchange/buffer-reference-center). The boost effects are fictional.

### Race speed and developer settings

**CPU level** sets top speed relative to a player with the same kart and equipment. Easy runs at 90%, Medium at 95% and Hard at 100%. Race position gives no bonus to top speed or boosts.

The host sets **Race speed** for everyone, including CPUs, across the whole series. Cruising speed is 77% of base on **Relaxed**, 93.5% on **Medium** (the default) and 105% on **Fast**. Relaxed and Medium cruise 10% faster than before. Full-speed Shift boosts still reach the same peak. Releasing a drift adds 95% of its former bonus to the faster cruise. The Fast setting is unchanged. Steering response, jump time, projectile speeds and item timers stay the same.

Only the host running the development game with `npm start` can adjust the track in the lobby’s **Settings** menu. The browser game and regular downloads use the level presets. Release a slider to update the whole room.

- **Track width** scales the road, helix radii and pad widths together from 75% to 125%. **Reset** restores 100%, which matches the old 130% width on every level.
- **Track bend** adjusts how much a loop banks to turn a climb or dip into a corner, from 0% to 150%. The protein backbone stays fixed. **Reset** and changing levels both restore the selected level’s bend.

The development host can also pause with **Esc** and use **Developer tuning**. Higher **Inertia** slows the steering response and lets the kart slide longer. **Speed** multiplies the lobby speed setting. **Handling** changes how fast the kart turns. Each slider runs from 25% to 200% and affects every kart on resume. The values carry over to later heats. **Reset all** or an empty room restores **100% on all three sliders**. The new inertia default matches the former 130% setting. Normal and drift steering are 10% gentler at the same handling setting.

### Track level

The host sets one level for the whole series. It also applies to single races and imported courses. Hard keeps the full loop bend. Medium and Easy soften it in ten percentage point steps. The table compares road widths with Easy. Helix radii are the same across levels. Karts and their collision hulls are 15% smaller than in version 1.2.0.

| Level | Loop bend | Loop and sheet width | Proline clearance | Helix exit |
| --- | ---: | ---: | ---: | --- |
| Boomer | 80% | 100% | 0.05 residues | Easy exits with continuous rails. |
| Easy | 80% | 100% | 0.05 residues | The whole cylinder opens into the road. |
| Medium | 90% | 95% | 0.06 residues | Aim between the amber guides. |
| Hard | 100% | 95% | 0.069 residues | Aim between the amber guides. |

On Medium and Hard, aim for the turquoise lane. The amber guides spread from the road-facing half to the curbs as the cylinder opens. If you enter the red side, steer back while there’s still pavement under the kart. A fall starts only after you go past the actual edge and exhaust the usual recovery margin. You can jump across a gap if you land back on the road.

| Section | Driving tip |
| --- | --- |
| Loop | The ribbon is 0.68 residues wide on Easy. Floating gold arrows show the next turn over a crest. Downward arrows mean a straight drop. |
| Gold β-sheet | The road opens to 1.22 residues on Easy and flares near the arrowhead. Choose a pickup lane or pass a rival. |
| Red α-helix | Choose reachable pads on the outer cylinder or inside wall. Outside and ragged helices have a 10% larger radius than in v1.5.1. The exit sign points toward the outgoing road even when it is hidden. In the last 3.27 residues, follow the turquoise arrows and straighten up between the lines. A double stripe marks where the cylinder starts to open. |

Both kinds of helix limit steering to about 26.6° from the track axis. Even on full lock, you travel at least twice as far forward as you steer around the cylinder. Gold pads preserve your heading and slide. A pad gives an immediate kick and raises your top speed for 0.85 s. Chaining pads refreshes the timer. Pads and ATP share one pickup boost. Line up the exit before you take the last pad. Shift still works on top of a pad.

![Following the turquoise guide lines toward the helix exit](docs/tunnel.jpg)

### Theme-specific sections

The [race lineup](theme_preview/variants/index.html#lineup) shows all 16 surfaces. Glass Tide can combine both elements on the same fold. **My tracks** previews the actual selection for a built-in or imported course.

| Section | Themes |
| --- | --- |
| β-slide | Glass Tide, Vesper Station, Midnight Transit, Orchid Flood, Crista Cathedral, Golgi Narrows, Last Spectrum, Polymerase Drift, Shadow of M87 |
| Ragged helix | Moonlit Valley, Winter Observatory, Glass Tide, Mitochondrion, Crown of Storms, Lava Caldera, Nuclear Tides, Polysome Passage |

**Glass Tide.** Try OBP Iceway in the Standard Lantern Cup. Each ring on the outside of a helix has one frozen segment. The center freezes 40% of the time, each neighboring segment 25% and the opposite segment 10%. An ordinary hit sets you back 0.87 residues. An active boost breaks the ice and returns you to your speed before the boost. Testosterone breaks it without costing speed or boost time. The opening stays clear for everyone for the rest of the race.

On β-sheets, each Phe, Tyr and Trp forms one of seven icebergs. They span two fifths of the road. Even with Testosterone, steer around them. A pair of sugars marks the wider open lane, and the ramps aim down the wider lane. Glass Tide uses roughly one β-slide per 50 residues where there are enough suitable sheets, up from one per 75.

**Vesper Station.** Try **Mog1 Junction** in the Standard Orbit Cup. Badger escorts shuttle between the station and the Ironwatch docks and swoop over the pack in pairs. The Hammerhead carrier crosses the raceway once on average per race. Some races get two passes, others none.

The carrier climbs or picks another path to clear jumps and nearby folds of the track. On a clear gold β-sheet, it flies straight toward you and drops three bombs from the far end of the run toward the pack. The shrinking rings show when each one will land. Follow the left or right warning and stay clear of the flames. The middle bomb lands to one side, leaving the other side open for the entire run. A hit sends you tumbling like a mega shot. β-slides never get bombs. Ovalbumin Oval only has a slide, so its carriers fly past without attacking.

On gold β-sheets, each threonine has a cannon on either side. The barrels glow for one second, then fire smaller, slower mega shots against the flow of traffic. Each cannon fires every seven seconds while racers approach. Dodge after the flash or jump directly over a mega shot to earn a Stage II boost, 30% stronger than a short drift. β-slides are clear of cannons.

On the outside of a helix, seven red lasers sweep clockwise around each brass ring. Collect sugar from a pair at every S, T, Y, N and Q. There are no turbo pads here. Inside tunnels, every other turbo pad remains and a rotating laser spans every third ring. Steer through an opening. A beam can slow you down even in midair.

**Mitochondrion.** In the second heat of Orbit Cup, watch for green ATP raining onto the road. Steer into a landing lane for a burst of speed. Molecules flying high above the road are scenery. In Standard, **ATP Synthase Spin** follows 200 residues of the enzyme’s β subunit. Wild Folds visits the ADP/ATP carrier and Disulfides visits cytochrome c oxidase. Older Silent Belt saves keep their route and switch to Mitochondrion.

**Polysome Passage.** In Ras Relay, aim at the pink lysozymes under the hovering ribosomes. A direct shot earns a sugar. Hitting one with your kart counts as a normal O₂ hit. On ragged helices, moving ribosomes replace spikes and cause the same impact. In tunnels, two ribosomes circle half a turn apart at every alanine. One in three speed pads remains, and two sugars line up at each serine and threonine.

**β-slide.** A sheet with a clear approach and a bend at the exit can become a slide, roughly once per 75 residues. The entry stays solid, giving you time to see the first gap. The camera lifts at the lip of the 40% descent and levels out before the bend. The road widens by 15%. Speed rises by 38%. Both regular and drift steering lose half their authority. The nose lifts about 6.5° above level at full slope, and the skids leave twin traces along the deck.

Boosts carry over the lip. Boosts and drift releases give less thrust on a slide, with the same cost and duration. Press **1** to shoot O₂ or **2** to use a stored mega shot, even in midair.

Jump through the center of the ragged openings for their rewards or take the intact rim. Asparagine and glutamine normally leave wide holes, up to two thirds of the road, with an item box overhead. Threonine leaves a smaller hole with a shield. Serine and cysteine carry O₂ ammo. Charged D, E, K, R, H and aromatic F, Y, W tear off a side of the road. Missing the pavement drops you through it and gives you a longer run-up to try again. Even personal rails leave broken edges open.

**Ragged helix.** The course uses roughly one ragged helix per 50 residues where there are enough suitable outer cylinders. Each keeps its diameter. A raised crest starts just past the top, giving you time before the first crossing. Driving across it costs 20% of your current speed. Two spikes advance one plate every second around each 14-plate turn. Six of the twelve open plates carry O₂. Jump through the O₂ to keep your speed and steer around the spikes, which are too tall to clear. Sugar appears at S, T, N, Q and Y. L and V offer one-hit shields at road level. There are no boost pads or slicks on this stretch.

**Lava Caldera.** On gold β-sheets, a glowing ring marks each phenylalanine, tyrosine and tryptophan. A comet hits the ring, shakes the road and leaves a pool across about a third of the road for five seconds. Steer around it or jump. A hit sets your kart ablaze and returns you 0.87 residues back. Look for two O₂ at each D, E, S and T. Drive through the shield at every lysine (K) for one hit of protection. These pickups also appear on ragged helices.

The volcano has five eruption strengths. A deep rumble starts at level 3. At level 5 the summit shakes, the roar grows louder and lasts longer, and grey ash cuts visibility in half. These strongest blasts average 350 residues apart, with a standard deviation of about 120. The game counts the furthest residue reached by the field across all laps.

**Shadow of M87.** Follow the amber lamps through black fog. Small black holes hang at different heights beside β-sheets. A few sit over the road. The pull starts gently at 1.96 residues and strengthens sharply near the glowing ring. Steer early. A glancing pass can drag you off the edge for a normal fall. A direct hit pulls your ship inside with a falling whine. You reappear 1.82 seconds later in a safe lane at the same distance.

**Polymerase Drift.** Watch DNA slide through the replication fork on PCNA Climb, Carbonic Curves and Copper Coil. The five-second guide shows the same free bases you’ll see on the road. Each row has three identical molecules. Take one and leave two for rivals. Each pickup lasts five seconds and stacks independently. The badge shows the count and the time until the next one expires.

| Base | Look for a row at | Effect per pickup |
| --- | --- | --- |
| Green A · Adenine | Alanine and tyrosine | 16.8% faster boost regeneration |
| Red T · Thymine | Threonine and serine | 8.4% more speed |
| Gold G · Guanine | Glycine and methionine | 56% more drift boost at either stage |
| Blue C · Cytosine | Asparagine and glutamine | 14% more acceleration and 14% less of the remaining speed loss on hits |

**Last Spectrum.** Try Atg7 Afterglow, Fibronectin Run or Thaumatin Halo. Every speed setting runs 7% faster here. The road and helix radii are 10% wider. Both drift stages give 50% more extra speed for the usual duration. Look for 30% more regular item-box rows, rounded to the nearest row.

The purple auroras are safe to drive through. Look for rainbow rings over jagged gaps at serines (S) and threonines (T) on β-sheets. Slide entrances stay clear. Drive around either side or jump through the centre for a medium boost. A clean jump also collects any sugar or slide prize inside the ring. Each racer can use the same portal on every lap.

**Orchid Flood.** Watch for loose soil on gold β-sheets and β-slides at A, V, I, L, M, F, Y and W. Each mound targets a randomly chosen approaching racer. Near a ramp, the mound shifts to the side so the claw leaves the ramp lane clear from 1.63 residues before the wedge to 4.36 residues past takeoff. Follow the road through the jump and steer away from the claw after landing.

Two seconds after the soil appears, a claw of branches rises on a crooked wooden arm for four seconds. The arm reaches 18% of the local road width ahead and to either side, about 0.21 residues on a Medium sheet. Pass too close on the left and it swats you off to the left. Pass too close on the right and you fly right. Following racers can slip through while the arm swings back.

Each race activates every other eligible site, starting at random with the first or second. At most three mounds or claws can occupy any five consecutive residues. The same driver can be picked only twice in a row on each sheet. In a solo race with no CPUs, that means at most two attempts per sheet.

### Ordinary road pickups and hazards

| Object | Effect |
| --- | --- |
| Red O₂ pair | Glutamate gives three lanes (two in Lava Caldera) and aspartate gives two. Each pickup adds one shot up to three. A hit cuts your current speed once. You can accelerate or boost immediately. |
| Gold β-D-glucose | Threonines offer pairs of sugars. Take one for a boost cell. Each sugar returns after three seconds. |
| Green ATP molecule | Appears in pairs between residues. Take one for an immediate 1.65 s burst. Each ATP returns after three seconds. |
| Floating lipid | One lipid floats behind your kart for each drop you carry, including those in boxes. Isoleucine gives a lipid with a purple head and two gold tails. Carry up to three in reserve and use them when the item queue is empty. Tap **2** once per drop with no cooldown. The first rival to drive over a drop clears it, even on autopilot. You can drive over your own drops without clearing them. Unused drops vanish after 10 seconds. |
| Purple lipid slick | Shields neither stop slicks nor lose a charge to them. All slicks take 10% of your speed and make you slide for 1.4 s. Jump through the badge over a permanent valine or leucine slick for a one-hit shield lasting 5 s. If either shield is active, you also gain 10% speed for 2 s. Another badge restarts the boost timer. A stronger shield stays in place. |
| Yellow [sulfur burst](theme_preview/drift/sulfur.jpg) | In a tunnel, a yellow column spans the diameter and turns once every six seconds. Dodge both ends. On an outer helix, cysteine spills [yellow sulfur from one ring segment](theme_preview/gameplay/sulfur.png) across a quarter of the cylinder. Elsewhere, avoid a twisting column up to 35% of the road width. Even in midair, contact costs 10% speed, makes you slip for 1.4 s and blurs the road for 5 s. A shield blocks all three effects and shatters, even with charges left. |
| Gold Cα chevrons | Boost along your chosen line for 0.85 s. |
| Proline | Jump the striped barrier. An unshielded hit costs a standard kart 66% of its speed on every level, up from 44%. The wall spans the whole road, even inside a helix. Follow the gold section over a Cα pad to earn its boost in midair. |
| Glycine | Mint diamond tiles mark a short, shifting bottleneck on a loop or β-sheet. Helices keep their radius. |

The game uses the wwPDB Chemical Component Dictionary models for [β-D-glucopyranose](https://www.rcsb.org/ligand/BGC) and [ATP](https://www.rcsb.org/ligand/ATP). The road and the icons use the same heavy atoms, ideal geometry and bond orders. Hydrogens are implicit. The six flask models come from [PO4](https://www.rcsb.org/ligand/PO4), [EPE](https://www.rcsb.org/ligand/EPE), [MPO](https://www.rcsb.org/ligand/MPO), [TRS](https://www.rcsb.org/ligand/TRS), [MES](https://www.rcsb.org/ligand/MES) and [CIT](https://www.rcsb.org/ligand/CIT). Colors, effects and handling values are game choices.

## Item boxes

Regular rows open after ten seconds. Look for up to six floating brass cases side by side about every ten seconds at Medium cruising speed. Narrow sections have fewer cases so they stay spaced apart. Jump for the rows above proline walls. Gaps without a suitable proline get a row on another residue, clear of glycine. You can collect one case per row. A large β-slide opening has a single airborne case, even early in a short import. Each case returns after two seconds.

The item reel spins for 0.93 seconds halfway down the right side, then locks in the winning symbol and name. In **Settings** or the **Esc** menu, choose **Item reel size** to switch between 150% (default) and 200%. The bottom strip shows oxygen and lipids on the left, speed in the middle and boost on the right. Your active item appears as a symbol directly above speed. The smaller symbol beside it shows what comes next. Dots show how many drops a triple lipid has left. The timers opposite the item reel show seconds remaining and a shrinking bar for each timed effect. Shield time and charges stay on the dashboard.

**Sugar, full tanks, shields, heme, IPTG and super boost apply immediately** and leave both inventory slots alone. Press **2** to use the oldest carried item. A third carried item replaces the oldest.

| Item | How to use it |
| --- | --- |
| Heme | Refills the tank to three O₂. |
| Mega shot | Press **2** to fire without spending O₂. The fireball homes in at 2.7 res/s. Jump as the alarm speeds up. A shooter within 0.33 residues of impact also gets hit. |
| Telepathic shot | Flies over the field and hovers above first place for 1.5 s. Start a fresh boost in the first 0.1 s of the dive to dodge it. The dive bypasses shields. Testosterone armor blocks it. |
| Shield | Blocks up to three hits for 10 s. Both shields stop regular shots, mega shots, insulin darts, slams and ram damage. A ram still pushes you sideways. A sulfur burst consumes the whole shield. Lipids still make you slip. |
| IPTG | Use Boost freely for 20 s. Hold the button for continuous thrust. |
| Sugar | Immediately restores one cell up to your normal capacity. A full tank takes sugar out of the draw. |
| Full tank | Immediately adds a whole tank to your current charge. Blue cells show the surplus. |
| Insulin | A hit transfers the target’s entire fuel supply to you, including surplus, and adds one bonus bar even if the target was empty. Your tank can overfill. |
| Triple lipid | Drop three slicks, one tap per slick. Remaining drops stay together in one slot. |
| Lipid | Drop one slick behind you. |
| Testosterone | Press **2** for 10 s of copper armor, 20% more speed and 50% more acceleration. Ram a rival to shove them aside and deal one hit per contact. Armor stops shots, slams, rams and sulfur without using shield charges. Smash through walls and slicks at full speed. |
| Glycine – backbone only | Press **2** to raise cyan guardrails for 20 s. They catch only your kart. Boomer already has continuous rails, so this item stays out of the draw. |
| Super boost | Autopilot immediately takes over for 8 s, accelerates and guides you through bends and over hurdles. |
| C14 | Press **2** to mutate a residue ahead of the nearest racer in front. The yellow proline wall spans the road for 30 s. Jump over it or smash it with a slam or Testosterone. You keep C14 if there’s no one ahead or too little room to jump. |
| Centrifuge | Press **2** to raise every rival’s gravity by 60% for 8 s. Only affected drivers see the violet spirals and 1.6 g timer. Jumps launched during the effect get a 20% height bonus to offset some of the extra gravity. They peak at about 0.08 residues, so jump closer to the wall. |

Breaking a slam or C14 wall clears the road for everyone. A slam or armor also clears a rival’s dropped lipid. Permanent prolines and slicks stay in place for the next kart. Using a second Testosterone restarts its timer. Centrifuge and falls still affect armored drivers.

[Watch a Vortex Ring racer draft, ram a rival and smash through a C14 wall](theme_preview/gameplay/vortex-ring.mp4). Listen for the Maglev boost just before impact.

A [mega shot sends a kart tumbling](theme_preview/gameplay/mega-tumble.mp4) for 1.82 seconds. A telepathic shot lasts 2.6 seconds. Hold the throttle to drive away the instant you land. Each O₂ press fires immediately when ready. Allow 0.36 s between O₂ shots. Watch the [gameplay preview with sound effects](theme_preview/width/gameplay.mp4) or see the [desktop](theme_preview/width/desktop.jpg), [phone](theme_preview/width/phone.jpg) and [landscape phone](theme_preview/width/landscape.jpg) layouts.

Item boxes use your position when you open them. The leader usually gets shields or lipids. At the midpoint, the base odds are 30% speed (12% sugar, 10% full tank, 8% IPTG), 32% defense (14% shield, 6% Testosterone, 6% lipid, 6% triple lipid) and 38% combat (6% heme, 5% mega shot, 11% insulin, 7% C14, 9% centrifuge). Testosterone has a base chance of 2% in first place, 6% mid-pack and 8% at the back. Mega shots have base odds of 3%, 5% and 1% at those positions. A full boost tank removes sugar from the draw and a full O₂ tank removes heme. Remaining weights scale to 100%. Drivers at the back get more sugar, full tanks, IPTG and super boosts. Odds change gradually between positions. Finishers still count ahead of you. Centrifuge has a base weight of 1 in 100 at the back. Super boosts, telepathic shots and the normal Glycine bonus require a spot in the last third and a gap of at least 7.08 residues to the leader. Each fall also adds three to the Glycine weight at any rank, except on Boomer where the road already has rails. C14 and telepathic shots both need an opponent still racing ahead.

## The proteins

The [Standard library](docs/circuits.md#standard) pairs each theme with one distinct PDB chain. Its 16 routes have 156–293 observed residues. Each has 30–70% helix among the structured residues and at most 40% loop overall. [Wild Folds](docs/circuits.md#wild-folds) adds 16 chains of 153–368 residues. Try a 281-residue helix on Tropomyosin Spire, a β-barrel on OmpA Ramparts or 62% loops on Pectate Spiral. [Disulfides](docs/circuits.md#disulfides) adds 16 closed circuits, including four routes with multiple bridges. The two classics below use chain A.

The game smooths the Cα trace, shortens each helical axis and uses a moving local coordinate frame to keep the ribbon continuous. Each ordinary helical Cα gets one pad, with angular spacing taken from the trace. At default width, outside cylinders have a radius of 0.39 residues. Where the route has clearance, half the helices become tunnels with a radius of 0.42 residues. The grid and finish straight add no residues to a sprint. A circuit reuses the same stretch of road for the grid and the finish.

| Course | Source | Residues | Helices | Pads |
| --- | --- | ---: | ---: | ---: |
| Lysozyme Sprint | [1LYZ, hen egg-white lysozyme](https://www.rcsb.org/structure/1LYZ) | 129 | 4 | 19 |
| T4 Overdrive | [168L, T4 lysozyme](https://www.rcsb.org/structure/168L) | 164 | 10 | 72 |

RAD35, built-in proteins and uploads share a base speed of about 1.44 res/s and acceleration of 0.68 res/s² at the mean residue spacing on Lysozyme Sprint. Secondary structure and size determine each protein’s stats before equipment and race settings apply. RAD35’s experimental kcat (0.0366 s⁻¹) and KM (347 µM) are for reference only.

The RAD35 model comes from the RiffDiff design files mapped by `rad_names_mapping.csv`. See [Computational enzyme design by catalytic motif scaffolding](https://www.nature.com/articles/s41586-025-09747-9). The translucent envelopes approximate the smoothed heavy-atom shapes. The internal ribbons follow the corresponding Cα paths and DSSP assignments.

## Build a course from a protein

1. As host, select **PDB** beside **Course**. Enter a PDB ID such as `1LYZ` or `168L` and press Enter. Your browser requests the mmCIF from the [RCSB file service](https://www.rcsb.org/docs/programmatic-access/file-download-services). This step needs internet access. You can also open a local PDB, ENT, CIF or mmCIF file. Both paths accept up to 64 MiB.
2. Select a protein chain from the first model. A sprint starts with the whole available chain, including insertion codes. To trim it, set **First Cα** and **Last Cα**, counting from 1 along the trace. Keep at least three positions. Use **Race route** for a [disulfide circuit](#disulfide-circuits).
3. Check the rotating preview, distance and speed pad count. Enter a course name and select a theme. Choose **Save track** to keep it for later, **Download** to take it elsewhere or **Use course** to race it now.

A manually imported circuit can use any same-chain disulfide whose endpoints are at least 25 residues apart. There is no upper residue limit for the lap. The preview warns you above 200 residues. The original 64 MiB structure limit and a 2 MiB limit on the selected track data still apply. The game recognizes PDB SSBOND and mmCIF disulfide records. It can also detect a pair of cysteine sulfur atoms 1.8–2.3 Å apart. Cα coordinates alone cannot establish a bond.

The browser reads coordinates, sequence and secondary structure locally. For alternate positions it prefers the highest occupancy. Each observed Cα gets one sequence position. For a modified residue the game uses the parent amino acid recorded in the file. An unknown stays in place as `-`. Missing stretches without coordinates are bridged between the available Cα atoms. On an unannotated chain, a shape heuristic estimates sections for gameplay.

Sprints and circuits share a 2 MiB limit on track data. If a chain exceeds it, the importer asks you to choose a shorter range. Very large gaps, duplicate points or a path that folds exactly back on itself may also require a smaller selection.

## Save a track or change its theme

Open **My tracks** in the lobby. The first entry is the course that was in the lobby when you opened the menu. Choose a saved track from the same list. Its model turns against a preview of the selected sky.

![Saved Lysozyme Sprint with the Winter Observatory sky](docs/my-tracks.jpg)

- **Save track** keeps a copy in this browser on this game address. Guests can save the current course too. A new name or theme lets you **Save copy** without replacing the original. **Delete** removes only the chosen local copy after confirmation.
- **Download** writes a portable `.pc-track.json` file. On a different computer, browser, host address or port, select **My tracks → Open file**. Preview it, then choose **Save track** to add it to that browser. Browser saves use IndexedDB. Clearing site data or closing a private session can remove them. Download any course you want to keep long term.
- **Theme** pairs any protein with any of 16 environments. Each changes the sky, scenery, paving, lamps, start and finish arches, and race music. The theme determines which [special sections](#theme-specific-sections) can appear. The chain and bridge route stay the same. Lysozyme Sprint starts in Moonlit Valley. T4 Overdrive and new structure imports start at Winter Observatory.
- **Use course** applies the selection to the room. Only the host can do this. A new custom course replaces the previous custom slot and clears readiness. The room forgets this slot when the last seat leaves. Saved copies survive.

Save files contain the course name, structure and chain label, selected Cα coordinates, helix and sheet ranges, markers for all 20 standard amino acids, and the theme ID. These markers determine pickups and hazards for everyone in the race. Circuit files also keep the chosen route, start bridge and direction. Lap count belongs to the room. Older saves still load. Reimport the original structure to restore any missing markers, including A and M for Orchid Flood branches or R, K and H for broken slide edges.

The original file stays in the browser. The selected coordinates reveal the fold. Only share a file or use a course with people who may see that structure. The server keeps queued recipes in memory. Racers and spectators receive the custom course and can keep copies. Your private library stays on your device.

## Preview the themes

Run `npm start -- --local --variants` and follow **Shadow of M87**. Choose a distant ring with **A–C** and a singularity with **1–3**. Select **Capture**, **Edge fall** or **Escape** and press **Play**. Try **85%** or **115%** to hear how the music changes. The address keeps your design and scene.

Open the [Mitochondrion gallery](theme_preview/mitochondrion/index.html) locally to watch the [first ATP shower](theme_preview/mitochondrion/race.mp4), see the [synthases turn](theme_preview/mitochondrion/synthase.mp4) and compare all 16 current themes on the same road.

Open [Track trials](theme_preview/variants/index.html) for the [16-theme lineup](theme_preview/variants/index.html#lineup), 12 silent runs and the [20%, 30% and 40% grade comparison](theme_preview/variants/grades.jpg). Run `npm start -- --local --variants` and follow **Track previews** to drive any section or take over a guided run.

Follow **Polysome Passage** to compare three ribosome designs. Press **A**, **B** or **C** to inspect one. Drag to turn it in **Translation**. Switch designs on the Ras Relay sheet, crest or tunnel with the camera held in place. Press **1** to shoot a lysozyme, **Space** to pause or **Run section** to see a pass at racing speed.

The same command prints a **Lava Caldera** link. Open it to replay all five eruptions at Glyoxalase Gorge. **Compare ash** holds the camera still while you switch between clear air and peak ash. In **Lava strike**, drive through the pool to hear the fire or watch a clean jump at tyrosine 15.

The **Vesper Station** link lets you rotate three escorts, three carriers and three floating docks. Select a carrier, choose **Bombing run** and use the arrow keys or touch buttons to dodge on Mog1 Junction.

The **Last Spectrum** link opens Atg7 Afterglow. Choose a purple aurora with **A–C** and a portal with **1–3**. Switch between Ser 85, Thr 45 and the β-slide at Ser 129. **Jump pass** plays a clean jump. **Try it** handles the approach while you time the jump with Space or the touch button. The URL keeps your combination.

Open [theme_preview/index.html](theme_preview/index.html) locally to compare the original 14 environments and hear their music. Use ← and → to switch themes and ↑ and ↓ to change views. Choose **Last Spectrum** for rainbow loops and β-sheets, **Lava Caldera** for the lava falls or **Polymerase Drift** for a close look at the DNA and [human polymerase δ complex](https://www.rcsb.org/structure/6TNY).

Select **Race reel** to [watch one sprint across all 14 themes](theme_preview/race-reel.mp4). The edited preview changes scenery on the beat. In a race your theme stays with you to the finish. **Garage** opens the [desktop](theme_preview/garage.jpg) and [phone](theme_preview/garage-phone.jpg) equipment previews. **Grand Prix** opens the Helix Cup film, all four cup menus, seven CPU kart previews and the scoreboards.

[Boost & HUD](theme_preview/overdrive/selected/index.html) plays the same overtake with either reel size and any of the original five jets. In [Race effects](theme_preview/overdrive/effects/index.html), **In game · 7** plays the seven selected sounds. Compare the three takes for each cue with the original. Star favorites and use **My picks** to replay or copy them. Both pages work offline.

The [theme guide and fourteen art briefs](docs/themes/README.md) include [Polysome Passage](docs/themes/13-polysome-passage.md), where ribosomes translate a shared messenger RNA, and [Shadow of M87](docs/themes/14-shadow-of-m87.md), inspired by the Event Horizon Telescope image. Both appear in the Prism Cup. The [review notes](docs/themes/review.md) document the original gallery.

Use a local Chrome installation to render the two classics, a [bridge approach](theme_preview/disulfides.jpg) or a full music cue. With `--bridge`, the preview uses that theme’s Disulfides circuit. Add `--circuit-at` to choose a residue position along the lap. Use 0 for the start or 1 for the first residue. Fractional positions work too.

```sh
node tools/preview-theme.js --theme moonlit-valley --output .test-output/pc-valley.jpg --overwrite
node tools/preview-theme.js --theme caldera-of-bells --bridge --output .test-output/pc-bridge.jpg --overwrite
node tools/preview-theme.js --theme last-spectrum --circuit-at 153.48 --output .test-output/pc-atg7.jpg --overwrite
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
- `npm run test:tutorial` drives the twelve drills and the two-lap race in Chrome. It checks custom keys, touch prompts, pausing, the finish summary, replay and the return to the title screen.
- `npm run test:hud` checks the dashboard, inventory, rear-view mirror and both reel positions and sizes in Chrome. It renders all seven race effects, checks all three motor loops at speed and tests all six jets through ignition, sustained boost and release.
- `npm run test:racers` tests private previews, local files, PDB lookup with a fixture, rotation, colors, chain selection, equipment, flask tips and two-player racing through the podium on desktop and touch screens.
- `node test/racer-balance.js` races eight sizes on all 50 courses. Each size takes every grid slot once per course, with the same mix of AI drivers, jets, buffers and secondary structures.
- `npm run test:browser` runs two independent Chrome clients and a spectator with a temporary local server. It exercises the garage ratings, simultaneous boost and drift controls, the start helper, shared item rows, stored mega shots, C14 walls, Centrifuge warnings, shield hits, targeted warnings, helix exit cues, touch input, the QR invite, pickups, jumping, the mirror, course import, local saves, file transfer, deletion, reconnection, results, rematches and host transfer. Set `CHROME_PATH` to select a custom Chrome executable.
- `npm run test:browser -- --lan --full` uses both loopback and a private IP and drives a full race. Both browsers run on the host. The optional `--gpu` flag selects headless Vulkan on compatible Linux systems.
- `npm run test:series` exercises two complete short races with lobby chat, ready status, equipment, key bindings, sound settings, paused developer tuning, themes, reordering and reconnection. Add `-- --online --lan --gpu` to use real RCSB coordinates over a private LAN with Vulkan. The default uses a local structure fixture.
- `npm run test:prix` opens two Chrome clients, previews the cups and CPU models, then checks four fast-forwarded heats, points, the podium, music, reduced motion, reconnection and replay.
- `npm run test:random` tests the theme gallery, a failed lookup, offline and RCSB draws, single-race edits, guest previews and all four heat transitions with local fixtures. Add `-- --online --lan --gpu` for live RCSB data and two browsers on the host’s LAN interface with Vulkan.
- `npm run test:disulfides` checks a multi-bridge upload, the long-circuit warning, lap selection, a mid-race reconnect, finish timing, online draws with fixtures and an offline redraw across desktop and phone browsers.
- `npm run test:themes` checks the saved music preference, races through every environment on a disposable server, switches mixes in each heat and checks rendering, boost and scoring with fast-forwarded finishes.
- `npm run test:variants` checks the offline and local galleries, the level kart, sliding traces, jump pickups and recovery. It drives both surfaces with keyboard and touch controls.
- `node test/performance.js` measures five 5-second windows of a 12-kart race in headless Chrome at 1080p. Use `--stress` for a crowded drive with a simulated CPU slowdown, `--full` for a complete race with items or `--effects` to compare Centrifuge and sulfur. The [driving performance audit](docs/performance.md) includes results and commands for changing the field size, course and graphics settings.
- The Node server simulates at 60 Hz and sends snapshots at 20 Hz. Clients predict motion between updates. The renderer builds nearby road sections, instances collectibles and effects, uses smaller meshes for opponents and adjusts render resolution for slow frames. A small secondary camera refreshes the mirror at up to about 30 Hz.
- `structure-worker.js` and `structure.js` read local structures. `course.js` and `protein.js` check course and racer data on both sides of the connection. `fold-mesh.js` builds racer surfaces in the browser. `track.js` handles every route, including the built-ins. `race.js` supplies shared driving physics and the server's item and collision rules.
- **Night Watch** plays in the lobby. Overdrive plays **Solar Wind** in Moonlit Valley and **Undertow** in Golgi Narrows. [Race scores](public/scores/index.js) use Web Audio and the race clock. See [music.js](public/music.js) for playback and [sound.js](public/sound.js) for the mixer, rocket and gameplay sounds.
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

To rebuild just the nine small molecules, download the CCD files named `BGC.cif`, `ADP.cif`, `ATP.cif`, `PO4.cif`, `EPE.cif`, `MPO.cif`, `TRS.cif`, `MES.cif` and `CIT.cif` from RCSB into one directory. Set `CCD_DIR` to that directory. Run `python tools/bake_chemistry.py "$CCD_DIR" public/assets/chemistry.js --overwrite` with NumPy and Biopython installed.

## Credits

- **[mabr3112](https://github.com/mabr3112)** created Protein Cart, designed the racing mechanics and directed the artwork, music and playtesting.
- **Astra (OpenAI Codex)** wrote the game code, created artwork for the tracks and built the visual effects.

## License

Protein Cart is available under the [MIT License](LICENSE). Third-party libraries, fonts and data retain their own terms. The desktop and browser builds include the project license and third-party notices in `notices.txt`. See [protein sources](docs/circuits.md) and [art credits](docs/art.md) for asset provenance.
