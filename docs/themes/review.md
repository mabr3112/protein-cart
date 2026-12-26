# Race environment review

This review covers the original fourteen environments in the gallery. See the [soundtrack and new environments](soundtrack.md) for all 32 race cues, Polysome Passage and Shadow of M87.

[![The fourteen starting grids on Lysozyme Sprint](../../theme_preview/starting-grids.jpg)](../../theme_preview/starting-grids.jpg)

Open [the gallery](../../theme_preview/index.html) in your browser. The left and right arrows change themes. Up and down change views. Play, seek or repeat a full race cue. The music follows the selected theme when changing views. **All eight** opens the full sheet. Click the game logo for the starting grids. Tested offline in Chrome with all images, fonts, music and video loaded directly from the gallery folder. Copy the entire `theme_preview/` folder to take the comparisons to another device.

**Circuit** shows the standard route for the selected theme at 1600 × 900. Each shot has a different vantage point. Use **Grid**, **β-sheet**, **Helix**, **Tunnel**, **ATP**, **Rise** and **Phones** for the same cameras across themes. The [course guide](../circuits.md) lists all 14 routes, each PDB chain and the secondary structure counts.

**Grand Prix** starts the [Helix Cup film](../../theme_preview/ceremony.mp4). The menu above the film also opens the [cup preview](../../theme_preview/helix-cup.jpg), the seven [CPU karts](../../theme_preview/rivals.jpg) and the [score sheets](../../theme_preview/standings.jpg). The film stages a points tie in a local room and records the game's podium camera at 60 fps for 20 seconds. The score sheet appears for the final four bars. The fanfare, *The Laurel*, uses the same synthesizer as the race scores. The decoded soundtrack measures −18.6 LUFS and −2.7 dB true peak.

**Race reel** opens [one continuous Lysozyme Sprint](../../theme_preview/race-reel.mp4) with a chapter for each theme. Use the menu above the video to jump to a chapter or [see a frame from each](../../theme_preview/race-reel-sheet.jpg). In the preview a test driver races GFP, Hemoglobin and Insulin. Every four bars the edit cuts to a new environment and score. The race clock and kart positions continue across cuts. In the game each sprint keeps the chosen theme until the finish.

**Garage** switches between [desktop](../../theme_preview/garage.jpg) and [phone](../../theme_preview/garage-phone.jpg). [Compare parts](../../theme_preview/garage-parts.png) puts the seven symbols and their live meter values on one sheet. The selected jet and buffer appear between their arrows as clickable symbols. Hover or use a screen reader for the names. The seven bars run down one column, with jet speed and handling beneath Speed and Accel, then boost strength, duration and capacity. Checked all three jets and four buffers and measured the layout at 26 viewport sizes from 320 × 568 to 1920 × 1080, including 480 × 320 landscape.

The reel uses the current steering, timed launch, guardrails and pickups. The picture and sound passes replay the same steering, firing, jumping and boost inputs. Both place the driver across the finish line at 1:30.653.

## The lineup

The first link in each row opens eight in-game views. The ID opens its model builders. The title opens one complete pass through the score. [Paintings and tiles](../art.md) record the generation prompts. [The registry](../../public/themes.js) contains the final crop and lighting settings. New scores live in [public/scores](../../public/scores/) alongside the [original valley and lobby music](../../public/score.js).

