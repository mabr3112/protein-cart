# 02 · Vesper Station

**`vesper-station` · Space · Orbital harbor** · [Shared art direction and integration](README.md)

Carry the crooked little towers and warm windows of the valley into orbit. A huge wheel of buildings is dark along most of its rim. Just one district is awake for the night shift.

## Distant painting

The wheel is the one large circle in the sky. Show it obliquely so it cannot pass for a tunnel entrance.

> Create a full-bleed opaque 2.4:1 distant sky painting for an original early-2000s fantasy console racing game. Deep blue evening in orbit. In the left third at 30 percent across and 34 percent down floats a vast antique space station, an asymmetrical iron wheel in steep three-quarter view. Leave a missing slice of rim opening onto the stars. Three heavy spokes, a tapered central bell tower, staggered slate roofs and long triangular navy solar sails. One tiny neighborhood of honey-colored windows follows the lower rim. A copper sliver of reflected sun catches the hub. On the low right a blue planet curves away into layers of muted violet atmosphere. Sparse stars in a clear, quiet center, a faint soft horizon near 58 percent down. Hand-painted gouache with thick dark shapes, softened depth and a few fine highlights. Everything is far away. Exclude foreground objects, vehicles, people, roads, racetracks, letters, symbols, UI, borders and logos.

## Build the layers

- **Color and light.** Hulls `#17203D`, sails `#33447A`, oxidized joints `#327473`, bronze `#A46749` and windows `#FFCA80`. Use the existing rim light on the upper hulls. Batch the few lit rectangles together.
- **Far scenery.** Use Ironwatch at all three berths, with paired guard towers, a glowing furnace and honey-colored windows. Lantern Quay and the Citadel remain in the comparison viewer.
- **Beside the track.** Build three small mooring platforms from beveled boxes and rods. Vary them with a brass counterweight, a squat cupola or a folded pair of sail spars. Keep each structure entirely on one side of the road. Leave sightlines open across bends.
- **Motion.** Four Badgers bank between the painted wheel and the docks. A pair of these four-engine escorts occasionally skims the pack. Give Hammerhead a broad, flat gun deck without a tower or spire. Light the underside so the bays read from below.
- **Bombing run.** Bring the carrier head-on over a clear gold β-sheet. Match the pitch drop to the overhead pass. Release from the center, one side, then the center again. The moving inner ring counts down to impact. The outer ring shows the full blast radius. Keep the flames low enough to see the next drop and the open lane. Leave β-slides clear.
- **Course hardware.** Hang the cannons from copper arms on the shoulders of the gold road. The muzzle winds up to a white core, flashes and recoils. Fit sliding shoes to the brass hoops, with seven red beams outside and one rotating bar across every third hoop inside.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.30 | `0x353e69` | `0x40537c` | `[3.6, 0.86, 0.14]` | `#ffecb6` | `#ffbb6c` | `#eab772` |

## Check in a race

- On a widescreen at both ends of the sky drift, the station reads as a crooked orbital town. Its rim never encloses the driving line or the countdown. On a phone, keep a stretch of rim, sail or dock visible.
- Look at a pursuing kart in the mirror. Dock lights should read as tiny groups of rectangles, well below the brightness of a jet nozzle. No crane should resemble a turn arrow or a starting arch.
- On Mog1 Junction, check that the shot clears the bore at threonine 98 and the player can see it coming. Pass through an outer ring and a tunnel ring. The beams should meet the driving surface and clear the chase camera.
