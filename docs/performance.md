# Driving performance audit

28 December 2026 · Linux · Headless Chrome 159 · Intel Core i7-14700HX · NVIDIA GeForce RTX 4070 Laptop GPU · ANGLE Vulkan 1.4.312 · 1920 × 1080 at 60 Hz

Under CPU pressure, building new road sections caused intermittent drops across the course. The first mega-shot also triggered shader compilation. The largest sustained slowdowns came from two full-screen effects when Chrome composited the page in software. The local simulation had time to spare in the measured runs.

## Hitches during a crowded drive

The stress test follows the same 12 karts at about 1.22 res/s on average for 32 seconds of Fibronectin Run, through its first slide. It includes a mega-shot and a regular shot from the start. Chrome applies a 3× CPU slowdown to the game tab while GPU compositing stays on. Centrifuge and sulfur stay off. The table shows one instrumented run per version.

| Version | Mean fps | Worst interval | Intervals ≥25 ms | Longest road update |
| --- | ---: | ---: | ---: | ---: |
| Original | 59.6 | 83.4 ms | 8 / 1,909 | 75.3 ms |
| Road changes | 59.9 | 66.7 ms | 2 / 1,919 | 6.5 ms |
| Road and shot changes | 60.0 | 16.8 ms | 0 / 1,923 | 6.7 ms |

All three runs stayed at 1920 × 1080. The original average hid stalls lasting up to five refresh intervals. After spreading out road construction, the remaining two stalls occurred in the first 0.15 seconds. In an isolated test, the first mega-shot added six shader programs for the forward and mirror views. The game now prepares the particle effects during the countdown, with zero particles on screen.

**Repeatability.** Repeating the test without the extra per-function and WebGL timers gave 30 intervals of at least 25 ms with the original graphics and a 99.9 ms worst interval. Two repeats with the updated graphics measured 60.0 and 59.6 fps, with 0 and 10 slow intervals. One additional run during other test activity fell to 52.5 fps with 224 slow intervals. Heavy background work can still cause drops.

**Replay limitation.** In the measured stress and effects replays, the client released the scripted drift between server updates. The saved commands now hold the drift key and check the boost and drift indicators. The replay figures predate that test correction. It does not affect the live driving results.

## Same traffic, different effects

The replay moves 12 karts through the same part of Lysozyme Sprint at about 1.55 res/s on average with boosts, two shots, the mirror and the HUD. Each condition gets half a second to settle and five seconds of measurement. The test drives kart positions directly in a temporary room to isolate rendering from CPU driver decisions.

With `--readback`, WebGL still runs on the NVIDIA GPU while Chrome combines the game canvas and the HUD in software. The game can lower the canvas resolution automatically. These are the dimensions at the end of each window.

| Effect | Before, fps | After, fps | Before, p95 | After, p95 | Canvas before | Canvas after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| None | 60.0 | 59.6 | 16.8 ms | 16.8 ms | 1920 × 1080 | 1920 × 1080 |
| Centrifuge | 48.0 | 59.6 | 33.4 ms | 16.8 ms | 1920 × 1080 | 1920 × 1080 |
| Sulfur | 27.4 | 59.8 | 50.1 ms | 16.7 ms | 1344 × 756 | 1920 × 1080 |
| Both | 23.0 | 59.8 | 50.1 ms | 16.8 ms | 1152 × 648 | 1920 × 1080 |
| Effects cleared | 60.0 | 59.4 | 16.8 ms | 16.8 ms | 1440 × 810 | 1920 × 1080 |

With **GPU compositing enabled**, the original effects already ran at about 60 fps in a separate fixed scene. The updated five-window replay held 60.0 fps throughout, with no intervals of 25 ms or longer. The size of the gain depends on the browser and graphics configuration.

- **Centrifuge.** Separating the stationary glow from the spinning SVGs produced the result in the table. The follow-up below removes the remaining browser layers.
- **Sulfur.** A CSS filter blurred the entire WebGL canvas. Two WebGL passes now blur the view and mirror before the browser draws the sharp HUD. The first use allocates a full-size texture and a half-width, half-height texture, about 9.9 MiB total at 1080p. The game reuses them, replaces them on resize and disposes of them with the course. The blur radius stays consistent in screen pixels.

### Centrifuge follow-up

At 1920 × 1080 and 150% display scaling, Chrome added two 1037 × 1037 layers for the rotating SVGs. The game now prepares a single 512 × 512 texture during race setup. One WebGL draw mirrors it onto both edges at the game's render resolution, leaving the central 52% untouched. Reduced motion keeps the spirals still.

