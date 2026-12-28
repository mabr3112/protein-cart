# Preview texture prompts

I used the built-in `image_gen` tool to generate six original materials. Each prompt joins the opening, one material description and the closing with single spaces. Each 512 × 512 texture in `textures/` was encoded with `cwebp -resize 512 512 -q 83 -m 6`. All road geometry, holes, crests, spikes and lighting are rendered in the game.

## Opening

Use case: stylized-concept. A single square seamless repeatable 1:1 diffuse game texture for an original fantasy hover-racing game. Orthographic, straight overhead, a flat opaque material filling the entire frame. This will tile in both directions on a 3D mesh, with the player driving up from the bottom. Match the richly hand-painted textures of a classic colorful early-2000s console racer. Painterly, lightly worn bevels and chunky gouache brush facets, large readable shapes.

## Materials

| Asset | Description |
| --- | --- |
| glass-tide-slide.webp | A slick downhill glaze made of blue-green glacier ice. Overlapping broad long turquoise facets of polished ice, very subtle vertical parallel white skater scratches, occasional pale mint glints along thin long angled fractures. One or two delicate celadon and honey-gold geometric veins trapped beneath the surface. Medium ocean turquoise, glacial skyblue, darker teal. Make the flow run vertically, fast and elegant, like a sheet of frozen falling water. Surface feels extremely smooth. |
| caldera-of-bells-slide.webp | Glossy volcanic glass, long channels running vertically. Columns of smooth elongated interlocking dark wine purple and aubergine basalt hexagons fused by molten spidery orange and yellow-gold rivulets. A touch of violet reflection with vertical slick speed streaks across the rock. Mostly glassy rock and a few very thin luminous cracks of gold for a magical lava slide. Keep it polished, fast, and smooth. |
| orchid-flood-slide.webp | An enchanted slick made of jade lily leaves arranged like very long herringbone planks. Endless overlapping lance-shaped jade and emerald leaves laid flat, pointing along the vertical axis, subtle golden olive ribs and fine blue-green offshoots painted on each. Soft celadon slick vertical highlights and a few small floating peach-pink petal shapes. Rich luminous dark to medium turquoise-jade, with a fast upward flow on a surface slick with dew. |
| glass-tide-ragged.webp | An endless regular masonry of large deep azurite-blue hexagonal scale plates, like armored glacial crystal or blue glass, five or six staggered plates across. Thin pale blue seams between dark blue crystalline plates, a few violet glints, faceted frost-blue chips, subtle Art Deco double-diamond inlays on some plates. A handsome rugged dark sapphire blue pavement, low contrast. |
| caldera-of-bells-ragged.webp | A continuous field of forged red-hot dragon armor paving. Large overlapping arrowhead-shaped iron shingles packed tightly like scales, dark iron oxide red and burgundy enamel, matte soot-purple bevels, a few copper notched corners and tiny gold rivets. Four or five plates across, slight charcoal hammering and occasional thin amber ember cooling lines. Dark burnt red overall with an industrial forge character. |
| orchid-flood-ragged.webp | A tough bramble surface made of overlapping orchid-bark scales, like rows of large gently curved petal-shaped plates. Four or five shingles across. Dark wine, mulberry-purple and deep bruised plum with quiet blue-black grooves, sparse dusty rose edges, thin stylized copper-pink veins branching off-center and occasional small teal-green enameled slivers. A dark rich purple overall, elegant tropical enchanted forest craft. |

## Closing

Keep the pattern at low to medium contrast with clear midtone color and occasional glints. Even diffuse lighting, perfectly tileable across all edges. Keep the seams shallow. No center motif, no separate objects, no isolated panels, no borders, text, letters, UI, arrows, scene, vehicles, holes, spikes, scenery, perspective, gradients across the full tile, vignette or cast shadows. Output just the material itself.

## Night palette for the six trials

I passed the corresponding first-pass tile to the built-in image editor with each prompt below.

### glass-tide-slide

