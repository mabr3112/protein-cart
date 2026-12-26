# 01 · Glass Tide

**`glass-tide` · Space · Ice moon** · [Shared art direction and integration](README.md)

From the grid, a blue planet hangs so close that its curve disappears through the top of the frame. Two plumes of brine reach for it. On the first bend the player sees the dark undersides of the ice. Black water stretches between the broken rafts.

## Distant painting

Give the planet a broad arc that still reads when the tall plume slips off a narrow screen.

> Paint an original, opaque, full-bleed 2.4:1 panorama for the distant background of an early-2000s fantasy console racer. A cracked ice moon at midnight, seen from high above its black ocean. An enormous cloud-banded blue planet cuts into the upper right, its dim curved limb rimmed in pearl. Two unequal fans of frozen spray rise at 70 percent across the image, the taller one almost touching that curve. Paint the spray in a few broad tapered strokes with torn tips. Flat plates of blue ice tilt away in overlapping ranks across the lower third. Show a blade of peach light between two dark plates on the far left. A handful of stars, deep indigo overhead, a quiet open center and a low band of blue vapor 58 percent down. Chunky hand-painted gouache, soft distant edges, deep shadows, a few precise bright cuts. Keep everything distant. Omit trees, mountains, auroras, buildings, foreground props, roads, vehicles, figures, lettering, UI, borders and logos.

## Build the layers

- **Color and light.** Use deep water `#101A3A`, blue ice `#235375`, fracture faces `#4E91A3`, frost `#AFD6E4` and sheltered lamps `#FFBB78`. Keep pale paint on narrow top edges.
- **Far scenery.** Batch five or six unequal, seven-sided rafts in two depth bands. Cut a wedge out of the largest. Turn one raft on edge to expose long indigo keels. Suggest translucent ice with three opaque bands of color.
- **Beside the track.** Alternate a split shelf, a low fan of broken plates and a shelf carrying a crooked bronze sounding pole with a single hooded lamp. Sink the bases below road height. Check clearance for the entire pole and the underside of the keel.
- **Motion.** Let a sparse group of pale flecks drift upward above one distant fissure. Keep the big plumes painted. Use parallax to separate the rafts from the sea. If the scene runs slowly, remove the flecks first.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.70 | `0x285173` | `0x355b7c` | `[3.2, 0.72, 0.22]` | `#ffe5b6` | `#ffb578` | `#97e7ed` |

## Check in a race

- From the starting line, a narrow crop still shows a planetary curve or fractured floes. The scene should be easy to distinguish from Winter Observatory with the color turned off.
- Boost past the ice and exit an inside helix. The engine tails and cyan lane edge must stay brighter than every nearby fracture. Leave the slate road dry and grip unchanged.
