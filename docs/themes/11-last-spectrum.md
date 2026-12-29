# 11 · Last Spectrum

**`last-spectrum` · Rainbow · Fractured sky** · [Shared art direction and integration](README.md)

At first the driver sees a magnificent rainbow in a midnight sky. As the road bends, dark shards line up. The colors break into long, pointed ribs. Something immense has bitten through all seven bands.

## Distant painting

Make the missing section a crooked, tapering void. A viewer should almost see a mouth in it. Leave enough ambiguity for the illusion to disappear when they look again.

> Paint an original, full-bleed opaque 2.4:1 distant panorama for a dark early-2000s fantasy console racing game. A vast inverted rainbow hangs high in a blue-black storm. Seven thick painted bands run in order from deep scarlet through burnt orange, old gold, jade, blue, indigo and violet. At 69 percent across and 32 percent down, all seven bands break against a pitch-dark, slightly crooked opening. Long black crystal wedges jut down and up into the color at unequal angles like two rows of mismatched teeth. Thin spectral edges cling to the broken facets. Half an inverted arch reappears on the far left, the colors reversed in its fractured reflection. Violet cloud layers sink into a dark, quiet center 58 percent down. Give most of the picture to night. Chunky hand-painted gouache, hard broken silhouettes, soft depth, dreadful scale. Keep everything distant. Exclude literal faces, eyes, gore, foreground objects, rainbow roads, bridges, vehicles, figures, lettering, UI, logos and borders.

## Build the layers

- **Color and light.** Use night `#090C20` and crystal shadow `#1C1A37`. Start the seven bands at `#BD394E`, `#D46B3A`, `#DCAC48`, `#36A37A`, `#3988C3`, `#514C98` and `#9959AD`. Limit saturated paint to roughly one fifth of the frame. Keep the racing lamps warm and steady.
- **Far scenery.** Build two offset groups of black, uneven, tapered shards at different depths on one flank. Give each a single narrow colored bevel. During the normal camera drift the tips briefly line up like closing jaws, then slip apart. Leave a permanent gap around the central view. Batch both groups into one static mesh and let the existing camera movement do the work.
- **Beside the track.** Repeat a split prism, a broken fan and a leaning shard with a dark chipped socket. Use broad matte faces. Keep the near bevels dim, one hue per cluster. Avoid repeating bright-dark stripes at speed.
- **Motion.** Keep the distant shards still. Let both purple curtains drift behind them. Draw seven of every twenty folds over the road and fade nearby rays as the camera passes. Keep the aurora monochromatic and confine the rotating spectrum to the portal face. Omit flashes, flicker, pulsing exposure, color cycling, screen distortion, camera shake and sudden lunges.
- **Road and music.** Carry seven fixed colors across the full width of loops and β-sheets. Let the bands expand with each arrowhead, brighten over the sheet with less stone grain and fade to red on the helix. Cyan edges mark loops and gold edges mark sheets. Keep the boost and HUD cues intact. Count the uneven pulse of *Afterimage* in groups of three, two and two.

### Jump portals

Pair the purple **Braid** aurora with **Iris** portals (B + 3). Use the smooth rainbow floor from the Ser 129 slide on every β-sheet. Keep the opening round and centre it on a normal jump at each β-sheet Ser and Thr. Reduce the saturation of both the Iris rim and its vortex by 20%. The vortex stays 50% transparent so the racer can see a rival or a suspended slide prize through it.

Cut the same jagged β-slide gap below every ring. Leave a drivable strip on both sides. Ordinary sheets keep their usual speed and steering, with Thr sugar suspended in the ring. Slides keep their original prizes.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.69 | `0x30294f` | `0x3c4269` | `[3.3, 0.72, 0.16]` | `#ffeab4` | `#ffb363` | `#efbc72` |

## Check in a race

- In a still frame, the broken spectrum reads immediately. In grayscale the teeth and gap should still feel threatening. During a full-speed pass and a helix roll, no sequence of shards should flash across the center.
- With a rival in the mirror, check each pickup type in turn. Sugar, ATP, O₂ and lipids should all be easier to spot than any spectral bevel. If colors compete, darken and shorten the bevels first.
