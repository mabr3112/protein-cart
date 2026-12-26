# 03 · Silent Belt

**`silent-belt` · Space · Desolate asteroids** · [Shared art direction and integration](README.md)

Make this the loneliest course. Two halves of a shattered asteroid hang just far enough apart for the player to see that their broken faces match. The only lamps in the entire belt belong to the race.

## Distant painting

Spend most of the picture on empty space. Preserve the thin, crooked gap in the shattered body at thumbnail size.

> Paint an opaque, very wide 2.4:1 full-bleed distant panorama for an original early-2000s fantasy console racer. The remains of a dead iron moon drift in a dark blue-black sky. At 69 percent across and 33 percent down, two enormous irregular halves of one asteroid hang apart. A sharp step on one broken edge fits a notch in the other. A distant sun outside the picture rakes the fractured faces with a muted sand-colored light. Their shadow sides are broad cold slate shapes. A broken diagonal trail of much smaller bodies fades toward the lower left. A faint rust-colored dust belt at 58 percent down dissolves into a deep blue void. Leave the center almost empty. Few stars, no bright nebula. Give the rocks chunky hand-cut silhouettes and broad opaque gouache facets with soft edges in the distance. Omit foreground objects, structures, vegetation, fire, inhabited lights, roads, vehicles, people, labels, UI, logos and borders.

## Build the layers

- **Color and light.** Void `#0A1025`, shadow `#1C2237`, stone `#494459`, iron `#88574A` and sunlit cuts `#C79A72`. Paint one warm face against several cold ones. Keep cracks dark.
- **Far scenery.** Use two isolated groups of three to five rocks, with open space between them. Flatten irregular polygon rings into a slab, pinch one into a jagged wedge and carve one broad crater into a third. Give each crater a raised lip and a single dark floor. Reserve the crater geometry for the two largest rocks.
- **Beside the track.** Reuse the three shapes at skewed scales. Put the largest low on the outside of an open bend with its broken face turned toward the driver. Leave long stretches bare. Avoid small paired stones at kart height.
- **Motion.** Let one distant oblong rock turn around its short axis in about 100 seconds. Omit drifting specks and trails. Nearby rocks stay fixed so a passing kart supplies almost all the motion.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.69 | `0x30374f` | `0x3a4864` | `[2.7, 0.66, 0.26]` | `#ffe7be` | `#eab17b` | `#d4ac85` |

## Check in a race

- On a short imported track with no safe nearby rocks, the broken moon and dust belt still establish the setting.
- Follow a racer through a dark bend and fire oxygen. The projectile, red pair pickups and the outline of the road must remain obvious against every rock. In the mirror, the largest slab should look solid and distant.
