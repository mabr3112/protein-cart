# Protein Cart · Race environments

The fourteen briefs join **Moonlit Valley** and **Winter Observatory** for 16 race environments. Each has one [Standard and one Wild folds circuit](../circuits.md) and [two race arrangements](soundtrack.md). The [Mitochondrion gallery](../../theme_preview/mitochondrion/index.html) compares all 16 current environments. The original [comparison gallery](../../theme_preview/index.html) and [review notes](review.md) cover the first 14 environments.

Each theme works with any protein. Pick **My tracks → Theme → Use course** to try one. For a new environment, work through one brief at a time. Compare it with the original valley, the observatory and a fresh structure import before moving on.

| Brief | Setting | The shape that identifies it at speed |
| --- | --- | --- |
| [01 · Glass Tide](01-glass-tide.md) | Icy moon | Two frozen plumes beneath a planet that fills the sky |
| [02 · Vesper Station](02-vesper-station.md) | Space station | An incomplete wheel with one neighborhood still awake |
| [03 · Mitochondrion](03-mitochondrion.md) | Mitochondrial matrix | Two rotating ATP synthases above the folds of the inner membrane |
| [04 · Crown of Storms](04-crown-of-storms.md) | Gas giant | Three hooked clouds turning around a copper eye |
| [05 · Midnight Transit](05-midnight-transit.md) | Total eclipse | A dark disk above the long shadows of broken sundials |
| [06 · Lava Caldera](06-caldera-of-bells.md) | Volcano | A broken cone feeding a lava lake over steps of basalt |
| [07 · Orchid Flood](07-orchid-flood.md) | Jungle | A flower big enough to shelter a drowned tower |
| [08 · Crista Cathedral](08-crista-cathedral.md) | Mitochondrial matrix | Tall copper pleats folding back over the driver |
| [09 · Nuclear Tides](09-nuclear-tides.md) | Nucleus | A lumpy nucleolus behind loose loops of chromatin |
| [10 · Golgi Narrows](10-golgi-narrows.md) | Cytosol beside the Golgi apparatus | Flattened sacs with a vesicle hanging by a narrow neck |
| [11 · Last Spectrum](11-last-spectrum.md) | A frightening rainbow | Seven bands bitten through by crooked crystal teeth |
| [12 · Polymerase Drift](12-polymerase-drift.md) | DNA replication | A replication fork with moving DNA and two working polymerases |
| [13 · Polysome Passage](13-polysome-passage.md) | Translation | Several ribosomes reading a golden thread, new proteins trailing behind |
| [14 · Shadow of M87](14-shadow-of-m87.md) | Black hole | A thick, asymmetric orange ring across from a fractured radio dish |

## Learn the look before painting