| Theme | Stable ID | Music | Style | BPM | Bars | Seconds | LUFS | Peak dBTP |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Moonlit Valley](../../theme_preview/moonlit-valley.jpg) | [`moonlit-valley`](../../public/environments/islands.js) | [Redline](../../theme_preview/music/moonlit-valley.mp3) | Hardbass | 160 | 64 | 96.00 | -16.3 | -1.6 |
| [Winter Observatory](../../theme_preview/winter-observatory.jpg) | [`winter-observatory`](../../public/environments/winter-observatory.js) | [Sidereal](../../theme_preview/music/winter-observatory.mp3) | Celesta waltz | 156 | 80 | 92.31 | -17.4 | -1.8 |
| [Glass Tide](../../theme_preview/01-glass-tide.jpg) | [`glass-tide`](../../public/environments/glass-tide.js) | [Iceblink](../../theme_preview/music/glass-tide.mp3) | Liquid drum and bass | 172 | 64 | 89.30 | -17.2 | -2.9 |
| [Vesper Station](../../theme_preview/02-vesper-station.jpg) | [`vesper-station`](../../public/environments/vesper-station.js) | [Night Shift](../../theme_preview/music/vesper-station.mp3) | Electro disco | 130 | 48 | 88.62 | -17.1 | -1.9 |
| [Silent Belt](../../theme_preview/03-silent-belt.jpg) | [`silent-belt`](../../public/environments/silent-belt.js) | [Dust Signal](../../theme_preview/music/silent-belt.mp3) | Western trip-hop | 108 | 40 | 88.89 | -17.5 | -2.7 |
| [Crown of Storms](../../theme_preview/04-crown-of-storms.jpg) | [`crown-of-storms`](../../public/environments/crown-of-storms.js) | [Isobar](../../theme_preview/music/crown-of-storms.mp3) | Orchestral gallop | 152 | 56 | 88.42 | -16.8 | -2.7 |
| [Midnight Transit](../../theme_preview/05-midnight-transit.jpg) | [`midnight-transit`](../../public/environments/midnight-transit.js) | [Penumbra](../../theme_preview/music/midnight-transit.mp3) | Dark synthwave | 130 | 48 | 88.62 | -17.4 | -1.8 |
| [Lava Caldera](../../theme_preview/06-caldera-of-bells.jpg) | [`caldera-of-bells`](../../public/environments/caldera-of-bells.js) | [Cinder Pulse](../../theme_preview/music/caldera-of-bells.mp3) | Industrial acid techno | 166 | 64 | 92.53 | -16.9 | -3.6 |
| [Orchid Flood](../../theme_preview/07-orchid-flood.jpg) | [`orchid-flood`](../../public/environments/orchid-flood.js) | [After the Rain](../../theme_preview/music/orchid-flood.mp3) | Marimba samba | 126 | 48 | 91.43 | -17.4 | -1.6 |
| [Crista Cathedral](../../theme_preview/08-crista-cathedral.jpg) | [`crista-cathedral`](../../public/environments/crista-cathedral.js) | [Proton Pump](../../theme_preview/music/crista-cathedral.mp3) | Baroque trance | 146 | 56 | 92.05 | -16.6 | -3.2 |
| [Nuclear Tides](../../theme_preview/09-nuclear-tides.jpg) | [`nuclear-tides`](../../public/environments/nuclear-tides.js) | [Undertow](../../theme_preview/music/nuclear-tides.mp3) | Two-step garage | 138 | 56 | 97.39 | -16.8 | -3.3 |
| [Golgi Narrows](../../theme_preview/10-golgi-narrows.jpg) | [`golgi-narrows`](../../public/environments/golgi-narrows.js) | [Special Delivery](../../theme_preview/music/golgi-narrows.mp3) | Electro swing | 134 | 48 | 85.97 | -17.1 | -1.8 |
| [Last Spectrum](../../theme_preview/11-last-spectrum.jpg) | [`last-spectrum`](../../public/environments/last-spectrum.js) | [Afterimage](../../theme_preview/music/last-spectrum.mp3) | 7/8 breakbeat | 158 | 72 | 95.70 | -17.0 | -3.2 |
| [Polymerase Drift](../../theme_preview/12-polymerase-drift.jpg) | [`polymerase-drift`](../../public/environments/polymerase-drift.js) | [Counterstrand](../../theme_preview/music/polymerase-drift.mp3) | Minimal techno | 140 | 56 | 96.00 | -17.0 | -2.6 |

The brass and stone towers of Moonlit Valley stay on the title screen. Winter Observatory now uses snowbound domes, large refractors, a cable car and an icy road. Silent Belt has a rusty dust sky, Crown of Storms has mulberry clouds and Midnight Transit has a plum eclipse. Lava Caldera keeps its earlier file ID for saved courses. The crater spills into a lake over terraces of basalt. Last Spectrum follows the full width of loops and β-sheets with seven bands. The brighter sheets have a wider gold edge, and the cylinders keep their red outside and garnet interior.

