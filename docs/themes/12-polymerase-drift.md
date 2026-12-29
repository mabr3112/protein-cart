# 12 · Polymerase Drift

**`polymerase-drift` · Cell nucleus · Replication** · [Shared art direction and integration](README.md)

Parental DNA slides under a gold helicase beneath the nuclear pore. The two strands separate. A copper polymerase stays near the fork on the left. A violet polymerase works down the right arm, releases its product and returns to a new primer.

## Distant painting

Keep the DNA, polymerase, clamp and free bases in the 3D layer. A painted coil can easily reverse its handedness.

> Paint a wide opaque full-bleed 2.4:1 panorama for a fantasy racing game set INSIDE THE NUCLEUS of a eukaryotic cell. Only a distant back wall. A very dark ink blue and deep peacock turquoise sea of nucleoplasm under a curved ceiling of velvety folded nuclear membrane. A narrow, rust-gold rim atop each of two indigo membranes sweeping in a shallow arc high across the top. Set in the membrane on the upper right at 64 percent across, a single, beautiful, large nuclear pore seen from below as a squashed oval of eight rounded lobes, with a soft shaft of luminous pale aquamarine light filtering down through its center into the blue-black liquid. Two other pores much smaller and more distant. Under the roof, hazy, softly coiled clumps of out-of-focus chromatin far away at the bottom, layered dark navy edges with dim dusty orange rims. Tiny dust motes catch the high light. Deep calm open dark blue mist in the central area. Moody, still, stately night-time atmosphere. Chunky early-2000s console art with soft gouache brushwork, a few precise amber accents, painterly and evocative depth of field. No horizon, sky, stars, sun, exterior view, buildings, diagrams or lettering. No representation of DNA helices, molecules or proteins in the foreground, those will be precisely modeled separately in 3D. No roads, people, race objects, borders, logos or words.

## Build the layers

- **Color and light.** Distinguish this view from Nuclear Tides with deep marine blue, copper, oxidized bronze and light filtering through the pore above.
- **Far scenery.** Use the seven subunit surfaces of [human polymerase δ with PCNA, PDB 6TNY](https://www.rcsb.org/structure/6TNY) for both polymerases. The leading enzyme uses the same shape as a stand-in. The bound primer locates each active site. Point the trimeric clamp toward the newly made duplex. The six-part helicase is a cartoon.
- **Replication.** Follow the [continuous leading strand and discontinuous lagging strand](https://pmc.ncbi.nlm.nih.gov/articles/PMC2919282/). Mark the short primer pink. Incoming nucleotides carry three phosphates and match the exposed template. The loop compresses a fragment to 21 base pairs, two turns of [right-handed B-DNA](https://pmc.ncbi.nlm.nih.gov/articles/PMC8465297/). Show unequal grooves, antiparallel strands and [two contacts for A–T and three for G–C](https://pmc.ncbi.nlm.nih.gov/articles/PMC3692354/).
- **Free bases.** Draw the same heavy atoms and bonds in the scenery, briefing and pickups. Omit sugar and phosphate. Keep the lettered hexagons for the small timers. Color the pickup carbons, bonds and glow with the [IGV base colors](https://igv.org/doc/desktop/UserGuide/tracks/alignments/viewing_alignments_basics/) with a bright gold for G.
- **Motion and road.** Feed one repeat through the fork every eight seconds. Keep the sealed brass and blue paving steady. Give the checkered arch two right-handed helical inlays.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.69 | `0x174762` | `0x304f70` | `[3.4, 0.82, 0.23]` | `#ffe6b5` | `#ffb672` | `#70dfc6` |

## Check in a race

- Check the split, both clamps and the recycling motion in the five-second briefing and behind the road. The illustrated DNA sequence is decorative. The road follows the selected protein.
- At each eligible residue, check for three matching pickups side by side, including on the safe rim of a slide. A racer can take one and leave two for rivals. Check independent five-second timers and the count and next expiry on each badge.
