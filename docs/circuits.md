# Grand Prix and course libraries

Open **Grand Prix** between **Single Race** and [**Random Cup**](../README.md#random-cup) in the lobby. Switch between **Standard** and **Wild folds** to change all four proteins in the selected cup. Each set visits all 16 themes once, in the same order. No protein appears in both sets. Everyone can browse the rotating previews. The host chooses **Use** to replace the current order or **Keep first race only** to return to a single sprint.

| Set | Cup | First | Second | Third | Fourth | km |
| --- | --- | --- | --- | --- | --- | ---: |
| Standard | Lantern Cup | Dot5 Dash | OBP Iceway | Tudor Ridge | Glyoxalase Gorge | 30.85 |
| Standard | Orbit Cup | Mog1 Junction | ITPase Run | Fibrillin Arc | Inositol Cyclone | 35.83 |
| Standard | Helix Cup | GCN5 Spiral | Arf2 Express | Reductase Rush | PCNA Climb | 38.49 |
| Standard | Prism Cup | Starch Cascade | Ras Relay | Adaptin Arc | Atg7 Afterglow | 43.37 |
| Wild folds | Lantern Cup | Myoglobin Run | Ferritin Vault | Tsr Hairpin | Tropomyosin Spire | 23.50 |
| Wild folds | Orbit Cup | Milk Run | Aquaporin Locks | Crystallin Lens | Papain Slalom | 32.77 |
| Wild folds | Helix Cup | TIM Barrel | OmpA Ramparts | GFP Glow | Carbonic Curves | 43.30 |
| Wild folds | Prism Cup | Porin Passage | Transducin Wheel | Pectate Spiral | Fibronectin Run | 68.33 |

![The Wild Prism Cup in the second set](../theme_preview/course-sets/wild-prism.jpg)

The [opening flyover](../theme_preview/course-sets/fly.jpg) shows the fold, its name and what it does. The same note appears [while you wait at the finish](../theme_preview/course-sets/wait.jpg) and stays on the [score sheet](../theme_preview/course-sets/standings.jpg). These notes describe the named proteins. The road sometimes covers only the domain or chain available in the linked structure.

All these courses also work as single races and in custom series. Use **My tracks** to pair a structure with any theme. The [room’s Track level](../theme_preview/course-sets/levels.jpg) applies to the whole series, including imported tracks. You can set **CPU level** separately.

## Points and awards

- First place earns one point per kart in that heat. Each following finisher receives one fewer. With four karts, finishing second earns three points. A DNF earns zero.
- [Overall standings](../theme_preview/standings.jpg) show the latest place and time, points earned, running total and the gap to the leader. Arrows mark changes in the overall order. Equal totals use the latest race order, including progress for unfinished karts.
- The host can press **Next race** or wait 12 seconds. Joining mid-series lets you watch. Reconnect in the same tab within eight seconds to recover your own seat.
- At the final gate, up to three drivers with points take the podium. **View podium** hides the score sheet. **Show standings** brings it back. If nobody scored, only the standings appear. Reduced motion keeps the camera and karts still.
- The [20-second finale](../theme_preview/ceremony.mp4) uses the real karts and gear on the last course. In this staged Helix Cup example, Hemoglobin wins the last heat. GFP and Astra tie at 28 points, and GFP takes the crown by placing second ahead of Astra in third. The host can return to the lobby early. The track order stays ready for a replay and points reset.

## Source chains and course measurements

Each road uses all observed Cα positions from one author chain in the first model of the linked PDB entry. Some entries cover a domain, construct or variant of a larger protein. The numbers describe the playable trace. A missing terminus contributes no extra road.

The game reads helix and sheet spans from mmCIF annotations. It counts every remaining position as loop. The baker rejects gaps longer than 4.2 Å between successive Cα positions. The three colors in a preview show each share of the whole trace. Distances include the grid, finish straight and compressed helix axes.

### Standard

The 16 standard courses have 150–300 observed residues. Helices account for 30–70% of the structured residues, with sheets making up the rest. Loops occupy at most 40% of the complete trace.

| Course | PDB · chain | Default theme | Cα | Helix | Sheet | Loop | Helix share of structured | Loop share of all | km |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dot5 Dash | [2A4V · A](https://www.rcsb.org/structure/2A4V) | Moonlit Valley | 156 | 68 | 35 | 53 | 66.0% | 34.0% | 6.19 |
| OBP Iceway | [3FIQ · B](https://www.rcsb.org/structure/3FIQ) | Glass Tide | 157 | 34 | 71 | 52 | 32.4% | 33.1% | 7.40 |
| Tudor Ridge | [3NTK · A](https://www.rcsb.org/structure/3NTK) | Winter Observatory | 169 | 48 | 63 | 58 | 43.2% | 34.3% | 7.48 |
| Glyoxalase Gorge | [1XM8 · A](https://www.rcsb.org/structure/1XM8) | Lava Caldera | 254 | 118 | 62 | 74 | 65.6% | 29.1% | 9.79 |
| Mog1 Junction | [1EQ6 · A](https://www.rcsb.org/structure/1EQ6) | Vesper Station | 189 | 55 | 73 | 61 | 43.0% | 32.3% | 8.57 |
| ITPase Run | [2CAR · A](https://www.rcsb.org/structure/2CAR) | Silent Belt | 196 | 84 | 47 | 65 | 64.1% | 33.2% | 7.89 |
| Fibrillin Arc | [9JWR · A](https://www.rcsb.org/structure/9JWR) | Midnight Transit | 197 | 80 | 75 | 42 | 51.6% | 21.3% | 8.42 |
| Inositol Cyclone | [2BJI · A](https://www.rcsb.org/structure/2BJI) | Crown of Storms | 274 | 118 | 66 | 90 | 64.1% | 32.8% | 10.95 |
| GCN5 Spiral | [1Z4R · A](https://www.rcsb.org/structure/1Z4R) | Nuclear Tides | 163 | 67 | 47 | 49 | 58.8% | 30.1% | 6.69 |
| Arf2 Express | [1MR3 · F](https://www.rcsb.org/structure/1MR3) | Golgi Narrows | 177 | 75 | 49 | 53 | 60.5% | 29.9% | 7.38 |
| Reductase Rush | [1I7P · A](https://www.rcsb.org/structure/1I7P) | Crista Cathedral | 272 | 68 | 99 | 105 | 40.7% | 38.6% | 12.24 |
| PCNA Climb | [3GPN · A](https://www.rcsb.org/structure/3GPN) | Polymerase Drift | 253 | 58 | 115 | 80 | 33.5% | 31.6% | 12.17 |
| Starch Cascade | [4PYH · A](https://www.rcsb.org/structure/4PYH) | Orchid Flood | 293 | 127 | 76 | 90 | 62.6% | 30.7% | 11.88 |
| Ras Relay | [5P21 · A](https://www.rcsb.org/structure/5P21) | Polysome Passage | 166 | 61 | 44 | 61 | 58.1% | 36.7% | 7.05 |
| Adaptin Arc | [1B9K · A](https://www.rcsb.org/structure/1B9K) | Shadow of M87 | 237 | 49 | 102 | 86 | 32.5% | 36.3% | 11.48 |
| Atg7 Afterglow | [3T7F · A](https://www.rcsb.org/structure/3T7F) | Last Spectrum | 291 | 90 | 96 | 105 | 48.4% | 36.1% | 12.96 |

### Wild folds

The second set allows 150–400 observed residues and has no balance requirement. The roads get longer from the first heat of Lantern Cup to the last of Prism Cup. This order uses driving distance, since the helix compression can turn a long chain into a short race.

- **Lantern** starts with four chains whose structured regions are all helical. [Tropomyosin](https://www.rcsb.org/structure/1C1G) has a single 281-residue helix.
- **Orbit** switches between a milk protein, a water channel, a lens protein and papain. Over half of Papain Slalom is loop by residue count.
- **Helix** includes the barrel of [OmpA](https://www.rcsb.org/structure/1BXW), with no annotated helix, and the long winding loops of carbonic anhydrase II.
- **Prism** ends with [pectate lyase C](https://www.rcsb.org/structure/1PLU), 62.2% loop, and [fibronectin repeats 7–10](https://www.rcsb.org/structure/1FNF), four consecutive β-sandwiches with no annotated helix.

| Course | PDB · chain | Default theme | Cα | Helix | Sheet | Loop | Helix share of structured | Loop share of all | km |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Myoglobin Run | [1MBN · A](https://www.rcsb.org/structure/1MBN) | Moonlit Valley | 153 | 118 | 0 | 35 | 100.0% | 22.9% | 4.51 |
| Ferritin Vault | [1IES · A](https://www.rcsb.org/structure/1IES) | Glass Tide | 174 | 128 | 0 | 46 | 100.0% | 26.4% | 5.51 |
| Tsr Hairpin | [1QU7 · A](https://www.rcsb.org/structure/1QU7) | Winter Observatory | 227 | 218 | 0 | 9 | 100.0% | 4.0% | 6.46 |
| Tropomyosin Spire | [1C1G · A](https://www.rcsb.org/structure/1C1G) | Lava Caldera | 284 | 281 | 0 | 3 | 100.0% | 1.1% | 7.02 |
| Milk Run | [1BEB · A](https://www.rcsb.org/structure/1BEB) | Vesper Station | 156 | 25 | 57 | 74 | 30.5% | 47.4% | 7.42 |
| Aquaporin Locks | [1J4N · A](https://www.rcsb.org/structure/1J4N) | Silent Belt | 249 | 182 | 0 | 67 | 100.0% | 26.9% | 7.94 |
| Crystallin Lens | [1HK0 · X](https://www.rcsb.org/structure/1HK0) | Midnight Transit | 173 | 20 | 84 | 69 | 19.2% | 39.9% | 8.36 |
| Papain Slalom | [9PAP · A](https://www.rcsb.org/structure/9PAP) | Crown of Storms | 212 | 58 | 42 | 112 | 58.0% | 52.8% | 9.04 |
| TIM Barrel | [8TIM · A](https://www.rcsb.org/structure/8TIM) | Nuclear Tides | 247 | 117 | 39 | 91 | 75.0% | 36.8% | 9.71 |
| OmpA Ramparts | [1BXW · A](https://www.rcsb.org/structure/1BXW) | Golgi Narrows | 172 | 0 | 102 | 70 | 0.0% | 40.7% | 9.81 |
| GFP Glow | [1GFL · A](https://www.rcsb.org/structure/1GFL) | Crista Cathedral | 230 | 28 | 115 | 87 | 19.6% | 37.8% | 11.65 |
| Carbonic Curves | [2CBA · A](https://www.rcsb.org/structure/2CBA) | Polymerase Drift | 258 | 41 | 76 | 141 | 35.0% | 54.7% | 12.14 |
| Porin Passage | [2POR · A](https://www.rcsb.org/structure/2POR) | Orchid Flood | 301 | 19 | 178 | 104 | 9.6% | 34.6% | 15.78 |
| Transducin Wheel | [1TBG · A](https://www.rcsb.org/structure/1TBG) | Polysome Passage | 340 | 26 | 160 | 154 | 14.0% | 45.3% | 16.30 |
| Pectate Spiral | [1PLU · A](https://www.rcsb.org/structure/1PLU) | Shadow of M87 | 352 | 43 | 90 | 219 | 32.3% | 62.2% | 16.58 |
| Fibronectin Run | [1FNF · A](https://www.rcsb.org/structure/1FNF) | Last Spectrum | 368 | 0 | 166 | 202 | 0.0% | 54.9% | 19.67 |

### The proteins

| Protein | Source | In-game note |
| --- | --- | --- |
| [Peroxiredoxin Dot5](https://pubmed.ncbi.nlm.nih.gov/12925864/) | Yeast | This enzyme clears harmful peroxides from the yeast cell nucleus. |
| [Odorant-binding protein 1F](https://www.rcsb.org/structure/3FIQ) | Rat | A pocket in this protein traps scent molecules in the rat nose. |
| [Tudor](https://pmc.ncbi.nlm.nih.gov/articles/PMC4152741/) | Fruit fly | Fruit flies need this protein to form future egg and sperm cells. |
| [Glyoxalase II](https://www.ncbi.nlm.nih.gov/gene/817693) | Thale cress | This enzyme helps plants clear a toxic by-product of sugar metabolism. |
| [Mog1](https://www.ncbi.nlm.nih.gov/Structure/cdd/cddsrv.cgi?uid=238137) | Yeast | In yeast, it binds Ran and helps proteins enter the cell nucleus. |
| [Inosine triphosphate pyrophosphatase](https://www.rcsb.org/structure/2CAR) | Human | This human enzyme removes faulty building blocks of DNA and RNA. |
| [Fibrillin 5 homolog](https://www.nature.com/articles/s41477-025-02184-6) | Rice | Rice plants use it to make an electron carrier for photosynthesis. |
| [Inositol monophosphatase](https://www.rcsb.org/structure/2BJI) | Cow | This enzyme recycles inositol, which cells use to relay signals. |
| [Histone acetyltransferase GCN5](https://www.rcsb.org/structure/1Z4R) | Human | It adds acetyl groups to the histones that DNA wraps around. |
| [ADP-ribosylation factor 2](https://www.rcsb.org/structure/1MR3) | Yeast | It helps yeast cells form tiny cargo carriers at the Golgi apparatus. |
| [NADH–cytochrome b5 reductase](https://www.rcsb.org/structure/1I7P) | Rat | This enzyme passes electrons from NADH to cytochrome b5. |
| [PCNA, single subunit](https://www.rcsb.org/structure/3GPN) | Yeast | Three subunits usually form a ring that keeps DNA polymerase on the strand. |
| [Phosphoglucan phosphatase DSP4](https://pubmed.ncbi.nlm.nih.gov/16513634/) | Thale cress | It removes phosphate from starch so plants can use stored energy at night. |
| [H-Ras](https://www.rcsb.org/structure/5P21) | Human | This molecular switch relays growth signals from the cell surface. |
| [α-Adaptin](https://www.rcsb.org/structure/1B9K) | Mouse | It recruits proteins that help the cell draw cargo into vesicles. |
| [Atg7](https://www.rcsb.org/structure/3T7F) | Yeast | It helps yeast cells recycle their own parts through autophagy. |
| [Myoglobin](https://www.rcsb.org/structure/1MBN) | Sperm whale | A single iron-bearing heme lets this muscle protein store oxygen. |
| [Ferritin](https://www.rcsb.org/structure/1IES) | Horse | Its subunits form a hollow cage that stores iron inside cells. |
| [Serine receptor Tsr](https://www.rcsb.org/structure/1QU7) | E. coli | This receptor helps bacteria sense serine and steer toward food. |
| [Tropomyosin](https://www.rcsb.org/structure/1C1G) | Pig | It lies along actin filaments and helps control muscle contraction. |
| [β-Lactoglobulin](https://www.rcsb.org/structure/1BEB) | Cow | This milk protein binds small fat-soluble molecules in a pocket. |
| [Aquaporin 1](https://www.rcsb.org/structure/1J4N) | Cow | This channel lets water cross cell membranes through narrow pores. |
| [γD-Crystallin](https://www.rcsb.org/structure/1HK0) | Human | This long-lived protein helps the lens of the eye focus light. |
| [Papain](https://www.rcsb.org/structure/9PAP) | Papaya | This enzyme in papaya latex cuts proteins into peptides. |
| [Triosephosphate isomerase](https://www.rcsb.org/structure/8TIM) | Chicken | It converts one three-carbon sugar phosphate into another during glycolysis. |
| [Outer membrane protein A](https://www.rcsb.org/structure/1BXW) | E. coli | It helps hold the outer membrane of E. coli in place. |
| [Green fluorescent protein](https://www.rcsb.org/structure/1GFL) | Jellyfish | The jellyfish protein absorbs blue or ultraviolet light and glows green. |
| [Carbonic anhydrase II](https://www.rcsb.org/structure/2CBA) | Human | This enzyme helps red blood cells carry carbon dioxide as bicarbonate. |
| [Porin](https://www.rcsb.org/structure/2POR) | Rhodobacter capsulatus | A barrel of β-strands lets small molecules cross a bacterial outer membrane. |
| [Transducin β](https://www.rcsb.org/structure/1TBG) | Cow | This propeller-shaped subunit helps relay light signals in the retina. |
| [Pectate lyase C](https://www.rcsb.org/structure/1PLU) | Erwinia chrysanthemi | It cuts chains of pectate that help hold plant cells together. |
| [Fibronectin](https://www.rcsb.org/structure/1FNF) | Human | It helps cells attach to the network of proteins around them. |

PCNA Climb follows a [monomeric yeast PCNA variant](https://www.rcsb.org/structure/3GPN). The large DNA-bound polymerase and clamp in its scenery are a separate [human complex, 6TNY](https://www.rcsb.org/structure/6TNY). The [environment notes](themes/12-polymerase-drift.md) identify the measured and idealized parts.

## CPU racers

Open [**Proteins**](../theme_preview/gameplay/protein-racers.jpg) or **CPU racers** in the lobby. Select a racer and drag the model to rotate it. Choose **Use setup** to equip the displayed kart, jets and buffer. To try the same protein with your current equipment, use the garage arrows.

Flags mark the next CPU lineup. The host fills up to seven free seats, skipping proteins chosen by human players. The lineup rotates between events and stays together throughout a cup.

| Kart preview | PDB · chains | Cα | Jets | Boost buffer | Driving profile |
| --- | --- | ---: | --- | --- | --- |
| [GFP](../theme_preview/rivals.jpg) | [1GFL · A](https://www.rcsb.org/structure/1GFL) | 230 | Plasma Twin | MOPS | RAD29 |
| [Hemoglobin](../theme_preview/hemoglobin.jpg) | [2HHB · A–D](https://www.rcsb.org/structure/2HHB) | 574 | Solar Flare | HEPES | RAD26 |
| [Insulin](../theme_preview/insulin.jpg) | [4INS · A + B](https://www.rcsb.org/structure/4INS) | 51 | Ion Comet | Phosphate | RAD30 |
| [Ubiquitin](../theme_preview/ubiquitin.jpg) | [1UBQ · A](https://www.rcsb.org/structure/1UBQ) | 76 | Solar Flare | TRIS | RAD34 |
| [Calmodulin](../theme_preview/calmodulin.jpg) | [1CLL · A](https://www.rcsb.org/structure/1CLL) | 144 | Plasma Twin | Phosphate | RAD35 |
| [Lysozyme](../theme_preview/lysozyme.jpg) | [2VB1 · A](https://www.rcsb.org/structure/2VB1) | 129 | Ion Comet | TRIS | RAD32 |
| [Myoglobin](../theme_preview/myoglobin.jpg) | [1MBN · A](https://www.rcsb.org/structure/1MBN) | 153 | Ion Comet | HEPES | RAD29 |
| Antifreeze | [1EZG · A](https://www.rcsb.org/structure/1EZG) | 82 | Vortex Ring | Phosphate | RAD26 |
| Sliding clamp | [2POL · A + B](https://www.rcsb.org/structure/2POL) | 732 | Pulse Trio | HEPES | RAD35 |
| Aquaporin | [1J4N · A](https://www.rcsb.org/structure/1J4N) | 249 | Solar Flare | MOPS | RAD32 |
| Crystallin | [1HK0 · X](https://www.rcsb.org/structure/1HK0) | 173 | Pulse Trio | TRIS | RAD29 |
| Avidin | [1AVD · A](https://www.rcsb.org/structure/1AVD) | 123 | Vortex Ring | MOPS | RAD30 |
| Transducin | [1TBG · A + E](https://www.rcsb.org/structure/1TBG) | 408 | Pulse Trio | Phosphate | RAD34 |
| Ferritin | [1FHA · A](https://www.rcsb.org/structure/1FHA) | 172 | Plasma Twin | TRIS | RAD35 |
| Rhodopsin | [1U19 · A](https://www.rcsb.org/structure/1U19) | 348 | Vortex Ring | HEPES | RAD30 |
| Amylase | [1SMD · A](https://www.rcsb.org/structure/1SMD) | 495 | Ion Comet | MOPS | RAD29 |

Each CPU racer has a ribbon trace and a smoothed heavy-atom envelope from its own structure. The two jets clip directly to the fold. Hemoglobin has four separate chains and four hemes. Insulin has two chains and three highlighted disulfide bridges. Calmodulin carries four calcium ions. GFP highlights the chromophore region and myoglobin carries a single heme. Each CPU borrows the base speed and acceleration of the listed kart. Its own [size and helix-to-sheet ratio](../README.md#race-your-own-protein) then affect the ride. The profiles make no kinetic claims about these proteins.

## Rebuild the models and courses

The game ships with these assets and runs offline. To regenerate them, use the [RCSB file service](https://www.rcsb.org/docs/programmatic-access/file-download-services) to get the mmCIF files. PDB archive data are available under [CC0](https://www.rcsb.org/pages/usage-policy). The source links above include authors and original publications. The course baker needs Node.js. The model baker uses Python 3.10 or later with Biopython, NumPy, SciPy and scikit-image.

```sh
src=$(mktemp -d)
for id in 2A4V 3NTK 3FIQ 1EQ6 2CAR 2BJI 9JWR 1XM8 4PYH 1I7P 1Z4R 1MR3 3T7F 3GPN 5P21 1B9K \
          1MBN 1IES 1QU7 1C1G 1BEB 1J4N 1HK0 9PAP 8TIM 1BXW 1GFL 2CBA 2POR 1TBG 1PLU 1FNF \
          2HHB 4INS 1UBQ 1CLL 2VB1 1EZG 2POL 1AVD 1FHA 1U19 1SMD
do
  curl -fL "https://files.rcsb.org/download/$id.cif" -o "$src/$id.cif" || break
done
node tools/bake-circuits.js --source "$src" --output public/assets/circuits.js --overwrite
python tools/bake_rivals.py --source "$src" --output public/assets/rivals --overwrite
npm test
npm run test:prix
```

[The course baker](../tools/bake-circuits.js) uses the same parsing and span rules as the import dialog. [The rival baker](../tools/bake_rivals.py) keeps chain breaks, chooses the highest occupancy copy of an atom and generates both levels of detail. The highlighted atoms follow the mmCIF component bonds and explicit links, including 50 heavy-atom connections per heme and all three insulin disulfides. The game serves the resulting drawing assets locally. [The cup definitions](../public/circuits.js) and [the driver list](../public/rivals.js) are shared by solo play and LAN rooms.
