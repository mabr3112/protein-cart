# Track trials

Open [the gallery](index.html) from disk for 64 stills and 12 silent runs. Select a camera, then switch themes with the arrow keys or grades with 1, 2 and 3. Click a still to see it at full resolution. The [theme sheet](themes.jpg) pairs the two trials in three worlds. The [grade sheet](grades.jpg) shows every slope in profile.

The [race lineup](index.html#lineup) shows one section from an actual race in each of the 16 themes. The [lineup sheet](lineup.jpg) puts them side by side. Glass Tide can combine β-slides and ragged helices. In its live trials, follow the sugar around icebergs and use Shift to smash a frozen ring.

To play, run `npm start -- --local --variants` from the project root and open **Track previews**. Choose **Drive**, then **Drive** for manual control or **Watch a run** for a demonstration. You can take over at any point. Throttle is automatic. Use the arrow keys to steer and brake, Alt to drift, Space to jump, Shift to boost, 1 to shoot, R to restart and Esc to pause. Touch controls appear during the run.

The trials use the game's WebGL renderer, kart and 60 Hz simulation. The three comparison studies isolate the same two short stretches in each theme. The lineup opens full courses at the chosen section. The extra review pages load only on the opt-in local server. The game itself includes all 16 race surfaces in solo and LAN play.

## β-slide

The sample uses residues 92–100 of GFP Glow (1GFL, chain A). The selected grade is **40%**, a maximum drop of 40 units per 100 units of horizontal travel. The slope eases in, holds steady and levels out before the original exit bend. The gallery keeps all three settings. At 20%, 30% and 40%, the total drops are about 1.77, 2.59 and 3.35 residues, using the mean spacing on the sample road.

The candidate selector looks for a sheet with at least 1.8 residues of road at that spacing, clear of cylinders and disulfide bridges, followed by at least 15° of steering over 1.4 residues. It avoids entries sharper than 60° and aims for one qualifying sheet per 75 residues. The trial isolates one such stretch with a short approach and exit.

- The road widens by 15%. Speed rises by 38% and steering and drift control drop by half. The nose tilts 6.5° above level on the 40% grade. The skids leave fading contact traces.
- Boosts add 80% of their usual extra speed and acceleration. The slide trial starts with three O₂ rounds and one mega shot. Press **1** to shoot O₂ and **2** to use an item, even while jumping.
- N and Q open larger gaps with a single item box. T gaps have a shield and S or C gaps have oxygen ammo. Jump through the middle for the prize or take the intact rim. In the trial, Q94 has a box and T97 a shield.
- Charged D, E, K, R, H and aromatic F, Y, W break alternating edges. The sample has five broken edges. Falling through an opening gives you a longer run-up to try again.

## Ragged helix

The sample uses residues 18–36 of GCN5 Spiral (1Z4R, chain A). Races aim for one ragged helix per 50 residues, limited by the number of suitable outer cylinders. Each cylinder keeps its original diameter. The crest follows the backbone's winding, beginning just past the top so the first crossing of the center line comes late in the first turn.

- Each of the five turns has 14 panels. Two spikes rise and retract, moving to the next panel every second. Six of the twelve open panels carry O₂. Jump through the O₂ to avoid losing 20% of your speed. Steer around the spikes. They are taller than a jump and hit like a wall.
- There are no boost pads or lipids. S, T, N, Q and Y place sugar. L and V place shields within reach of a grounded kart. The trial has five sugars and eight shields.

## Reproducing the review

The [generation prompts](PROMPTS.md) cover the six trial materials and the final night palette. The 16 production tiles live in [public/assets/variants](../../public/assets/variants/). The cutouts, beacons, crest panels, contact traces and moving spikes are 3D geometry. The guided driver uses ordinary steering and jump inputs. The capture tool needs Chrome and, for movies, FFmpeg with libx264. Set `CHROME_PATH` or `FFMPEG` if needed.

```sh
node tools/preview-variants.js --output theme_preview/variants/shots --overwrite
FFMPEG=/usr/bin/ffmpeg node tools/preview-variants.js --output theme_preview/variants/shots --movies --overwrite
node tools/preview-variants.js --output theme_preview/variants/races --races --overwrite
npm test
npm run test:variants
```

Add `--theme glass-tide`, `--theme caldera-of-bells` or `--theme orchid-flood` to capture one theme. Omitting `--overwrite` protects existing captures.
