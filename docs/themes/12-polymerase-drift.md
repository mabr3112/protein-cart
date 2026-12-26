# 12 · Polymerase Drift

**`polymerase-drift` · Cell nucleus · Replication** · [Shared art direction and integration](README.md)

A shaft of turquoise light reaches down from the nuclear envelope. On one side an enormous duplex turns in the gloom. On the other a DNA polymerase grips the strand emerging through a three-part sliding clamp.

## Distant painting

Keep the DNA, polymerase, clamp and free bases in the 3D layer. A painted coil can easily reverse its handedness.

> Paint a wide opaque full-bleed 2.4:1 panorama for a fantasy racing game set INSIDE THE NUCLEUS of a eukaryotic cell. Only a distant back wall. A very dark ink blue and deep peacock turquoise sea of nucleoplasm under a curved ceiling of velvety folded nuclear membrane. A narrow, rust-gold rim atop each of two indigo membranes sweeping in a shallow arc high across the top. Set in the membrane on the upper right at 64 percent across, a single, beautiful, large nuclear pore seen from below as a squashed oval of eight rounded lobes, with a soft shaft of luminous pale aquamarine light filtering down through its center into the blue-black liquid. Two other pores much smaller and more distant. Under the roof, hazy, softly coiled clumps of out-of-focus chromatin far away at the bottom, layered dark navy edges with dim dusty orange rims. Tiny dust motes catch the high light. Deep calm open dark blue mist in the central area. Moody, still, stately night-time atmosphere. Chunky early-2000s console art with soft gouache brushwork, a few precise amber accents, painterly and evocative depth of field. No horizon, sky, stars, sun, exterior view, buildings, diagrams or lettering. No representation of DNA helices, molecules or proteins in the foreground, those will be precisely modeled separately in 3D. No roads, people, race objects, borders, logos or words.

## Build the layers

- **Color and light.** Distinguish this view from Nuclear Tides with deep marine blue, copper, oxidized bronze and light filtering through the pore above.
- **Far scenery.** Use the deposited coordinates of [human polymerase δ bound to PCNA and DNA, PDB 6TNY](https://www.rcsb.org/structure/6TNY). Keep the polymerase subunits, trimeric ring, primer, template and incoming dTTP in a common frame. Preserve the 23 resolved primer-template pairs. Continue from the exposed end with [idealized B-DNA](https://pmc.ncbi.nlm.nih.gov/articles/PMC8465297/) at 10.5 base pairs per turn and 3.4 Å rise. Make two unequal grooves, right-handed twist, antiparallel strands, and [two contacts for A–T and three for G–C](https://pmc.ncbi.nlm.nih.gov/articles/PMC3692354/) legible at large scale.
- **Beside the track.** Show free A, T, C and G as separate ball-and-stick models with implicit hydrogen. They are scenery. Polymerase uses nucleoside triphosphates, and the incoming nucleotide in the deposited complex is separate from the primer.
- **Motion and road.** Turn the large duplex as a single rigid body. Keep the sealed brass and blue paving steady. Give the checkered arch two right-handed helical inlays.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.69 | `0x174762` | `0x304f70` | `[3.4, 0.82, 0.23]` | `#ffe6b5` | `#ffb672` | `#70dfc6` |

## Check in a race

- Verify that the clamp surrounds the exiting DNA and that both grooves remain distinct. Check both sides in portrait. Keep the central view clear of free bases.
- The exposed extensions, giant second helix and arch inlays illustrate geometry at different scales. These are stylized molecular cartoons. The added sequence is decorative and does not describe the player's loaded protein.