Recolor this square game pavement tile. Keep the same seamless repeating pattern, shapes, density, edges and hand-painted brushwork. Match a darker, tenser, nocturnal fantasy race. Reduce saturation by about 38 percent and lower brightness to a rich mid-dark value without losing the readable detail in the shadows. Use deep glacial blue-green teal with desaturated pale steel-blue facets. Preserve a few highlights on the material. The original image fills the square edge to edge, with identical orthographic framing and flat illumination. No new elements, symbols, text, gradients or cast shadows. Output just the revised seamless texture.

### caldera-of-bells-slide

Recolor this square game pavement tile. Keep the same seamless repeating pattern, shapes, density, edges and hand-painted brushwork. Match a darker, tenser, nocturnal fantasy race. Reduce saturation by about 38 percent and lower brightness to a rich mid-dark value without losing the readable detail in the shadows. Use blackened plum obsidian and hairline ember amber. Preserve a few highlights on the material. The original image fills the square edge to edge, with identical orthographic framing and flat illumination. No new elements, symbols, text, gradients or cast shadows. Output just the revised seamless texture.

### orchid-flood-slide

Recolor this square game pavement tile. Keep the same seamless repeating pattern, shapes, density, edges and hand-painted brushwork. Match a darker, tenser, nocturnal fantasy race. Reduce saturation by about 38 percent and lower brightness to a rich mid-dark value without losing the readable detail in the shadows. Use deep wet forest green with subtle muted jade and sparse dusty rose petals. Preserve a few highlights on the material. The original image fills the square edge to edge, with identical orthographic framing and flat illumination. No new elements, symbols, text, gradients or cast shadows. Output just the revised seamless texture.

### glass-tide-ragged

Recolor this square game pavement tile. Keep the same seamless repeating pattern, shapes, density, edges and hand-painted brushwork. Match a darker, tenser, nocturnal fantasy race. Reduce saturation by about 38 percent and lower brightness to a rich mid-dark value without losing the readable detail in the shadows. Use smoky slate-blue and deep midnight sapphire with pewter bevels. Preserve a few highlights on the material. The original image fills the square edge to edge, with identical orthographic framing and flat illumination. No new elements, symbols, text, gradients or cast shadows. Output just the revised seamless texture.

### caldera-of-bells-ragged

Recolor this square game pavement tile. Keep the same seamless repeating pattern, shapes, density, edges and hand-painted brushwork. Match a darker, tenser, nocturnal fantasy race. Reduce saturation by about 38 percent and lower brightness to a rich mid-dark value without losing the readable detail in the shadows. Use dark iron-red, burnt umber, smoked bronze and just a few ember flecks. Preserve a few highlights on the material. The original image fills the square edge to edge, with identical orthographic framing and flat illumination. No new elements, symbols, text, gradients or cast shadows. Output just the revised seamless texture.

### orchid-flood-ragged

Recolor this square game pavement tile. Keep the same seamless repeating pattern, shapes, density, edges and hand-painted brushwork. Match a darker, tenser, nocturnal fantasy race. Reduce saturation by about 38 percent and lower brightness to a rich mid-dark value without losing the readable detail in the shadows. Use deep blackened berry, smoky plum, with traces of muted rose. Preserve a few highlights on the material. The original image fills the square edge to edge, with identical orthographic framing and flat illumination. No new elements, symbols, text, gradients or cast shadows. Output just the revised seamless texture.

## Other race materials

For each of these 13 original textures in `public/assets/variants/`, the prompt joins the next paragraph, one table entry and the closing paragraph with single spaces.

Use case: stylized-concept. A single square repeatable 1:1 hand-painted pavement diffuse texture for a tense dark fantasy hover kart race on a giant molecular backbone. Perfectly flat, orthographic, straight overhead. The whole square is filled edge-to-edge by ONE continuous tileable material. Keep a low-key night palette with subdued color, mid-dark values, quiet rich pigment and sparse highlights. Chunky angular gouache brushwork with restrained focal detail, as in a beautiful early-2000s console racing game.