Nuclear Tides gives the larger view of the nucleus. [Polymerase Drift](12-polymerase-drift.md) shows the DNA-bound complex at a different scale. The surface is simplified from [PDB 6TNY](https://www.rcsb.org/structure/6TNY). Its 23 paired positions, four additional template nucleotides and incoming dTTP share that coordinate frame. The extensions and separate giant helix use idealized B-DNA. The freestanding bases have implicit hydrogens. These landmarks stay the same when the player chooses a different protein to race.

## Music checks

The game schedules original Web Audio parts. Only the gallery uses MP3s. The table gives integrated loudness and true peak measured with FFmpeg's `ebur128=peak=true` on stereo 44.1 kHz WAV exports from [preview-music.js](../../tools/preview-music.js), before the player's music and master controls. The kick now has 2.1 dB more gain and the snare 2.5 dB more relative to their written levels. Each score has a separate mix gain. *Night Watch* keeps the lobby balance.

- Played each score through a full loop and checked the return to bar one. In the browser, switched among all fourteen with a running audio context, unlocked sound late, set the music to 33%, muted it separately from the engines and returned to the menu. Ran a playlist of 14 heats and checked the selected title at each start and the return to *Night Watch* in the lobby.
- Checked all 14 gallery tracks against their score durations. Tested continuous playback across selections, repeat, seeking and keyboard navigation. Checked the page at widths from 320 to 1920 pixels.
- Checked all 14 video chapter jumps in Chrome. The 94-second 1280 × 720 replay has 5,645 frames at 60 fps. It mixes the game instruments with the recorded race's engine, rocket, pickup and impact sounds. The decoded stereo mix measures −16.7 LUFS with a −1.7 dB true peak.

## Course and camera checks

- Saved and downloaded a 143-residue PDB 6TNY chain C course. Left the room, opened a fresh browser, loaded the file and used it in the lobby. Previewing a change stayed private. After switching through all themes the course still measured 5,847.495 m, with 5 helices, 4 sheets, 62 pads and 243 items in the same positions. A late phone-sized spectator joined the correct cue and could change focus.
- Sampled 658 frames on Lysozyme Sprint, T4 Overdrive and the imported course. On Lysozyme the checks include an outside roll, the ceiling of the first tunnel, an edge jump, boosting toward the pickups and an overtake in the mirror. Viewports included 1280 × 720, 390 × 814 and 2440 × 800. The motion check rendered at reduced pixel density. The performance test below measures the actual canvas separately.
- Built all 14 environments on three additional courses of 3, 82 and 1,024 residues. The shortest and longest use the import limits. Checked the road at the start, halfway point and end of each. On Last Spectrum all seven colors matched in 536 loop samples and 126 sheet samples, including repeated views of the short course. Each course kept its length and counts of helices, sheets, items and pads across switches.
- Screened for invalid geometry attributes, bad transforms and out-of-bounds sky crops. Checked the rotated bounding sphere of every new passing model against all strands, plus 22 units of clearance. Tight folds can omit scenery. The sky and animated horizon remain visible.
- Built and disposed of 42 worlds in a single renderer. After warm-up, Three.js returned to 31 shared geometries, 4 textures and 21 programs. The selected road and panorama loaded on demand, with an additional 81 KiB model in Polymerase Drift. The gallery files stay outside the game server.

## Rendering work per frame

These are the eight [comparison views](README.md#review-the-result) per theme. The preview sums draw calls and triangles for the main camera, rear camera and overlays before each screenshot. The original course, vehicles, poses and viewports are the same in every row. The last column compares mean triangles with Moonlit Valley.

| Theme | Mean calls | Peak calls | Mean triangles | Peak triangles | vs. Valley |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moonlit Valley | 109.0 | 127 | 254,629 | 300,690 | 0.0% |
| Winter Observatory | 104.6 | 123 | 227,619 | 270,898 | -10.6% |
| Glass Tide | 103.6 | 123 | 203,369 | 242,632 | -20.1% |
| Vesper Station | 103.8 | 123 | 208,803 | 249,546 | -18.0% |
| Silent Belt | 97.4 | 112 | 196,865 | 231,740 | -22.7% |
| Crown of Storms | 101.3 | 119 | 217,375 | 258,634 | -14.6% |
| Midnight Transit | 102.0 | 120 | 200,963 | 238,911 | -21.1% |
| Lava Caldera | 104.0 | 125 | 205,502 | 244,906 | -19.3% |
| Orchid Flood | 105.3 | 121 | 218,228 | 257,722 | -14.3% |
| Crista Cathedral | 103.1 | 127 | 207,678 | 248,690 | -18.4% |
| Nuclear Tides | 102.3 | 120 | 219,134 | 262,870 | -13.9% |
| Golgi Narrows | 102.3 | 120 | 204,674 | 241,874 | -19.6% |
| Last Spectrum | 100.0 | 119 | 199,598 | 236,930 | -21.6% |
| Polymerase Drift | 104.0 | 125 | 265,682 | 306,350 | +4.3% |

The other themes average 97–105 draw calls compared with 109 in the valley. Polymerase Drift adds 4.3% to the mean triangle count to show the bound complex and large helix. The other new settings stay below the valley. The road uses the same vertex grid in each theme. The seven colors of Last Spectrum are vertex colors on that grid. Nearby decorations share three shapes per setting and fade out between 136 and 232 world units to bound distant work.

## Eight-kart performance

The [Lantern Cup finish](../../theme_preview/lantern-podium.jpg) and its [score sheet](../../theme_preview/lantern-standings.jpg) came from four complete races with the seven named CPU karts and a test driver using keyboard input. All eight finished all four courses. The simulation ran at six times normal speed with the usual 60 steps per simulated second. The three breaks and the awards ceremony ran in real time. At 1440 × 875, the 20 samples ranged from 58.62 to 60.08 fps. The run covered 30.85 km and returned to the lobby ready to replay.

Ran `node test/performance.js --readback --theme ID` on Lysozyme Sprint in Chrome on Linux, using ANGLE Vulkan 1.4.312 on an NVIDIA GeForce RTX 4070 Laptop GPU. Each reading covers five seconds with seven opponents and the HUD. The test samples the actual drawing buffer at the end of each window. Positions vary slightly with steering and client timing.

Read each cell as **frames per second / p95 frame interval in milliseconds**. The resolution is 1920 × 1080 unless the cell shows a smaller canvas. Readings are rounded to one decimal place.

The 1080p check used all seven CPU models and the same five windows as the earlier runs below. It covered the original valley, the setting with the highest triangle count and the two settings that dipped below 58 fps during the earlier pass. All 20 windows ended at 1920 × 1080.

| Theme | 1 | 2 | 3 | 4 | 5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moonlit Valley | 59.8 / 16.8 | 59.0 / 16.7 | 59.8 / 16.8 | 59.6 / 16.7 | 59.4 / 16.8 |
| Polymerase Drift | 60.0 / 16.7 | 60.0 / 16.8 | 59.8 / 16.7 | 59.6 / 16.8 | 59.4 / 16.8 |
| Nuclear Tides | 60.0 / 16.8 | 59.2 / 16.7 | 60.0 / 16.8 | 59.6 / 16.7 | 59.6 / 16.8 |
| Golgi Narrows | 59.4 / 16.8 | 60.0 / 16.7 | 59.6 / 16.8 | 58.8 / 16.8 | 58.8 / 16.8 |

### Earlier pass before the named CPU karts

The original Moonlit Valley measured 59.6–60.0 fps at 1920 × 1080 with a 16.7–16.8 ms p95 frame interval. In the repeat pass the valley measured 59.4–59.8 fps before the other tracks and 59.4–60.0 fps afterward. The table uses the closing valley run. All 70 windows ended at native resolution. In 68 of them the game reached at least 58 fps with a p95 of 16.8 ms or less.

| Theme | 1 | 2 | 3 | 4 | 5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moonlit Valley | 60.0 / 16.8 | 60.0 / 16.8 | 59.8 / 16.8 | 59.8 / 16.8 | 59.4 / 16.8 |
| Winter Observatory | 59.6 / 16.8 | 59.4 / 16.8 | 59.6 / 16.8 | 59.8 / 16.8 | 59.6 / 16.8 |
| Glass Tide | 59.4 / 16.7 | 60.0 / 16.8 | 59.6 / 16.7 | 58.8 / 16.8 | 59.6 / 16.8 |
| Vesper Station | 59.8 / 16.8 | 59.2 / 16.8 | 59.0 / 16.8 | 59.6 / 16.8 | 59.8 / 16.8 |
| Silent Belt | 59.8 / 16.8 | 58.2 / 16.8 | 59.8 / 16.7 | 59.4 / 16.8 | 59.4 / 16.8 |
| Crown of Storms | 60.0 / 16.7 | 60.0 / 16.7 | 59.4 / 16.7 | 60.0 / 16.7 | 59.6 / 16.8 |
| Midnight Transit | 60.0 / 16.8 | 59.8 / 16.8 | 59.8 / 16.8 | 58.8 / 16.8 | 59.4 / 16.8 |
| Lava Caldera | 59.6 / 16.8 | 59.4 / 16.8 | 59.6 / 16.7 | 59.8 / 16.7 | 59.2 / 16.8 |
| Orchid Flood | 59.8 / 16.8 | 59.6 / 16.8 | 60.0 / 16.7 | 59.4 / 16.7 | 59.8 / 16.8 |
| Crista Cathedral | 59.6 / 16.7 | 59.6 / 16.8 | 59.6 / 16.8 | 59.4 / 16.8 | 59.6 / 16.8 |
| Nuclear Tides | 59.8 / 16.7 | 59.4 / 16.8 | 59.2 / 16.8 | 53.8 / 33.3 | 59.8 / 16.7 |
| Golgi Narrows | 60.0 / 16.7 | 59.2 / 16.8 | 59.2 / 16.8 | 55.0 / 33.3 | 60.0 / 16.7 |
| Last Spectrum | 60.0 / 16.7 | 58.8 / 16.8 | 59.6 / 16.8 | 59.8 / 16.7 | 59.8 / 16.8 |
| Polymerase Drift | 60.0 / 16.8 | 59.4 / 16.7 | 59.0 / 16.8 | 59.6 / 16.8 | 59.4 / 16.7 |

Nuclear Tides and Golgi Narrows each had one five-second dip, to 53.8 and 55.0 fps respectively. Both recovered in the next window. The environment code stayed fixed throughout this pass. Driving work changed kart scale and steering partway through it. Treat the results as playback checks. The fixed-camera comparison above keeps poses and vehicle sizes constant.

<details>
<summary>Earlier run on the same laptop during development</summary>

This pass ranged from 37.9 to 60.0 fps and finished 35 of the 70 windows at 1920 × 1080. The game reduced its canvas size under load. Other development and browser tests were running on the machine. The two passes do not isolate the cost of each background. Use the fixed-camera counts above for a comparison of the work submitted to the renderer.

| Theme | 1 | 2 | 3 | 4 | 5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moonlit Valley | 60.0 / 16.7 | 60.0 / 16.7 | 59.8 / 16.8 | 59.6 / 16.8 | 59.4 / 16.8 |
| Winter Observatory | 60.0 / 16.8 | 58.2 / 16.8 | 58.2 / 16.8 | 59.8 / 16.8 | 59.6 / 16.8 |
| Glass Tide | 59.4 / 16.8 | 59.4 / 16.8 | 59.4 / 16.8 | 59.4 / 16.8 | 59.2 / 16.8 |
| Vesper Station | 60.0 / 16.8 | 59.2 / 16.8 | 59.0 / 16.8 | 56.6 / 33.3 | 49.8 / 33.4 |
| Silent Belt | 44.1 / 33.4 (1632×918) | 51.8 / 33.3 (1728×972) | 46.6 / 33.4 (1728×972) | 41.1 / 33.4 (1728×972) | 41.2 / 33.4 (1728×972) |
| Crown of Storms | 59.2 / 16.8 | 59.6 / 16.8 | 59.2 / 16.8 | 55.8 / 33.3 | 41.5 / 33.4 |
| Midnight Transit | 47.1 / 33.4 (1632×918) | 41.0 / 33.4 (1632×918) | 39.0 / 33.4 (1632×918) | 39.8 / 33.4 (1632×918) | 42.3 / 33.4 (1632×918) |
| Lava Caldera | 48.4 / 33.4 (1632×918) | 41.1 / 33.4 (1632×918) | 39.6 / 33.4 (1632×918) | 40.7 / 33.4 (1632×918) | 37.9 / 33.4 (1632×918) |
| Orchid Flood | 38.7 / 33.4 (1632×918) | 41.7 / 33.4 (1632×918) | 42.2 / 33.4 (1632×918) | 42.0 / 33.4 (1632×918) | 40.9 / 33.4 (1632×918) |
| Crista Cathedral | 43.5 / 33.4 (1632×918) | 40.4 / 33.4 (1632×918) | 49.1 / 33.4 (1632×918) | 51.2 / 33.4 (1728×972) | 53.0 / 33.3 (1728×972) |
| Nuclear Tides | 59.6 / 16.7 | 55.6 / 33.3 | 54.8 / 33.3 | 57.2 / 16.8 | 50.8 / 33.4 |
| Golgi Narrows | 40.1 / 33.4 (1632×918) | 43.4 / 33.4 (1632×918) | 44.5 / 33.4 (1632×918) | 51.2 / 33.4 (1728×972) | 44.0 / 33.4 (1728×972) |
| Last Spectrum | 52.4 / 33.4 (1728×972) | 50.4 / 33.4 (1728×972) | 43.3 / 33.4 (1728×972) | 45.5 / 33.4 (1728×972) | 44.3 / 33.4 (1440×810) |
| Polymerase Drift | 60.0 / 16.8 | 59.6 / 16.8 | 59.0 / 16.8 | 56.4 / 33.3 | 59.6 / 16.8 |

</details>