In a 12-kart replay with GPU compositing, the first activation peaked at 33.3 ms before the change. Afterward neither activation added a large browser layer and all 440 active frame intervals were at most 16.8 ms. Both versions ran at about 60 fps once settled.

At 100% scaling, two runs of `node test/performance.js --effects` held 60.0 fps with Centrifuge alone. None of the 602 measured intervals exceeded 16.8 ms. With Sulfur and Centrifuge together, each run had one long frame, 116.7 ms and 33.4 ms respectively. The 99th percentile stayed at 16.8 ms in both runs. A separate rendering test that skipped the countdown reproduced neither overlap hitch. It recorded two 33.3 ms intervals in its first Centrifuge window, then held 60 fps through the next three windows.

With forced software compositing at 150% scaling, frame rates varied even without the effect. The active windows averaged 41.5 fps before and 44.4 fps after, while the control windows also improved from 47.7 to 50.6 fps. Those runs do not establish a sustained frame rate gain.

## Live driving

The final **368-residue Fibronectin Run** with 11 CPU opponents, boosts, shots and items averaged **60.0 fps** with GPU compositing enabled and no artificial CPU slowdown. Across 71 measurement windows, the canvas stayed at 1920 × 1080. The p95 was 16.7 ms and the p99 was 16.8 ms. One of 21,076 measured intervals reached 25 ms or longer, peaking at 33.3 ms. This was a local headless Chrome run at 60 Hz. Higher refresh rates and the player's exact browser session remain untested.

Two 75-second runs with 11 CPU opponents used real keyboard input for steering, jumping, boosts, shots and items, with software compositing. Item encounters varied between runs, so the fixed replay above is the closer comparison.

| Run | Mean fps | p99 interval | Intervals ≥25 ms | Lowest canvas width |
| --- | ---: | ---: | ---: | ---: |
| Solo reference, 42 seconds | 59.5 | 16.8 ms | 23 / 2,500 | 1920 px |
| 12 karts before | 54.5 | 50.0 ms | 332 / 4,092 | 1344 px |
| 12 karts after | 59.7 | 16.8 ms | 26 / 4,479 | 1920 px |

Before the changes, the 99th percentile was 1.11 ms for a server tick, 3.7 ms for client prediction, rendering commands and HUD updates together, and 5.59 ms for timed WebGL work. These measurements overlap and exclude browser compositing. A 60 Hz frame has about 16.7 ms. The drops clustered around Centrifuge and sulfur even after the renderer reduced resolution.

## Road construction

The road now shares the two common corners of each textured tile and skips normals for unlit materials. When a fold brings several distant sections into range, the renderer builds up to 22 rows at a time. It attaches complete sections, keeping draw calls unchanged. Nearby sections, the initial grid and large jumps in camera position still load immediately.

The following CPU measurements come from one pass over each course without rendering. Calls to `Road.update` used a fixed step equivalent to about 0.05 residues at the mean spacing on Lysozyme Sprint. The table shows peak time inside that function alone. Garbage collection and machine load affect the maximum.

| Course | Longest update before | Longest update after |
| --- | ---: | ---: |
| Fibronectin Run | 36.1 ms | 6.3 ms |
| Transducin Wheel | 19.3 ms | 1.7 ms |
| Porin Passage | 16.2 ms | 1.3 ms |
| Tsr Hairpin | 15.6 ms | 2.0 ms |

Across all 1,767 sections on 50 courses, positions, colors and texture coordinates matched exactly in draw order. The combined size of vertex and index arrays fell 37.4%, counting each section once. Only part of that data is resident during a race. A separate six-course check covered fast travel, camera jumps, stopping and toggling guardrails. No nearby section was missing.

## Repeat the driving tests

Run one command at a time with other rendering jobs stopped. Each starts a private local server and closes it after the run. Use a Linux machine with Chrome and Vulkan support. Set `CHROME_PATH` for a custom Chrome binary.

```sh
node test/performance.js --karts 1
node test/performance.js
node test/performance.js --stress
node test/performance.js --full --course "Fibronectin Run"
node test/performance.js --effects
node test/performance.js --effects --readback
```

The default test steers through five 5-second windows after the starting signal. Add `--full` to drive to the finish with boosts, shots and items. Use `--karts 1` through `--karts 12`, an exact built-in course name or `--theme winter-observatory` to change the scene.

The output shows the graphics backend, canvas size and time between animation callbacks. At 60 Hz, intervals of at least 25 ms flag likely missed frames. The p95 and p99 values give the thresholds for the slowest 5% and 1% of intervals. Measuring actual display latency requires separate equipment.
