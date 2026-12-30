# 14 · Shadow of M87

Distances below use the mean spacing between residues on Lysozyme Sprint.

**`shadow-of-m87` · Space · Black hole** · [Shared art direction and integration](README.md)

The road has gone dark. The only light comes from a thick, uneven ring of orange fire around an immense shadow. A broken instrument hangs in the darkness across from it.

![Pectate Spiral in Shadow of M87](../../theme_preview/course-sets/shadow-of-m87.jpg)

## Distant painting

Use the [Event Horizon Telescope image of M87*](https://www.eso.org/public/images/eso1907a/) as a reference for the asymmetry and the darkness of the centre. The image maps radio emission to colour. Give the thick lower arc most of the light. The dark depression is the black hole’s shadow. Paint an original interpretation.

> Create a very wide 2.4:1 full-bleed, opaque, hand-painted panorama for a fantasy racing game in deep space. The unmistakable sight is a giant black hole inspired by the Event Horizon Telescope radio image of M87*. Its center is at 69 percent from left and 32 percent from top of the full panorama. Show ONE heavy irregular bright burnt orange and tangerine torus around a nearly black round central shadow. Outer diameter about 51 percent of the picture HEIGHT. The torus is very THICK, smoky, turbulent and slightly blurred, much brighter on the lower half where the orange plasma gathers in two molten knots. The upper half is a dim smouldering red. Dark-to-bright painted swirls in the torus. It has no sharp rim. Almost the rest of the entire painting is black with a hint of aubergine. Very sparse faint orange dust and a few thin curling brush marks stretching to the far left suggest gravity drawing material toward the ring. A few faint distant stars. Heavy shadows. Chunky limited gouache shapes like a lovingly painted storybook backdrop of an early 2000s console fantasy racer. Keep the center and lower third nearly black for game objects. No horizontal disk across the hole, beams, lens flare, spikes, planets, eclipses, landscapes, horizon line, ships, roads, graphics, foreground, characters, words, borders or logos.

## Build the layers

- **Color and light.** Nearly black plum `#0e0710`, charcoal iron `#28202a`, rust `#78210e`, tangerine `#ff7828` and small knots of hot amber `#ffbd50`. Keep the shadow empty. Resist filling the left half with stars.
- **Far scenery.** Hang a fractured radio telescope on the left. Shape a concave segmented dish, a feed held out on three narrow struts and a torn-away sector. Let orange light catch the edges. Group two progressively smaller receivers along the lower edge so the empty space around the ring feels enormous.
- **Beside the track.** Pass radio horns, sections of a reflector and charred instrument housings. Give each a few copper struts to catch the light. Keep the tallest points away from the road.
- **Motion.** Let one broken reflector section tumble very slowly. Leave the painting still. Preserve the black centre during rolls and avoid a bright pulse near a bend.
- **Road and sound.** Use dark brushed basalt with copper seams, apricot lamps and orange edge lights that stay visible on black. A heavy half-time kick and a low descending bass figure should leave room for the engine. Let the drums double briefly before a drop back into shadow.

### Race lighting and gravity

| `focus` | `farFog` | `fog` | `spill` | `wick` | `halo` | `enamel` |
| --- | --- | --- | --- | --- | --- | --- |
| 0.42 | `0x000000` | `0x000000` | `[8.6, 1.42, 0.26]` | `#fff2bf` | `#ff903b` | `#ffa34d` |

Use 80% paving brightness and 80% viewing depth. The lamps spill amber across the edges. Keep the center of the distant shadow black as the two hot knots glow. The [live comparison](../../theme_preview/m87/index.html) runs through `npm start -- --local --variants`. Combine Ember, Lens or Jets with any of the three [singularities](../../public/m87-art.js).

1. **Orbit** shows a thin orange disk edge-on. Its far side bends above the black center and reappears as a smaller arc below. The left side glows brightest.
2. **Flare** is the race default. The disk tilts down to the right, revealing gold filaments in the hot gas. Its plasma, sparks and reflection use 80% of the original light intensity.
3. **Rift** tilts a thinner, redder disk the other way. A fine ring outlines the larger shadow.

Only the spherical core is solid black. Beveled ribbons of plasma orbit it at different speeds, with the innermost ribbons moving fastest. Leave gaps between the outer strands and spill amber light onto the road below. The disk tips extend beyond the capture radius. A ship can pass through that light and escape the pull.

Select **3D view** in the comparison and drag around a parked singularity. Check that the near edge crosses the core, the far edge disappears behind it and the lower arc clears the road. Press **Esc** to return to the chase camera.

Adaptin Arc has 51 black holes, Pectate Spiral has 42 and Transferrin Twin has 13 per lap. The game places extra holes in open stretches of β-sheet, keeping at least 1.85 residues between centers and leaving slide jumps clear.

Each [field](../../public/m87.js) reaches 1.96 residues. The outer pull stays weak and adds to neighboring fields. The pull grows strongest close to the center. A hull that passes within 0.074 residues of the center spirals inward. The [suction sound](../../public/assets/effects/m87-infall.mp3) drops in pitch and cuts off as the ship disappears. The ship reappears in a safe lane after the same 1.82 seconds as a mega hit. Races run at normal speed while [`tidalClock`](../../public/themes.js) is off. The comparison still lets you change speed by hand.

Use seed 114. The portrait crop starts at `portraitFocus: 0.73` and `portraitHeight: 0.37` to fit the lower arc between the mirror and the road. Compare the [panorama](../../public/assets/shadow-of-m87.webp), [bare paving](../../public/assets/shadow-of-m87-road.webp) and [radio telescope geometry](../../public/environments/shadow-of-m87.js) with the in-game frame above. [Redshift](../../public/scores/shadow-of-m87.js) puts a half-time bass line against a 148 BPM pulse.

In **Overdrive**, *Last Transmission* tightens the descent into a one-bar distress call. A second kick shadows the bass before the drums break into double time at 157 BPM.

## Check in a race

- Compare with Midnight Transit. Its fine golden eclipse rim should be easy to tell apart from the broad, mottled orange plasma here. Keep the bottom arc bright in the phone crop.
- On a red cylinder, keep the gold pad, exit lane and proline stripes distinct against the orange light. Check that the shadow stays clear of the minimap and the finish gate.
