# Race soundtrack

New players start on **Overdrive**. Open the speaker on the title or lobby screen or press **Esc** during a race. Choose **Sound → Race music** to switch between **Overdrive** and **Original**. The browser remembers the choice across heats, solo play and LAN rooms on the same origin. Both mixes use elapsed race time, including when you join as a spectator or enable audio late. A switch fades out the old part and joins the new one at the current time. Different tempos mean the two versions may be in different bars.

The [theme ID](../../public/themes.js) selects the pair. Standard, Wild folds and imported routes in the same environment share that pair. The host can set the scenery for everyone while each driver chooses a mix. The lobby keeps *Night Watch* and the podium keeps *The Laurel*.

## The two new worlds

- [Polysome Passage](13-polysome-passage.md) follows three ribosomes along a single gold thread. In *Reading Frame*, short groups of three mallet notes pass over a syncopated breakbeat. A low voice answers in the gaps. *Frameshift* puts the low line in charge, moves the mallets between bass hits and lets the three-note accents cross the bar line.
- [Shadow of M87](14-shadow-of-m87.md) faces a broken telescope across a broad orange ring. *Redshift* leaves room between a descending bass and a heavy half-time backbeat. The drums briefly double before the drop. *Last Transmission* compresses the descent into a distress call, with paired kicks and a metallic response that cuts out before the return.

## All 16 pairs

The two title columns give quarter notes per minute. Style, length, integrated loudness and true peak refer to the Overdrive version.

| Environment | Original · BPM | Overdrive · BPM | Style | Seconds | LUFS | dBTP |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Moonlit Valley | Redline · 160 | [Solar Wind](../../public/assets/music/solar-wind.mp3) · 160 | Hard trance | 180 | -17.0 | -6.6 |
| Winter Observatory | Sidereal · 156 | [Perihelion](../../public/scores/winter-observatory.js) · 165 | Clockwork waltz | 87.3 | -16.9 | -4.5 |
| Glass Tide | Iceblink · 172 | [Pressure Crack](../../public/scores/glass-tide.js) · 178 | Neurofunk | 86.3 | -17.0 | -3.5 |
| Vesper Station | Night Shift · 130 | [Grid Failure](../../public/scores/vesper-station.js) · 142 | Italo Eurobeat | 94.6 | -16.9 | -2.4 |
| Mitochondrion | Dust Signal · 108 | [Iron Spurs](../../public/scores/silent-belt.js) · 119 | Outlaw breaks | 96.8 | -16.9 | -3.2 |
| Crown of Storms | Isobar · 152 | [Storm Surge](../../public/scores/crown-of-storms.js) · 161 | Triplet hard dance | 83.5 | -17.0 | -2.9 |
| Midnight Transit | Penumbra · 130 | [Noon at Zero](../../public/scores/midnight-transit.js) · 141 | Darkwave Eurobeat | 95.3 | -17.2 | -1.5 |
| Lava Caldera | Cinder Pulse · 166 | [Core Breach](../../public/scores/caldera-of-bells.js) · 180 | Dark drum and bass | 85.3 | -16.6 | -2.9 |
| Orchid Flood | After the Rain · 126 | [Beneath the Canopy](../../public/scores/orchid-flood.js) · 138 | Tribal techno | 97.4 | -17.3 | -1.4 |
| Crista Cathedral | Proton Pump · 146 | [The Pursuing Voice](../../public/scores/crista-cathedral.js) · 155 | Organ hard trance | 99.1 | -17.0 | -2.9 |
| Nuclear Tides | Undertow · 138 | [Rip Current](../../public/scores/nuclear-tides.js) · 148 | Speed garage | 90.8 | -16.9 | -2.9 |
| Golgi Narrows | Special Delivery · 134 | [Undertow](../../public/assets/music/undertow.mp3) · 176 | Atmospheric drum and bass | 180 | -17.1 | -6.7 |
| Last Spectrum | Afterimage · 158 | [Blind Angle](../../public/scores/last-spectrum.js) · 166 | 7/8 hardbass | 91.1 | -16.9 | -2.3 |
| Polymerase Drift | Counterstrand · 140 | [Reverse Read](../../public/scores/polymerase-drift.js) · 149 | Acid canon | 103.1 | -16.9 | -1.8 |
| Polysome Passage | Reading Frame · 156 | [Frameshift](../../public/scores/polysome-passage.js) · 164 | Syncopated hardbass | 93.7 | -17.0 | -2.8 |
| Shadow of M87 | Redshift · 148 | [Last Transmission](../../public/scores/shadow-of-m87.js) · 157 | Distorted half-time | 97.8 | -16.9 | -2.4 |

