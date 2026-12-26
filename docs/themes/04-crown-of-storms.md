# 04 · Crown of Storms

**`crown-of-storms` · Space · Gas giant** · [Shared art direction and integration](README.md)

Race just above a planet-wide storm. Looking down past the lanterns, the driver can see the same bands of wind curling under the track. Tiny weather instruments give the storm its scale.

## Distant painting

Let the planet fill most of the picture. The narrow wedge of stars above its bowed edge establishes the altitude.

> Make an opaque full-bleed 2.4:1 panorama for the distant layer of an original early-2000s fantasy console racing game. View from the edge of a gas giant's atmosphere at dusk. A strip of indigo space and very few stars above the immense curved limb. Broad banks of mulberry, muted apricot and storm-blue cloud sweep almost horizontally across the globe. At 31 percent across and 38 percent down, three great hooked cloud tips curl around an elliptical eye, dark at its center, with a warm copper rim on one side. A small pale moon peeks over the limb on the far right. Below the eye, deep violet gaps between cloud decks fade into cool haze. Open a quiet middle band at 58 percent down. Use bold cut-paper silhouettes, soft gouache brushwork, restrained highlights and a few purposeful curls. All forms very distant. No land, sea, lightning bolts, foreground objects, routes, vehicles, characters, type, UI, logos or borders.

## Build the layers

- **Color and light.** Use high sky `#121638`, storm `#352A51`, cloud shadow `#544368`, sunset `#AB635D` and a small sunward edge `#E5A06D`. Keep the warmest colors above the road.
- **Far scenery.** Cut two low cloud banks from overlapping, flattened faceted lobes. Offset their heights. Shade their bases in three deepening bands. Above the quieter bank, suspend one old weather buoy with a copper cage, an onion-shaped float and a ragged pennant.
- **Beside the track.** Put a short mast, an open brass wind cup or a folded fabric vane on a tiny dark ballast platform. Use blunt, split pennant ends. Align the vanes with one wind direction. Keep their heading independent of the platform’s random rotation.
- **Motion.** Rock only the distant buoy by a few degrees over 14 seconds. Paint the storm's spiral into the sky. Leave the clouds free of flashes. If necessary, fix the buoy at a slight tilt and batch it with the cloud banks.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.31 | `0x4c4568` | `0x484e73` | `[0.5, 1.12, 1.4]` | `#c5f8ff` | `#8bdbe9` | `#98e3eb` |

## Check in a race

- On a wide display, from the grid and after a complete roll, the dark storm eye stays to one side. No cloud should appear to rotate with the kart.
- Boost onto a gold β-sheet. Sugar rings and edge stripes should stand clear of the peach clouds. In the mirror, a pennant should be easy to tell apart from a yellow turn sign. The wind has no effect on steering.
