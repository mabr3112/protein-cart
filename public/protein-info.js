import { courses } from './circuits.js'

// Descriptions apply only to the curated chain. A saved or imported recipe
// can use the same four-letter label for an entirely different chain.
const details = {
  '2A4V': ['Peroxiredoxin Dot5', 'This enzyme clears harmful peroxides from the yeast cell nucleus.'],
  '3NTK': ['Tudor', 'Fruit flies need this protein to form future egg and sperm cells.'],
  '3FIQ': ['Odorant-binding protein 1F', 'A pocket in this protein traps scent molecules in the rat nose.'],
  '1EQ6': ['Mog1', 'In yeast, it binds Ran and helps proteins enter the cell nucleus.'],
  '6ZPO': ['ATP synthase β', 'Race through a catalytic subunit where ADP and phosphate join to form ATP.'],
  '2BJI': ['Inositol monophosphatase', 'This enzyme recycles inositol, which cells use to relay signals.'],
  '9JWR': ['Fibrillin 5', 'Rice plants use it to make an electron carrier for photosynthesis.'],
  '1XM8': ['Glyoxalase II', 'This enzyme helps plants clear a toxic by-product of sugar metabolism.'],
  '4PYH': ['Starch phosphatase DSP4', 'It removes phosphate from starch so plants can use stored energy at night.'],
  '1I7P': ['Cytochrome b5 reductase', 'This enzyme passes electrons from NADH to cytochrome b5.'],
  '1Z4R': ['Histone acetyltransferase GCN5', 'It adds acetyl groups to the histones that DNA wraps around.'],
  '1MR3': ['Arf2', 'It helps yeast cells form tiny cargo carriers at the Golgi apparatus.'],
  '3T7F': ['Atg7', 'It helps yeast cells recycle their own parts through autophagy.'],
  '3GPN': ['PCNA sliding clamp', 'Three subunits usually form a ring that keeps DNA polymerase on the strand.'],
  '5P21': ['H-Ras', 'This molecular switch relays growth signals from the cell surface.'],
  '1B9K': ['α-Adaptin', 'It recruits proteins that help the cell draw cargo into vesicles.'],
  '1MBN': ['Myoglobin', 'A single iron-bearing heme lets this muscle protein store oxygen.'],
  '1IES': ['Ferritin', 'Its subunits form a hollow cage that stores iron inside cells.'],
  '1QU7': ['Serine receptor Tsr', 'This receptor helps bacteria sense serine and steer toward food.'],
  '1C1G': ['Tropomyosin', 'It lies along actin filaments and helps control muscle contraction.'],
  '1BEB': ['β-Lactoglobulin', 'This milk protein binds small fat-soluble molecules in a pocket.'],
  '1OKC': ['ADP/ATP carrier', 'This carrier brings ADP into the mitochondrial matrix and sends ATP out.'],
  '1HK0': ['γD-Crystallin', 'This long-lived protein helps the lens of the eye focus light.'],
  '9PAP': ['Papain', 'This enzyme in papaya latex cuts proteins into peptides.'],
  '8TIM': ['Triosephosphate isomerase', 'It converts one three-carbon sugar phosphate into another during glycolysis.'],
  '1BXW': ['Outer membrane protein A', 'It helps hold the outer membrane of E. coli in place.'],
  '1GFL': ['Green fluorescent protein', 'The jellyfish protein absorbs blue or ultraviolet light and glows green.'],
  '2CBA': ['Carbonic anhydrase II', 'This enzyme helps red blood cells carry carbon dioxide as bicarbonate.'],
  '2POR': ['Porin', 'A barrel of β-strands lets small molecules cross a bacterial outer membrane.'],
  '1TBG': ['Transducin β', 'This propeller-shaped subunit helps relay light signals in the retina.'],
  '1PLU': ['Pectate lyase C', 'It cuts chains of pectate that help hold plant cells together.'],
  '1FNF': ['Fibronectin', 'It helps cells attach to the network of proteins around them.'],
  '1CRN': ['Crambin', 'This tiny seed protein packs three disulfide bridges into just 46 residues.'],
  '1AO6': ['Serum albumin', 'Albumin carries fatty acids through the bloodstream.'],
  '1TCA': ['Lipase B', 'This yeast enzyme can split the ester bonds in fats.'],
  '1LIP': ['Lipid transfer protein', 'A pocket inside this barley protein can hold a lipid.'],
  '1OVA': ['Ovalbumin', 'Ovalbumin is the most abundant protein in chicken egg white.'],
  '1OCC': ['Cytochrome c oxidase', 'This enzyme uses oxygen and pumps protons across the inner mitochondrial membrane.'],
  '5PTI': ['Trypsin inhibitor', 'This protein fits into the active site of trypsin and blocks it.'],
  '5RSA': ['Ribonuclease A', 'This enzyme from the pancreas cuts RNA into shorter pieces.'],
  '1HCH': ['Horseradish peroxidase', 'This plant enzyme uses hydrogen peroxide to oxidize other molecules.'],
  '1CLY': ['Antibody fragment', 'The heavy and light chains together form a binding site at the tip of an antibody.'],
  '1QNJ': ['Pancreatic elastase', 'This digestive enzyme can break down the stretchy protein elastin.'],
  '2C9V': ['Superoxide dismutase', 'This human enzyme uses copper to help clear reactive superoxide.'],
  '1A4V': ['α-Lactalbumin', 'This milk protein helps another enzyme make lactose.'],
  '2PTN': ['Trypsin', 'Trypsin helps digest proteins in the small intestine.'],
  '1A8E': ['Transferrin', 'Each of the two lobes of this blood protein can carry one iron ion.'],
  '3AL7': ['Thaumatin', 'Eight disulfide bridges help hold this intensely sweet fruit protein together.'],
}

export function proteinInfo(course) {
  if (!courses.includes(course)) return
  const info = details[course.pdb.slice(0, 4)]
  if (info) return { name: info[0], note: info[1] }
}

export function describeProtein(node, course) {
  const info = proteinInfo(course)
  node.hidden = !info
  if (!info) return
  const name = document.createElement('strong')
  name.textContent = info.name
  const note = document.createElement('span')
  note.textContent = info.note
  node.replaceChildren(name, note)
}
