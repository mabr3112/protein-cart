# 13 · Polysome Passage

**`polysome-passage` · Cytoplasm · Translation** · [Shared art direction and integration](README.md)

A golden messenger RNA threads through a procession of enormous ribosomes. A growing coral chain curls away from the back of each one. The closer you get to the leading ribosome, the longer the chain.

![Transducin Wheel in Polysome Passage](../../theme_preview/course-sets/polysome-passage.jpg)

## Distant painting

> Paint an original opaque, very wide cinematic 2.4:1 panorama for a hand-crafted early-2000s console racing game INSIDE the cytoplasm of a living cell. Fill the canvas with a deep, luminous peacock-green liquid chamber. A hazy rising current bends through the far right third. Beyond it, myriad distant unfocused granules clump into little unequal pairs of moss-green and soft apricot lobes on a few delicate, winding mint threads. Along the outer left and right edges show a few large islands of softly scalloped, irregular bumpy protein shapes in deep blue-green shadow, rimmed with warm pink-peach sidelight. Aim for a lush, velvety miniature world. Teal almost-black lower third, jade haze and streaks of soft honey near the upper right, tiny drifting cream specks in shafts of light. Layered depth, a few very fine highlights and broad painterly gouache shapes. Leave the middle calm and dark for play. Everything is suspended far away. NO foreground molecules or diagrams, no DNA helices, no walls, roads, architecture, landscape, leaves, trees, sunlight, water surface, sky, stars, fish, people, letters, borders, black bars or interface. The large translating ribosomes will be rendered in 3D later.

## Build the layers

- **Color and light.** Dark jade water, mint edges, warm coral and a trace of lemon. Leave the lower third dark so gold pads, pale labels and oxygen stay legible.
- **Large shapes.** Use the [yeast 80S ribosome with a nascent peptide, PDB 9R9O](https://www.rcsb.org/structure/9R9O). In Coral Reef, color ribosomal RNA teal and ribosomal proteins peach on both the 60S and 40S subunits. Preserve the relative positions of the messenger, tRNA and nascent peptide. Carry the messenger through the cleft at the small subunit and let the growing protein emerge from the large one.
- **Action.** This is [translation](https://pdb101.rcsb.org/motm/10). Ribosomes travel along mRNA from 5′ to 3′ and add residues to the C terminus of the protein. Show the free N terminus emerging first. Connect a few copies of the same ribosome along a single curved message. The arrangement and exposed extensions are illustrative. Give the group one gentle motion and keep the subunits together.
- **Beside the track.** Show an L-shaped transfer RNA, a small folded chain and the two lobes of a distant ribosome in silhouette. Reserve the bright yellow strands for actual RNA. Keep the decorations far enough out that drivers cannot confuse them with pickups.
- **Road and sound.** Lay petrol-green paving with mint and coral edging. Give the lamps paired lobes and the gate a sequence of three-inlay clusters. A syncopated breakbeat plays against short three-note mallet figures, with a much lower answer in the bass.

### Starting values for the theme

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.63 | `0x174c46` | `0x25565b` | `[2.2, 1.52, 0.49]` | `#fff6b8` | `#c3ffc0` | `#77e1b5` |

Use seed 113 and a portrait focus of 0.71. The [model baker](../../tools/bake_polysome.py) extracts the subunits and traces from 9R9O. The [scenery](../../public/environments/polysome-passage.js) places three copies along the message. Compare the [panorama](../../public/assets/polysome-passage.webp) and [bare paving](../../public/assets/polysome-passage-road.webp) with the in-game frame above. [Reading Frame](../../public/scores/polysome-passage.js) sets the mallet breaks at 156 BPM.

In **Overdrive**, *Frameshift* reverses the exchange. A low synth calls in groups of three and the mallets reply between the hardbass hits at 164 BPM.

## Moving ribosomes and lysozymes

The [model renderer](../../public/ribosome.js) uses the same subunit coordinates and colors on both sizes of ribosome. The gold messenger moves past the small subunit in triplets. One new bead moves out of the large subunit for each triplet. The exposed chain winds behind the subunit to hide the loop. The speed, bead spacing and exposed path are illustrative.

The [race artwork](../../public/polysome-art.js) uses the [1LYZ](https://www.rcsb.org/structure/1LYZ) backbone from Lysozyme Sprint for the pink targets. Each hovering machine releases a new target every nine seconds. Targets take 1.64 seconds to descend and drift across the sheet at half their original speed. The host resolves direct shots and collisions against the same [moving positions](../../public/polysome.js) as the renderer.

One continuous gold mRNA winds along each raised crest. Inside the helix, a closed mRNA loop circles the cylinder at each alanine. Two ribosomes follow each loop at the same speed, always half a turn apart. The strands rise into the channel of each passing ribosome.

Run `npm start -- --local --variants` and follow **Polysome Passage** for the interactive comparison. Coral Reef is the current race palette.

![Coral Reef, Blue Opal and Pearl Bloom](../../theme_preview/polysome/comparison.jpg)

## Check in a race

- Read the two subunits, the message and the new peptide as three different things on the first straight. Keep a second ribosome in view when the camera rolls.
- In a portrait crop, keep a large silhouette clear of the countdown and preserve contrast against the green. Leave both the flyover caption and the checkered banner readable.