Listen for the waltz against pairs of dotted beats in *Perihelion*, the cello closing in on the organ in *The Pursuing Voice*, and the two different groupings of seven eighths in *Blind Angle*. The answer in *Reverse Read* plays its pitches backward. [Web Audio](../../public/music.js) synthesizes the scores and plays two bundled Horizon recordings.

Moonlit Valley uses *Solar Wind* and Golgi Narrows uses *Undertow* in Overdrive. Each recording loops every three minutes. If a browser cannot load a recording, it plays [Switchback](../../public/score.js) or [Switchyard](../../public/scores/golgi-narrows.js) respectively. The 138 BPM *Undertow* in Nuclear Tides is a separate composition.

The [recording archive](../../theme_preview/music/archive/README.md) keeps the former Moonlit Valley and Polysome Passage MP3s for comparison.

## Listen and measure

Listen to Lava Caldera's [Cinder Pulse](../../theme_preview/music/caldera-of-bells.mp3) or [Core Breach](../../theme_preview/music/caldera-of-bells-overdrive.mp3). In the game the host's race menu freezes everyone's audio. A new mix selected during a pause starts from the frozen race clock on resume.

Render either score using the [music preview tool](../../tools/preview-music.js). Omit `--mix` for Overdrive. Add `--seconds 20` for a shorter audition.

```sh
node tools/preview-music.js --theme polysome-passage --mix original --output .test-output/reading-frame.wav --overwrite
node tools/preview-music.js --theme polysome-passage --mix overdrive --output .test-output/frameshift.wav --overwrite
ffmpeg -hide_banner -nostats -i .test-output/frameshift.wav -af ebur128=peak=true -f null -
```

The measurements use one full stereo loop before the music slider and master volume, at 48 kHz for the recordings and 44.1 kHz for the synthesized scores. The renderer starts two seconds before the loop boundary to include the previous phrase's echoes. The percussion uses synthesized noise, so peak readings vary a little between runs. The browser test switches mixes during every heat and checks the title, decoded recording length and loop setting where applicable.

## New environment checks

The [theme preview tool](../../tools/preview-theme.js) renders the same eight views on each theme. The grid columns below count the first Lysozyme Sprint frame, including the mirror. With the new ribosomes the renderer draws about 3% more triangles there than in the valley. The three copies share a single batch for the shells and another for the messenger and peptides. The radio dishes use simpler geometry.

| Environment | Grid calls | Grid triangles | Eight karts, five 5-second samples in fps | p95 frame interval |
| --- | ---: | ---: | --- | --- |
| Moonlit Valley | 114 | 254,782 | 59.2, 60.0, 59.6, 60.0, 59.8 | 16.7–16.8 ms |
| Polysome Passage | 103 | 262,386 | 58.8, 59.4, 60.0, 59.8, 59.6 | 16.7–16.8 ms |
| Shadow of M87 | 105 | 220,252 | 58.4, 59.6, 60.0, 60.0, 60.0 | 16.7–16.8 ms |

These runs used Chrome with Vulkan on an NVIDIA GeForce RTX 4070 Laptop GPU. The canvas stayed at 1920 × 1080 across all 15 samples. A repeat with the final M87 curb light and sky edge fade measured 59.2, 60.0, 60.0, 60.0 and 60.0 fps at that resolution. Earlier runs during other rendering jobs triggered the game's adaptive resolution, including in the valley. Run the benchmarks one at a time with other renders stopped.

```sh
node test/performance.js --karts 8 --readback --theme moonlit-valley
node test/performance.js --karts 8 --readback --theme polysome-passage
node test/performance.js --karts 8 --readback --theme shadow-of-m87
```

The motion check covered an outside roll, a tunnel ceiling, an edge jump, passing traffic, the mirror and boost. It included desktop, phone and wide views. Switching between both worlds on the two classics and an imported chain returned the renderer to the same geometry, texture and program counts after disposal. The placement check covered all 16 themes on 3-, 82- and 1,024-residue imports.

Both new environments also ran after an offline reload with a local PDB. In a separate room, a fresh browser loaded each downloaded course, switched to Winter Observatory and back, and kept the same length, residue positions, helices, sheets, pads and items. A phone-sized spectator joined seven seconds into each heat on Original while the host used Overdrive.
