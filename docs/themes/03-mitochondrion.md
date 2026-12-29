# 03 · Mitochondrion

[Open the offline art gallery](../../theme_preview/mitochondrion/index.html) or watch [the opening](../../theme_preview/mitochondrion/intro.mp4), [a turn of the motor](../../theme_preview/mitochondrion/synthase.mp4) and [the race](../../theme_preview/mitochondrion/race.mp4). All three clips use the game renderer. The race uses a test driver. The other two isolate the opening flyover and the background animation.

![ATP streaking over the first β-sheet](../../theme_preview/mitochondrion/crossing.jpg)

## Inside the matrix

Two cutaways through the folded inner membrane frame the road. Each has a pair of rows of lipid heads and a synthase with its catalytic head projecting into the matrix. The [enzyme baker](../../tools/bake_synthase.py) uses the bovine mitochondrial [6ZPO structure](https://www.rcsb.org/structure/6ZPO) for the surfaces and the bound ADP coordinates for the three β pockets. The animated enzyme omits the inhibitor IF1. The opening cartoon includes the deposited protein chains.

- The gold central stalk and turquoise c-ring rotate together. The purple peripheral stalk holds the blue and coral head still. The [synthesis direction](https://pmc.ncbi.nlm.nih.gov/articles/PMC8762653/) is counterclockwise from the matrix side.
- Pale green ADP and orange inorganic phosphate enter one of the three catalytic sites. Each site passes through binding, tight binding and release. A different site releases one ATP on the same [120° step](https://pmc.ncbi.nlm.nih.gov/articles/PMC7923604/). The three sites take turns, producing three ATP per revolution.
- The [animation](../../public/environments/mitochondrion.js) slows the rotation and enlarges the substrates. Each turn takes 4.92 seconds. It illustrates the catalytic cycle without simulating proton flow, conformational changes or diffusion. ADP, phosphate and ATP use the [same molecular drawing code](../../public/molecule-art.js) as the road pickups.
- Streaks above the kart are scenery. In a shower the ATP falls into ordinary pickup lanes. Each driver sees it drop on approach. Lane positions, collection, boosts and respawns use the shared race state.

## Orbit Cup · second heat

| Set | Protein | ATP placements with rain | Same road without rain |
| --- | --- | ---: | ---: |
| Standard | [ATP synthase β, 6ZPO chain D](https://www.rcsb.org/structure/6ZPO) | 38 | 11 |
| Wild folds | [ADP/ATP carrier, 1OKC chain A](https://www.rcsb.org/structure/1OKC) | 16 | 7 |
| Disulfides | [Cytochrome c oxidase, 1OCC chain H](https://www.rcsb.org/structure/1OCC) | 4 per lap | 1 per lap |

The game skips 30% of eligible showers, rounded to the nearest whole row per track. These counts include every lane on the default tracks. Three ATP across the road offer three paths to a boost. See [the course library](../circuits.md) for trace ranges and rebuild commands.

## Artwork

The built-in image_gen tool generated four opaque paintings from scratch. The sky is 1942 × 809 and each tile is 512 × 512. The 3D models, lighting, particles, road, karts and lettering come from the game. The following are the final prompts.

### [Matrix panorama](../../public/assets/mitochondrion.webp)

> Paint an original cinematic, very wide 2.4:1 panorama for a kart game's background. Inside the matrix of a mitochondrion on the molecular scale, deep violet and indigo fluid. The cristae of the inner membrane form receding layers of gigantic rounded, fluted, softly undulating folded sheets curling in from the upper left and right edges. A few rows of tiny paired knob-shaped proteins on the luminous curved crests. Luscious plum shadows, narrow translucent raspberry and apricot rim light on the membranes, a shaft of diffuse lilac light filtering through the deep central violet haze. A handful of suspended specks of gold. Large expressive gouache brushwork, painted retro 3D adventure game art with softly faceted shapes, magical depth, rich color but a quiet, relatively dark, low contrast background. The entire middle half must be mostly empty dusky purple haze for the real 3D game models to appear against. Edge-to-edge immersive interior, only distant scenery. No outside view of a mitochondrion, no foreground, no road, no floor, no horizon line, no characters, no molecules floating in front, no text, no icons, no diagram, no border.

### [Membrane paving](../../public/assets/mitochondrion-road.webp)

> A single opaque square 1:1 tileable seamless game texture, straight down orthographic albedo, absolutely flat light from edge to edge, no vignette. Handcrafted early 2000s adventure game with chunky gouache shading and crisp soft bevels. Dark midnight aubergine and blue-violet biological membrane paving. Closely packed rounded irregular phospholipid head tiles like soft hexagonal cobblestones edged by deep dark violet seams. Occasional groups of three brighter mauve pebbles, delicate curved thin rose gold slivers embedded between a few stones. About ten stones across. Predominantly dark, average color #433558. The pattern fills the entire square and tiles seamlessly in both axes. Medium sized details, restrained contrast. No lighting gradient, road, scenery, lettering, smileys, logos, arrows, borders, frame or watermark.

### [Disulfide bridge](../../public/assets/bridges/mitochondrion.webp)

> A single opaque square 1:1 tileable seamless game texture, straight down orthographic albedo, absolutely flat light from edge to edge, no vignette. Handcrafted early 2000s adventure game with chunky gouache shading and crisp soft bevels. Deep plum metallic inlaid enamel, overlapping trios of violet petals encircling dark turquoise cores like the three-fold rotational symmetry of ATP synthase rotors. Thin rose gold rings and a few tiny raspberry-red dots at their edges. Rich mid dark tones, varied scale circular pattern of interlocking floral gears. The pattern fills the entire square and tiles seamlessly in both axes. Medium sized details, restrained contrast. No lighting gradient, road, scenery, lettering, smileys, logos, arrows, borders, frame or watermark.

### [Ragged helix](../../public/assets/variants/mitochondrion.webp)

> A single opaque square 1:1 tileable seamless game texture, straight down orthographic albedo, absolutely flat light from edge to edge, no vignette. Handcrafted early 2000s adventure game with chunky gouache shading and crisp soft bevels. Inside of a mitochondrion. Very dark navy and oxblood red nacre pavers. Deep wine red and subdued amethyst ribbons form a scalloped cross section through crinkled membrane folds. Tiny dull raspberry bead inlays follow the folds in pairs on charcoal navy. Keep this dark surface low contrast and quiet. The pattern fills the entire square and tiles seamlessly in both axes. Medium sized details, restrained contrast. No lighting gradient, road, scenery, lettering, smileys, logos, arrows, borders, frame or watermark.
