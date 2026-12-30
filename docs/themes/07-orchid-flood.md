# 07 · Orchid Flood

Distances below use the mean spacing between residues on Lysozyme Sprint.

**`orchid-flood` · Jungle · Flooded canopy** · [Shared art direction and integration](README.md)

A drowned forest reaches above the clouds. Just the pointed roofs of the old valley towers break the water. A pale orchid has grown around one roof, large enough to put the tower itself in shadow.

## Distant painting

Frame the big flower against deep leaves and give the central opening room for the race arch. Keep the brightest water far below that opening.

> Paint an original, full-bleed opaque 2.4:1 panorama for the distant layer of an early-2000s fantasy console racing game. A vast flooded jungle at blue hour. Massive buttress roots, spreading crowns and loops of hanging vine recede into layers of cool turquoise mist. On the right third, at 69 percent across and 36 percent down, a giant pale shell-pink orchid curls over a crooked half-submerged stone tower. Large asymmetric petals, a folded burgundy lip and one amber window deep below it. On the far left several narrow waterfalls pour from a high forest shelf into a drowned valley. Glimpses of dark still water and broken reflections near the bottom. A deep blue opening through the canopy in the middle, mist line 58 percent down. Chunky silhouettes, hand-painted gouache, broad masses of leaves and soft distant edges. Keep all scenery distant. Omit foreground framing vines, animals, figures, roads, vehicles, lettering, UI, logos and borders.

## Build the layers

- **Color and light.** Root shadow `#102434`, leaves `#12504D`, high fronds `#357668`, bark `#543344` and orchid `#D3919C`. Use small amber windows beneath cool leaves. Keep the highest leaf edges muted so green ATP stays conspicuous.
- **Far scenery.** Stack broad irregular canopy shelves above bent trunks. Cut the roofs of two spires off at a flat water line and paint a few shorter, darker reflection strips directly below. Hang a thin waterfall on one side. Keep the water local to these islands.
- **Beside the track.** Build a short root buttress with a fan of five folded leaves. Vary it with a closed bud, a cracked stone cap or a cup of rainwater. Make the leaf splits with triangles. Braid vines down the outside face, always below the kart's sightline.
- **Motion.** Let one distant waterfall move and a single cluster of drooping leaves sway a few degrees over ten seconds. Keep the road clear of rain and animated shadows. If needed, freeze the leaves first.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.69 | `0x235761` | `0x31586b` | `[3.8, 0.68, 0.12]` | `#ffe7a9` | `#ffb969` | `#ecbd78` |

## Check in a race

- Under boost, leaves should hold their shape without glittering or sweeping across the camera. Check the undersides of exposed roots on tight loops.
- Check that only alternate eligible claw sites are active each race. A pack of trailing drivers should see the same sites as the leader.
- Check the mound and the fully grown claw from both edges of a cyan ramp. Its lane stays clear from 1.63 residues before the wedge to 4.36 residues past takeoff. The claw can still swat a driver passing down the side.
- Check the red and gold rows on a β-sheet, then ATP and a lipid on open loops. ATP should be the only bright branching green object. The purple slick should stay visible against the road. In the mirror, the dark canopy should frame the pursuer.
