# Environment art

Each of the 16 environments has an original opaque panorama, a square paving texture, a disulfide bridge deck and a special surface. All 64 are local WebP files. The first 14 pairs were generated from scratch with the built-in `image_gen` tool. The two newest briefs came with their own paintings and tiles. The game renders the lettering, scenery models, roadway geometry, karts, engine effects and interface separately.

The [Mitochondrion art notes](themes/03-mitochondrion.md) cover the four new paintings, rotating synthases and ATP rain that replaced Silent Belt. [Compare the current themes](../theme_preview/mitochondrion/index.html) on the same stretch of road. The original prompt lists below retain Silent Belt for the archived gallery.

See the [race environment guide](themes/README.md) for the fourteen numbered briefs, road integration, score format and comparison shots. The [gallery review](themes/review.md) and [soundtrack notes](themes/soundtrack.md) give the theme IDs and measurements.

## β-slides and ragged helices

The [race lineup](../theme_preview/variants/index.html#lineup) pairs each sky with its own 512 × 512 WebP in [public/assets/variants](../public/assets/variants). The textures use a darker, quieter palette so the open edges, prizes and rising spikes stand out. The [prompt set](../theme_preview/variants/PROMPTS.md) includes the three comparison themes, their night treatments and the remaining thirteen tiles.

The `element` field in [themes.js](../public/themes.js) selects one family. [track-elements.js](../public/track-elements.js) calculates cut profiles, crest stations, pickups and collision surfaces. [element-art.js](../public/element-art.js) uses those stations to build the actual paving, underside, fractured rims, warning collars and moving spikes. [slide-traces.js](../public/slide-traces.js) anchors twin strips to the road behind each grounded kart. The local [track trials](../theme_preview/variants/README.md) render the same meshes.

## Disulfide bridge decks

Each environment has its own 512 × 512 WebP deck in `public/assets/bridges/`. The bridge mesh reads the tile for the current theme, including when a player changes the scenery on an imported track. The cables, sulfur spheres, illuminated edges and gate are geometry.

These 16 tiles were generated from scratch with the built-in `image_gen` tool. For the exact prompt for each tile, join the following opening, its motif in the table and the closing paragraph with single spaces. Each output was encoded as WebP with `cwebp -resize 512 512 -q 81 -m 6`.

Use case: stylized-concept. A game-ready square 1:1 seamless repeatable floor texture map for the deck of a fantasy hover-racing bridge. Single flat opaque surface, straight down orthographic, edge-to-edge without perspective.

| File | Motif |
| --- | --- |
| `moonlit-valley.webp` | Moonlit Valley. Deep cobalt slate slabs, paired interwoven brass crescents and golden stars set in flush walnut planks, with narrow teal enamel seams. |
| `glass-tide.webp` | Glass Tide. Translucent sapphire sea ice mosaic, large cut shards and layered frosted turquoise wave fans joined with copper, a few pale peach reflections. |
| `winter-observatory.webp` | Winter Observatory. Frosted steel-blue tiles engraved with fine circular astrolabe arcs, very small inlaid eight-pointed silver stars and icy mint facets. |
| `caldera-of-bells.webp` | Lava Caldera. Charred, cool black basalt pavers jointed with molten tangerine veins and angular hammered bronze bands, lava glow inside cracks only. |
| `vesper-station.webp` | Vesper Station. Indigo orbital dock armor, copper trapezoid panels with clipped corners, small antique white recessed rivets and amber solar cells. |
| `silent-belt.webp` | Silent Belt. Ochre meteorite iron slabs, darker slate regolith flecks and round shallow impact pits, brushed brass cross plates, weathered terracotta. |
| `midnight-transit.webp` | Midnight Transit. Dark aubergine lacquer tiles, overlapping eclipsed purple discs edged with fine brass coronas, magenta and tiny rose-gold star points. |
| `crown-of-storms.webp` | Crown of Storms. Mulberry and storm blue ceramic inlaid with stylish swirling cloud curls and pale cyan traces of lightning, fine white gold outlines. |
| `nuclear-tides.webp` | Nuclear Tides. Periwinkle and dark indigo translucent membrane panels, octagonal iris pores studded with small lilac beads and floating golden threads embedded in glass. |
| `golgi-narrows.webp` | Golgi Narrows. Bottle green enamel surface of overlapping rounded jade and turquoise scales with parallel coral-pink folded ribbons and tiny honey orbs set into brass. |
| `crista-cathedral.webp` | Crista Cathedral. Layered undulating copper pleats, deeply shaded teal folds, inset mint pearls along gilded ridges, like finely pleated cloisonne. |
| `polymerase-drift.webp` | Polymerase Drift. Deep petrol blue and oxidized copper plates with paired braided pale turquoise and brass double helices running vertically, dusty rose short crosspieces. |
| `orchid-flood.webp` | Orchid Flood. Dark jade leaf ceramic tilework with inlaid pale rose orchid petals and curving gold vines, tiny opal dew drops. |
| `polysome-passage.webp` | Polysome Passage. Deep malachite mosaic with branching meandering mint chains of softly rounded mismatched coral and moss-green bead pairs, sunken bronze outlines. |
| `shadow-of-m87.webp` | Shadow of M87. Almost black gunmetal violet tiles carved with elliptical ember rings, fiery orange and copper orbital eddies, sparse copper sparks. |
| `last-spectrum.webp` | Last Spectrum. Faceted midnight prism glass with seven thin continuous jewel-colored ribbons running vertically in rainbow order, interrupted by offset black crystal diamonds with amber edging. |

Make a lovely handcrafted early-2000s console game tile, bold geometric pattern with medium sized details, crisp beveled inlay, chunky hand painted gouache shading, softly worn edges. Repeat motifs across the surface. Keep the middle slightly quieter to read a kart on it. Flat even diffuse light, rich mid-dark values with selective bright accents, no global gradient, no vignette. Seamless tile across both axes. No illustration of an actual bridge, vehicles, scenery, side rails, obstacles, arrows, typography, logos, frames, or borders.

## Moonlit valley

`public/assets/dusk.webp`

Create a very wide 2.4:1 landscape matte painting for the distant sky layer of an original early-2000s console fantasy racing game. A vast moonlit valley above a sea of luminous blue mist. Deep midnight indigo sky with sparse tiny stars and a few arcing streaks of stylized windblown cloud, a single softly glowing ivory crescent moon in the upper right third, a narrow ribbon of peach and mauve afterglow low on the horizon. Layered silhouettes of slender irregular cliffs and conifers fading into petrol teal haze. Far away on the right, a high cluster of crooked tower ruins with pinprick amber windows, tiny arched bridges spanning chasms and thin blue waterfalls vanishing into the mist. A few rocky floating islands crowned in trees. Enchanting yet mysterious, a sense of altitude and adventure. Broad graphic shapes, stylized chunky hand-painted gouache brushwork, restrained detail, beautiful value separation like a vintage game skybox. Open center with the horizon at 58 percent down. All scenery is distant and hazy, no foreground elements, no black framing or borders. Full bleed. No text, interface, characters, vehicles, racetrack, roads, or recognizable franchise elements.

## Winter observatory

`public/assets/aurora.webp`

Create a very wide 2.4:1 landscape matte painting for the distant sky layer of an original early-2000s console fantasy racing game. The second course is a midnight observatory above a snowbound mountain pass. A dark star-studded indigo sky with flowing ribbons of turquoise-green aurora, and faint violet glow over the peaks. Distant layered silhouettes of fantastical jagged snow-capped alpine spires and pine forests receding into blue-green mist. On a distant rocky summit on the left third of the image, the dark silhouette of a fantastical mountain observatory distinguished by a dome with a web of huge tilted rings, a warm glow from a few tiny windows, thin arched viaducts link the surrounding mountains. A few rocky floating islands crowned in trees. Enchanting yet mysterious, a sense of altitude and adventure. Broad graphic shapes, stylized chunky hand-painted gouache brushwork, restrained detail, beautiful value separation like a vintage game skybox. Open center with the horizon at 58 percent down. All scenery is distant and hazy, no foreground elements, no black framing or borders. Full bleed. No text, interface, characters, vehicles, racetrack, roads, or recognizable franchise elements.

## Paving

`public/assets/slate.webp`

Create a seamless tileable, square diffuse texture for a road in an original early-2000s console fantasy racing game. Orthographic plan view straight down onto worn blue slate paving stones of an ancient sky bridge. Large broad almost rectangular beveled flagstones in five or six staggered horizontal rows of irregular lengths, edges chipped and rounded. Deep desaturated blue-gray with a hint of teal, very low contrast. Small hand-painted pale blue edge highlights, soft dark thin seams, blocky brush marks, a few hairline cracks and little triangular chips. Chunky stylized hand painted gouache like a classic low-poly adventure game texture, a consistent mid-to-dark value across the entire image. It must tile in both directions. Soft flat ambient light, no cast shadows, no perspective, no vignette. Fill the image with uninterrupted stone paving. No border, moss, grass, slabs standing up, water, lines down the road, arrows, icons, writing, illustrations, emblems or symbols.

## Race panoramas

The generation prompt for each numbered panorama is the block quote in its [brief](themes/README.md), followed by any additional sentence group given here. The finished files are 1942 × 809 sRGB images in `public/assets/<id>.webp`. A separate edit uses the generated panorama as its starting point.

- [01 · Glass Tide](themes/01-glass-tide.md)
- [02 · Vesper Station](themes/02-vesper-station.md)
- [03 · Mitochondrion](themes/03-mitochondrion.md) · [Archived Silent Belt](themes/03-silent-belt.md)
  - **Edit.** Keep the exact composition, format, soft opaque gouache brushwork, amount of empty space, both interlocking broken asteroid silhouettes and every rock in place. Change only the palette of the atmosphere. Replace the blue sky with a very dark warm charcoal sky grading into a broad band of burnt sienna, dim rusty red ochre dust across the low horizon and a deep smoky aubergine shadow below it. A quiet slanted wisp of muted copper high on the far left. Preserve the cold slate-blue shadow faces of the asteroids, their pale sand edge light and the sharp negative space between them. Match the darkness of the original painting. No fire, clouds of sparks or bright stars. Full bleed 2.4:1 panorama, no border or text.
- [04 · Crown of Storms](themes/04-crown-of-storms.md). Make the main sky color a dark rich mulberry purple with dusky copper and dusty rose, distinctly redder than a blue night sky. Keep light muted and directional, and the storm eye and three hooks clear at thumbnail size.
- [05 · Midnight Transit](themes/05-midnight-transit.md). Give the sky a deep velvety purple-plum color, with a thin glow of old rose. The disk is medium-small, just one third of the picture HEIGHT across, and placed above the horizon high on the right, well clear of the picture edges.
- [06 · Lava Caldera](themes/06-caldera-of-bells.md)
- [07 · Orchid Flood](themes/07-orchid-flood.md). Keep the flower visually striking but at a distance, centered at 74 percent across, its blossom about one quarter of the picture height. Let only the very tip of its old conical stone tower emerge from deep water. Blue and petrol teal woodland, very little bright green.
- [08 · Crista Cathedral](themes/08-crista-cathedral.md). Imagine smooth curling ribbons with rounded U-turns of gently varying thickness. Keep the lobes voluminous and plain, the dark vault behind them is the same material. A lyrical soft amber glow across the rounded tips. Give the tract of open blue in the middle a mysterious great depth beneath a dark ceiling.
- [09 · Nuclear Tides](themes/09-nuclear-tides.md). Make this feel submerged and dim, a huge cavern of soft matter. The nucleolus should have lobed clumps breaking its irregular outline, covered by overlapping daubs of purple pigment. Chromatin fibers have alternating tight crimp and loose, rope-like scallops, never simple tubes. No stars, planets, ports, beams of electricity, DNA helixes, or floating dots. Keep the left light well above the visual center of the image.
  - **Edit.** Revise the original illustration in this image. Maintain the wide 2.4:1 panorama including edges, chunky hand-painted gouache, microscopic interior and uneven brushwork. Give it a much stronger sense of three-dimensional depth, with deep midnight navy shadows and luminous periwinkle BLUE liquid in the depths. Pull back somewhat so the lumpy mass on the right is further back and completely visible, not cut off by the top, still very irregular, plum-burgundy with pale warm salmon light grazing a few upper edges, a few shadows under the lobes. Retain the loose looping chromatin coils, but use a muted dusty lilac color. Have a long soft shaft of pale silvery light fall diagonally inward from the SECOND pore on the left, around 29% across, instead of from the far left pore. Let those light rays run behind a coil and catch the edge with a few bright oyster highlights. Give me a somber luminous underwater feeling. Keep the center open. No noise, freestanding particles, stars, bubbles, roads or letters.
- [10 · Golgi Narrows](themes/10-golgi-narrows.md). The five flattened sacs are broad, long and visibly distinct from one another like a stack of curved, slightly inflated plates, almost touching, each with a remarkably thin middle and a pair of swollen bulbous ends that turn up. Give each a softly illuminated thin rim. The large pear-shaped bud is the main landmark, projecting into empty space at upper left, its narrow stem connected directly to the topmost sac. No detachment. Rich dark forest green depths with dappled mint and aquamarine light in the fluid and subdued salmon pink and apricot accents. Mysterious, dark and atmospheric.
- [11 · Last Spectrum](themes/11-last-spectrum.md). Dreadful but gorgeous. Compose an enormous fractured U-shaped phenomenon of pure pigment in dark air, an inverted arc lifting away into the upper LEFT and upper RIGHT corners. The broken gap is off center on the RIGHT. The ominous negative space and teeth cut into the bands themselves. Keep the lower half entirely moody night blue clouds and darkness, no ground or paths. Rich colors on the rainbow occupy under one fifth of the painting, each color is a broad, solid brush shape with zero neon glare.
- [12 · Polymerase Drift](themes/12-polymerase-drift.md)
- [13 · Polysome Passage](themes/13-polysome-passage.md)
- [14 · Shadow of M87](themes/14-shadow-of-m87.md)

## Road tiles

The original valley uses the slate above. For the next 13 tiles, join the following opening, material description and closing paragraph with single spaces. Each 512 × 512 tile lives next to the sky at `public/assets/<id>-road.webp`. Winter Observatory uses this convention for its paving and keeps `aurora.webp` for the sky.

**Opening**

> Create a seamless tileable square diffuse texture for a road in an original early-2000s console fantasy racing game. Orthographic plan view straight down.

**Materials**

- `winter-observatory` — A groomed midnight snowfield compressed to firm packed snow, seen under deep soft periwinkle moonlight. Broad windswept powder drifts curl into a few flowing wavelets, fine long nearly vertical parallel grooves from grooming softly disappear beneath the snow and reappear, four or five grooves across. One or two small worn patches with scuffed blue underneath. Hand-painted alpine powder, hushed muted dusty blue-lavender in shadow, a few soft cool medium-blue ridges. Keep the snow dark and subtle under night lighting. No cracks, bricks, footprints, crystals, tire tracks or white patches.
- `glass-tide` — Thick blue sea ice. A mosaic of enormous irregular polygonal frozen plates separated by thin branching cracks in dark petrol blue. Three or four plates across. Cloudy submerged veins, translucent overlapping triangular planes below the surface, occasional chipped triangular facets. A few muted pale blue fracture lines that fork and fade. A rich blue between marine blue and faded turquoise, limited light blue edges, no white, no glow, no water between the plates.
- `vesper-station` — The worn deck of an antique orbital harbor. Broad indigo slate-blue metal hull panels with chamfered corners, interlocking art deco stepped joints and a few thin muted bronze inlays. Short dark inset vents, small flat brass rivets confined to a few corners. Two and a half panels across, three panels tall, staggered sizes. Worn blued iron faces in a uniform dark blue gray, softly reflecting deep navy. A few chips exposing metal. No lamps, grids, windows, pipes, grates or hazard stripes. Restrained handcrafted retrofuturism.
- `silent-belt` — An ancient iron asteroid worn flat by impacts. Dark gray charcoal with a touch of muted violet. Mostly smooth and dusty from afar. Two shallow, uneven, widely separated oval impact basins, weathered low beveled rims with broad softened shadows and flat floors, several much smaller irregular pockmarks, and sparse oblique rusty mineral streaks. Keep the shapes subtle and broken. A few dark flinty angular faces polished into the same flat surface. No round rings, cracks across the entire tile, glow, masonry or constructed detail.
- `crown-of-storms` — A smooth surface of marbled storm clouds, like flowing blue-gray enamel. Four long, beautifully sweeping broad ribbons of dusky blue, very muted mauve and storm slate bend into elegant curled tips like wind ripples. One slender brushed stripe of subdued old copper follows a curling edge. The windblown pattern climbs diagonally from lower left to upper right. Use flat, flowing shapes of closely related value, painterly swirls, no sky or horizon, no rocks or flagstones and no bright highlights.
- `midnight-transit` — Deep indigo marble inlaid with massive interlocking fans of scalloped wedge-shaped stone, like the paving in the court of an ancient sundial. Two large fan arcs across, with eight tapered voussoir stones per fan. Fine, very restrained old muted rose-bronze inlay lines only on some arcs. Polished midnight stone flecked with subtle violet and cloudy blue. Worn in places, shallow chips, whisper-thin veins. Avoid yellow, white, numerals, sun or moon symbols and full circles.
- `caldera-of-bells` — Stepping stones made from the sheared tops of columnar basalt in a volcanic foundry. An interlocking field of softened, imperfect hexagons in dark muted blue charcoal, about four across and five tall. Narrow dark red-brown channels. Here and there a few short hairline segments of dull ember orange in a seam between two hexagons, reflecting heat from far below. Keep the warm marks sparse and dark. Ashen chipped edges and subtle broad mineral facets on the face of each stone. No molten pools or flames.
- `orchid-flood` — Weathered midnight teal wooden planks of a very old flooded mangrove causeway with beautiful blue-green grain. A regular parquet weave of thick short flat boards laid in a herringbone pattern, very faint bleached grain and a few small square wooden pegs sunk flush. The herringbone fills the square on a medium scale, about 6 or 7 boards along each edge. No moss, foliage or litter.
- `crista-cathedral` — Stylized folded microscopic membrane. Five or six parallel meandering midnight-blue and desaturated steel-blue folds extend continuously from TOP TO BOTTOM, like a softly rippling corrugated surface seen straight down. A smooth rounded ridge on each, one subtle short darker crease here and there and a razor thin line of muted copper patina in the crease. Subtle facets. Avoid straight lines and avoid tiny repeating crossbands. Quiet deep indigo-blue overall, very little copper. No cells, holes, circles or buildings.
- `nuclear-tides` — A dark midnight periwinkle surface made of broad flattened silvery-blue fibers loosely interlaced like an ancient Celtic basket weave in curving lengths, elegant diagonal plaits of matte blue-violet threads all the same value. Large shapes, four to six crossings across the square, each crossover about an eighth of the width of the image. Woven from groups of two or three flat strands of fibers side-by-side, sharp scalloped edges. No frame or decorations. Thin dark shadows underneath the crossings. Abstract and organic, made of blue gray chromatin fibers.
- `golgi-narrows` — A continuous surface of soft stylized overlapping membrane sacs. Deep teal blue, muted waxy sea green, a few very subtle dull salmon edge lights. A repeating arrangement like fish scales but each scale a wide flattened irregular oblong, roughly 3 times as wide as tall, with a plump swollen rim. Five staggered rows of unevenly sized pillowy overlapping scales across the square. Very thin, restrained cool edge light and dark cyan recessed lower edge. Keep it dark teal and subtle. No creatures, decorative ornaments or bubbles.
- `last-spectrum` — A mosaic of sharp, dark blue-black crystalline slate shards fitted tightly together, long triangular cut planes slanted in many directions. Cold midnight blue, blue-grey and smoky indigo facets, muted peacock and plum tint across a few fragments. A few edges have a hairline thin dull iridescent bevel. Mostly dark blue-grey slate. About 25 large long angular shards of different sizes meeting with no gaps, a weathered, dangerous look. No glow, no stars, no bright colors or gradients.
- `polymerase-drift` — Pattern of interlocking slate-blue and blue-black tiles. They come in pairs of different length, elongated across the picture, with a notched joint in the middle, inspired by complementary shapes of base pairs. Continuous surface made of irregular hand-cut oblong slabs of dark cobalt slate meeting in tongue-and-groove joints. A few faint fine seams of old muted tarnished brass, tiny dull blue glints. Four to six horizontal rows of tiles. No letters, no traces, no DNA illustrations, no actual molecules.

**Closing**

> Broad hand-painted opaque gouache shapes like a classic low-poly adventure game texture, soft dark thin seams, blocky brush marks, a few precise small edge highlights. Keep the contrast LOW so a racing kart and its shadow can be seen clearly. Consistent mid-to-dark value from edge to edge, flat diffuse light. No cast shadows, perspective, glossy specular spots, photorealism or vignette. Seamless across both axes. Fill the image with uninterrupted material. No border, plants, debris, vehicles, lane markings, arrows, icons, writing, illustrations, emblems or symbols.

The two later tiles use [dark green blocks](../public/assets/polysome-passage-road.webp) under mint and coral curbs and [brushed basalt](../public/assets/shadow-of-m87-road.webp) with copper joints and a line of amber light below the cyan edge.

## Polysome Passage models

The [9R9O structure](https://www.rcsb.org/structure/9R9O) supplies both ribosome subunits and the bound traces. The [baker](../tools/bake_polysome.py) orients the two shells, 7 messenger RNA phosphates, 76 transfer RNA phosphates and 17 nascent peptide Cα positions together. It omits the separate Ssb1 chaperone. The two shells total 5,200 triangles. Each vertex stores the fraction of local density contributed by ribosomal RNA. Coral Reef colors facets dominated by rRNA teal and those dominated by protein peach, even on the simplified riders. The [scene](../public/environments/polysome-passage.js) connects three copies along one curved messenger. The connecting spans, spacing and progressively longer free N termini are illustrative.

Set `PDB_DIR` to the directory containing the downloaded coordinate file. The game loads the 57,246-byte `ribosome.bin` only for this environment. To rebuild it from [9R9O.cif.gz](https://files.rcsb.org/download/9R9O.cif.gz), use the same Python packages listed for Polymerase Drift below. An uncompressed mmCIF also works.

```sh
python tools/bake_polysome.py --source "$PDB_DIR/9R9O.cif.gz" --output public/assets --overwrite
```

## Shadow of M87 models

The [radio dishes](../public/environments/shadow-of-m87.js) use segmented parabolic reflectors. A torn section exposes the ribs of the largest dish. One fragment turns independently. The [sky](../public/scenery.js) scales about a point one fifth of the way down the screen to keep the ring round and its lower edge visible on narrow phones. The ring is a painting inspired by the radio image.

## Polymerase Drift models

[Human polymerase δ with PCNA, DNA and an incoming nucleotide](https://www.rcsb.org/structure/6TNY) supplies the seven subunit surfaces and bound DNA. The [wwPDB Chemical Component Dictionary](https://www.wwpdb.org/data/ccd) supplies heavy-atom coordinates and bonds for A, C, G and T. [PDB coordinate data terms](https://www.rcsb.org/pages/usage-policy) apply. The [animated fork](../public/environments/replication-fork.js) uses the bound primer to position both copies of the polymerase and clamp around moving DNA. The leading enzyme borrows the shape of polymerase δ. See the [brief](themes/12-polymerase-drift.md) for the eight-second loop and scale choices.

The models ship with the game. To rebuild just these two files, put [6TNY](https://files.rcsb.org/download/6TNY.pdb) in the directory named by `PDB_DIR` as `6tny.pdb` with [DA.cif](https://files.rcsb.org/ligands/download/DA.cif), [DC.cif](https://files.rcsb.org/ligands/download/DC.cif), [DG.cif](https://files.rcsb.org/ligands/download/DG.cif) and [DT.cif](https://files.rcsb.org/ligands/download/DT.cif). The build used NumPy 2.2.6, SciPy 1.15.2, Biopython 1.84, scikit-image 0.25.2 and fast-simplification 0.1.12.

```sh
python tools/bake_polymerase.py --source "$PDB_DIR" --output public/assets --overwrite
```

The baker stages both files before replacing `polymerase.bin` and `bases.js`. [The browser](../public/environments/polymerase-drift.js) fetches the complex only when it builds this environment. No extra software or online connection is needed to race.
