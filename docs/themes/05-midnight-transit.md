# 05 · Midnight Transit

**`midnight-transit` · Space · Total eclipse** · [Shared art direction and integration](README.md)

The sun has just disappeared. Only a narrow edge of gold still catches the tops of a field of enormous sundials. Everything below their faces is in shadow.

## Distant painting

Give the eclipse a diameter of about one third of the picture height. Preserve an unbroken dark disk, even at small sizes.

> Paint an original, opaque, full-bleed 2.4:1 distant sky for a hand-crafted early-2000s fantasy console racer in space. At 70 percent across and 32 percent down, place a round, ink-dark moon directly before a hidden sun. Trace a fine irregular corona in old gold, almost lost at the bottom, with one brighter bead at the upper left and two long faded rose streamers peeling away to the right. A thin violet veil of stardust crosses a deep plum-black sky on the opposite side. Far below, a sloping blue rim of a world disappears into layered blue-violet haze, with a low quiet horizon at 58 percent down. Broad brush shapes, velvety opaque gouache shadows and carefully limited light. Leave the middle calm and dark. Keep all objects distant. Exclude lens flare, spiked starbursts, foreground ornaments, architecture, roads, vehicles, characters, writing, borders, logos and UI.

## Build the layers

- **Color and light.** Disk `#0A0B1A`, sky `#241A3A`, night stone `#282342`, reflected rose `#A35968` and thin gold `#E1B474`. Keep a little blue in every shadow so the engine housings stay legible.
- **Far scenery.** Build a single huge sundial on the left. Tilt a broken twelve-sided stone plate almost edge-on. Raise a long bronze triangular fin out of it and paint a wedge of shadow across the face. Add two smaller fragments at a different depth. Leave the eclipse unobstructed.
- **Beside the track.** Repeat small stone pedestals with a cut-off fin, a chipped fan of steps or three heavy brass hour marks. Avoid glowing circles and written numerals. Keep the bases low and the pointed ends turned away from the driving line.
- **Motion.** Turn one broken dial fragment slowly through a small arc over 30 seconds. Leave the corona absolutely still. Keep exposure constant through the entire sprint. A static fragment at an odd angle works if the extra draw call is costly.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.70 | `0x46375f` | `0x464a72` | `[3.3, 0.80, 0.18]` | `#fff0bf` | `#f7bc75` | `#f0c485` |

## Check in a race

- On a wide screen the disk clears the minimap. In portrait a partial crop should still show the fine gold edge or a distinct sundial silhouette.
- View the eclipse beside an outside α-helix. The dark disk must sit high enough to read as sky. Preserve the much brighter gold Cα pads, the open centers of real tunnel entrances and the checkered finish banner.