![Moonlit Valley from the driver's seat](../grid.jpg)

Start with the [grid](../grid.jpg), [inside helix](../tunnel.jpg), [title](../title.jpg), [lobby](../lobby.jpg) and [original art prompts](../art.md). Compare the bare [valley](../../public/assets/dusk.webp) and [observatory](../../public/assets/aurora.webp) paintings with the game. The dark air, distance between layers and few bright edges carry the mood. The protein under its translucent shell gets the fine detail.

**Think of a midnight adventure on an early-2000s console.** From the grid the driver should want to reach a distant, peculiar place. On the first bend a much closer object should give away its scale. A lamp on a sounding pole makes an ice shelf feel enormous. A line of tiny attached knobs does the same for a mitochondrial fold. Give the player one of these discoveries per setting.

- Use strong silhouettes with slight asymmetry. Cut a notch in a rim, lean one spire or bend the lip of a leaf. Give a face a deep underside, a broad middle tone and a narrow light-catching plane. A few edges can look worn. Keep the rest quiet.
- Paint depth with cool haze and large opaque brush shapes. Reserve the sharpest contrast for the driver, road and pickups. Reuse touches of old brass and warm lamp glass where something was built. Inside the cell, use folded membranes, soft rims and suspended material to tell the same story of scale.
- Keep the horizon calm. Put the main landmark to one side of the central third. Leave space above the road for the next turn, arch, rival names and countdown. Check the top-center mirror, upper-right map and left boost bar against both extremes of the background drift.
- Let the kart supply the speed. Choose one slow secondary movement. Keep nearby forms still and vary the gaps between them. Never use full-screen flashes, color cycling, abrupt zooms or rapidly repeating high-contrast shapes. For **Last Spectrum**, create fear through scale, missing color and a moment of alignment.
- Keep each world original. Avoid copied franchise landmarks or characters, floating interface-like badges, glossy toy plastics, photographic texture noise and broad neon bloom. Leave the title, typography, kart materials, jets, gameplay sounds and HUD alone.

### What must stand out

| Drivers look for | Keep this visual cue exclusive |
| --- | --- |
| Narrow loops, wide β-sheets, outside and inside α-helices | Themed paving with cyan loop edges, gold arrowheads, red cylinders and darker garnet interiors. Last Spectrum carries all seven colors across loops and sheets, with gold edges on the brighter sheets. |
| Road edges and direction | Cyan edge strips, amber turn signs, brass hoops and the checkered arch |
| Cα speed pads | Paired pale chevrons on bright gold, spiraling around a cylinder |
| Ammunition and shots | Two bright red spheres at driving height |
| Sugar and ATP | A gold ring and a branching green molecule |
| Lipids | A low purple slick |
| A kart firing its rockets | White-hot cores, colored exhaust, a long tail and speed lines |

When two cues compete, dim or move the scenery. Keep the current pickup shapes, sizes, colors, collisions and timing. A lava fall, cloud, icy ledge or membrane has no physical effect. A driver can jump into the view and roll around either side of a helix.

## Build one setting

### 1. Paint the distance

Use the block quote in the chosen brief as the generation prompt. Produce an original opaque, full-bleed **2.4:1** painting. Make all edges usable. Leave every road, kart, close object, label and effect to the renderer. The two original skies are 1942 × 809 sRGB WebP images, about 62 and 91 KiB. Aim for similar detail and transfer size. Put the final file at `public/assets/<id>.webp`. Keep source drafts and comparison renders outside `public/`. Record the actual prompt and any useful corrections in [art.md](../art.md).

The painting is a flat moving crop in [Sky.update](../../public/scenery.js). At 16:9 the camera shows about 74% of its width. In portrait it can show just one fifth. Above 2.4:1 it crops vertically. The shader slightly darkens the reds, greens and blues by different amounts. Judge color in the rendered game. Put the distinctive feature near the brief's horizontal `focus` and extend a secondary shape across the frame so the setting survives a narrow crop. The sky can slide 0.18 either side of the anchor within the unused margin. Add a `portraitFocus` for a narrow screen. The camera interpolates between anchors and reduces travel as the visible fraction shrinks. Leave `focus` between 0.18 and 0.82.

### 2. Connect the theme

Add **one** entry to [public/themes.js](../../public/themes.js). Use the exact ID under the brief title. Keep this ID stable because save files and LAN clients use it. Use the brief's seven starting values and tune them after rendering. Here is the Glass Tide entry.

```js
{
  id: 'glass-tide', name: 'Glass Tide', sky: './assets/glass-tide.webp',
  focus: 0.70, portraitFocus: 0.67, seed: 101, fog: 0x355b7c, farFog: 0x285173,
  spill: [3.2, 0.72, 0.22], wick: '#ffe5b6', halo: '#ffb578', enamel: '#97e7ed',
}
```

- Keep each seed unique. Moonlit Valley uses 0 and Winter Observatory uses 1. The numbered briefs use 101 through 114. Each setting has its own shapes.
- The race fog is `fog`. Distant models use `farFog`. In [road.js](../../public/road.js), `spill` is the linear RGB light added to paving vertices, `wick` colors the little lantern glass, `halo` colors the glow sprites and `enamel` accents the broken brass hoops. Values above 1 in the spill are intentional.
- Keep the registry plain data. The server and structure worker import it too. [course.js](../../public/course.js) accepts known IDs, [track.js](../../public/track.js) resolves the descriptor as `track.theme`, and the [editor](../../public/import-course.js) fills both selectors from the registry. A saved course carries the ID. Art paths, code and light settings stay local to the game.
- Test the new theme on both built-ins and a fresh PDB. Keep geometry and item placement independent of the selected theme. Leave the generated `assets/molecules.js` and existing save IDs alone. Changing a sky must never require re-baking a protein.

### 3. Give the painting depth

Read [scenery.js](../../public/scenery.js), [art.js](../../public/art.js) and [World.render](../../public/world.js) together. The game draws the horizon, clears depth, draws the course, then draws the [mirror](../../public/mirror.js). Use those passes. The distant painting, far silhouettes and passing models each move differently.

**Far silhouettes.** The current `Landscape` is a Three.js group with an `update(t, aspect)` method, where `t` is seconds and `aspect` is width divided by height. The horizon camera looks down negative Z with a vertical field of view of 53°. Start with models 24–72 units away, clustered at unequal depths. At a depth of 50 the visible area at 16:9 is about 89 units wide and 50 high. Leave the middle open. The game already moves this group up to 15 units sideways and banks it slightly. Animate a child if needed so the parent still follows bends. Keep the sky upright through a roll.

**Passing objects.** Use the placement loop in `outcrops(track)`. Build three reusable silhouettes from the brief. Place them in the moving frame of the actual course. Keep them outside the road and below eye level on the inside of a bend. Skip cylinders and crowded stretches. A tight imported fold can have very little room. The painting and distant layer should still carry the scene on their own.

- Use the existing seeded `rng` for repeatable placement. Derive positions from `track.section(d)` and `track.frame(d, x, height)`. Check the final distance after applying offsets and the actual size of each model, including its tallest tip and deepest overhang.
- `track.hasSpace` tests against the centerline of *all* neighboring strands. Budget for the entire rotated and scaled object plus road width, jump and camera clearance. Omit an object if it fails. Never move the race path to fit scenery.
- Put a browser-only module in [environments](../../public/environments/). Register it in `environments` in [scenery.js](../../public/scenery.js). Export `far(group, roll, theme)` to populate the horizon and optionally return an animation function, and `near(batch, variant, roll, theme)` to build each of three roadside forms. The shared placement loop tests the final bounding sphere with 22 units of clearance. The original islands keep their own placement function. Use the shared [shape helpers](../../public/environments/forms.js) for common forms.

**Keep it fast.** Use `Batch.tri`, `quad`, `rod`, `ball` and `box` to combine opaque faces into a few meshes. Prefer painted highlights, flat planes and a shared unlit batch for pin lights. Reuse the current warm key, blue rim and hemisphere light. Reserve a separate draw call for a moving part the driver can actually see. Start near the four distant batches used by the originals. Cut the smallest moving detail first. Avoid per-prop lights, full-screen effects, stacked transparency and new work on every simulation tick.

Load only the selected panorama when previewing or racing. `Sky` shares a texture across active worlds. `World.dispose()` runs when the host replaces a custom course. Release extra textures and geometry there or with the materials that own them. Check for gradual memory growth while switching themes. The rear camera sees both scenery layers, so a busy scene can cost twice per frame.

### 4. Design the track and score

Provide a 512 × 512 opaque, seamless `public/assets/<id>-road.webp`. Export a `road` object alongside the models. Use [Glass Tide](../../public/environments/glass-tide.js) as a small example. Set `mean` to the average tile color, `loop` to the desired lit color and choose two curb colors, a base, joint and trim. [Road](../../public/road.js) applies the color correction before mixing in lamps and section cues. Build a matching lamp and pair of arch supports with the supplied local-coordinate functions. Leave the space under the checkered span clear. The same road geometry must accept every style.

Write an original cue in [scores](../../public/scores/) and register it in [scores/index.js](../../public/scores/index.js). Give it a distinct meter or groove, timbre, bass line and melodic development. Count `steps` per bar, `beats` in quarter notes per bar and `bpm` in quarter notes per minute. [Music](../../public/music.js) schedules each score on the race clock so a late spectator hears the current phrase. Keep menu music and player settings independent. Render the whole loop with [preview-music.js](../../tools/preview-music.js), check the transition to bar one and leave headroom for karts and effects.

Put a second complete score on the cue's `overdrive` property. Keep the meter and a recognizable phrase or instrument. Write a new opening and bass part, change the drum pattern and give the last phrase somewhere to go when the loop returns. Use the tempo increase sparingly. Compare both versions at the same listening level. The [soundtrack notes](soundtrack.md) cover all 16 pairs.

## Review the result

Run these commands from the repository root. Install the locked dependencies with `npm ci` if needed. Set `CHROME_PATH` to select a custom Chrome executable. These tools create disposable rooms. They leave the live LAN lobby alone.

```sh
node tools/preview-theme.js --theme moonlit-valley --output .test-output/pc-valley.jpg --overwrite
node tools/preview-theme.js --theme winter-observatory --output .test-output/pc-winter.jpg --overwrite
```

For a new theme, replace `glass-tide` with its ID.

```sh
node tools/preview-theme.js --theme glass-tide --output .test-output/pc-glass-tide.jpg --overwrite
node tools/preview-theme.js --theme glass-tide --circuit-at 140.63 --output .test-output/pc-obp.jpg --overwrite
node tools/preview-music.js --theme glass-tide --output .test-output/pc-glass-tide.wav --overwrite
node tools/preview-music.js --theme glass-tide --mix overdrive --output .test-output/pc-pressure-crack.wav --overwrite
npm test
npm run test:browser
npm run test:series
npm run test:prix
npm run test:themes
```

Use `--circuit-at` with a residue number (0 for the start) to photograph the theme's own standard circuit at 1600 × 900. Without that option, the preview shows the same eight views on the classics. Each uses the game cameras, materials, karts, pickups, mirror and HUD. The two wide columns read left to right. The right edge shows portrait views with touch controls.

| Row | Left | Middle |
| --- | --- | --- |
| Top | Lysozyme grid, arch and countdown | A β-sheet with O₂ and sugar side by side at residue 42 |
| Middle | Outside helix under boost at residue 7 | Inside helix opening back onto the landscape at residue 35 |
| Bottom | T4 Overdrive approaching ATP at residue 12 | T4 approaching a lipid and a steep rise at residue 14 |

Use the printed draw calls and triangles to compare like-for-like frames. Then test motion. In a separate local game, use **My tracks → Theme → Use course**. Complete a roll on the first outside cylinder (residues 4–15) and drive along the ceiling of the first tunnel (residues 24–35) on Lysozyme Sprint. Jump near an edge, boost toward pickups, follow a rival and watch someone overtake in the mirror. Check a narrow phone, a 16:9 laptop and a very wide window. Look for clipped skylines, props resembling items, intermittently blocked sightlines and repeated flashes.

On a Linux host with a suitable Vulkan driver, compare 12 karts at 1080p on the same machine. Use `--karts 8` to match older reviews. The preview tool uses software rendering for stills. Use the [driving benchmark](../performance.md) for speed.

```sh
node test/performance.js --readback --theme moonlit-valley
node test/performance.js --readback --theme glass-tide
```

Compare canvas resolution, frame rate and p95 frame interval across all five samples. A lower render resolution can hide a slowdown. The target on the original RTX 4070 laptop is a steady 60 fps at native 1920 × 1080. Report the actual device and measurements.

Finally, save a named course with the new theme, download it, leave the room and reopen the file in another browser. Confirm that only **Use course** changes the shared route. Have a guest join and spectate, then switch to an old theme and back. The distance, section labels, pad count and item rows should agree throughout. Check for console errors, missing textures and leaks.

Record the final prompt, ID, preview path, performance comparison and any tradeoffs. The server caches `public/` at startup. Restart a disposable server after edits. Keep an occupied LAN game running until the players have left.