| Asset | Description |
| --- | --- |
| moonlit-valley.webp | A ragged helix paved with wide rectangular blue slate blocks in an uneven running bond, four blocks per row. Weathered stone lit by the last moonlight, midnight petrol and slate blue, thin beaten bronze clasps and a few small half-moon shaped erosion marks, pale lichen blue chips. Slight bevels, charcoal seams, winding tiny hairline cracks. |
| winter-observatory.webp | A ragged helix plated in scaled slabs of permafrost. Overlapping hexagonal lozenges of opaque blue-grey arctic ice about six across, inky blue frost caught in the grooves. Sparse desaturated mint rime in a few fractures and a hint of starlight in the glacial lavender facets. Layered, cold and heavy. |
| silent-belt.webp | A ragged helix paved in large, jagged interlocking basalt meteorite plates. A subtly pitted surface of graphite and deep smoke-brown rock, occasional dull rust and tarnished brass veins, a few dark impact pits with warm grey rings, chunky faceted asteroid shale, heavy and battered with chiseled dark bevels. |
| crown-of-storms.webp | A ragged helix made of tightly overlapping armor scales shaped like curled, swept storm fronts. Wavy bands of dull plum, pewter blue and charcoal purple, with hammered copper rims and a few thin veins of faded coral in the stormy lamination. A heavy windblown rhythm, scales about five across. |
| nuclear-tides.webp | A ragged helix clad in tough bundles of tightly bent woven chromatin ribbons. Broad interwoven diagonal bands of midnight indigo and shadowed periwinkle, each softly ribbed lengthwise in three or four strokes, over-under basket weave. Sparse tiny tarnished silver staples and black-violet grooves, coiled tension. |
| polysome-passage.webp | A ragged helix sheathed in tightly fitted chunky ribosomal scale plates. Interlocking rectangular tiles of oxidized dark jade enamel, blue spruce, muted pine-green, notched corners and tiny brass hinge pins. A few dark celadon flecks on slightly worn bevels and narrow shaded grooves. Five or six plates across, slightly offset mechanical joints. |
| vesper-station.webp | A slick downhill surface of long beveled hull panels running vertically from top to bottom. Stealthy, very dark gunmetal and faded blue-grey titanium. Subtle chamfered hexagonal ends, quiet recessed vents, two or three worn brass strips at the joins and fine lengthwise scuff marks. Thin blue-grey glints suggest high speed. |
| midnight-transit.webp | A slick downhill surface of smoky purple vitrified stone in long overlapping fan-shaped facets. Very dark indigo and muted amethyst, with gently sweeping thin dull brass arcs crossing the long vertical radial lines like eclipse paths. Quiet polished reflective streaks in the direction of travel, up the tile. |
| crista-cathedral.webp | A slick downhill surface of long undulating mitochondrial membrane folds running vertically. Shadowy midnight sapphire and muted deep peacock-blue, just a few weathered copper seams. Soft beveled pleats turn back over each other like rolling organ pipes, subtle narrow slick highlights along the grain. About six long folds across. |
| golgi-narrows.webp | A slick downhill surface made of overlapping flattened cisternae like curving slats of dark sea-green enamel. Long soft-edged sinuous plates stream vertically from bottom to top, forest teal, slightly lighter oxidized olive ribs with sparse muted salmon and gold seams and tiny embedded bubble shapes. Polished smooth, velvety sheen. |
| last-spectrum.webp | A slick downhill of long splintered obsidian facets that stream vertically. Overlapping lancets of dark blue slate, smoke violet and charcoal. Scattered subtle prism refractions drawn as fine short lines of muted teal, rust, plum or aged gold along a few shards. Dark, glassy and fast. Restrained color, no bright rainbow bands. |
| polymerase-drift.webp | A slick downhill made from very long interlocking blue-grey stone tongue-and-groove planks. The occasional puzzle-like dovetail clasp or cold brass inlay at the narrow end of a plank suggests polymerase matching a base. Quiet vertical slick streaks over dusky ocean blue and charcoal navy, worn steel-glaze highlights. |
| shadow-of-m87.webp | A slick downhill surface of blackened iron lava glass stretched into long slanting vertical streaks. Interleaved bands of umber, very dark mahogany, soot and graphite, beveled and slick, interrupted by only a few thin burnt copper filaments of heat in the grain. The rushing, pulled texture of matter falling into darkness. |

No perspective, scene, light source, vignette, frame, lettering, arrow, insignia, lane markings, center design, hole, spike or UI. Crisp but restrained details. Flat uniform diffuse lighting, seamless repetition in all directions, low contrast with no bright white areas. Output just the texture.
