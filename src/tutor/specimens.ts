// Biology specimens for the microscope viewer: parts, functions and facts. Data-driven; add more specimens freely.
// Each part has an `id` that becomes data-tutor-id="spec.<specimen>.<part>" so Eden can point at it.
export interface SpecPart { id: string; name: string; does: string; look: string }   // does: "controls what enters and leaves" ; look: where/what it looks like
export interface Specimen {
  id: string; name: string; group: string; size: string; blurb: string; facts: string[]; parts: SpecPart[];
}
export const SPECIMENS: Specimen[] = [
  { id: 'amoeba', name: 'Amoeba', group: 'Protozoa (single-celled, animal-like)', size: 'about 0.5 mm', blurb: 'a single-celled organism that lives in pond water and changes shape as it moves.',
    facts: ['It moves by pushing out pseudopodia (false feet).', 'It feeds by wrapping around food (phagocytosis).', 'It reproduces by binary fission.'],
    parts: [
      { id: 'membrane', name: 'cell membrane', does: 'controls what enters and leaves the cell', look: 'the thin outer edge' },
      { id: 'cytoplasm', name: 'cytoplasm', does: 'is the jelly where the chemical reactions of life happen', look: 'the grainy jelly filling the cell' },
      { id: 'nucleus', name: 'nucleus', does: 'controls the cell and holds its instructions', look: 'the dark round body' },
      { id: 'food-vacuole', name: 'food vacuole', does: 'holds and digests the food the amoeba has swallowed', look: 'a bubble containing a small particle' },
      { id: 'contractile-vacuole', name: 'contractile vacuole', does: 'pumps out extra water so the cell does not burst', look: 'a clear bubble that grows and shrinks' },
      { id: 'pseudopodium', name: 'pseudopodium', does: 'pushes out to move the amoeba and to catch food', look: 'a finger-like extension of the cell' },
    ] },
  { id: 'paramecium', name: 'Paramecium', group: 'Protozoa (ciliates)', size: 'about 0.2 mm', blurb: 'a slipper-shaped single cell covered with tiny hairs that beat to swim.',
    facts: ['It swims using cilia.', 'It has two nuclei.', 'Food enters through the oral groove.'],
    parts: [
      { id: 'cilia', name: 'cilia', does: 'beat like tiny oars to move the cell', look: 'the many short hairs around the edge' },
      { id: 'macronucleus', name: 'macronucleus', does: 'controls the everyday activities of the cell', look: 'the large central nucleus' },
      { id: 'oral-groove', name: 'oral groove', does: 'sweeps food into the cell', look: 'the dent on one side' },
      { id: 'food-vacuole', name: 'food vacuole', does: 'digests the food', look: 'the round bubbles inside' },
      { id: 'contractile-vacuole', name: 'contractile vacuole', does: 'pumps out extra water', look: 'the star-shaped bubble at each end' },
    ] },
  { id: 'plant-cell', name: 'Plant cell', group: 'Plants', size: 'about 0.05 mm', blurb: 'a box-shaped cell with a rigid wall, found in leaves, stems and roots.',
    facts: ['Plant cells make food by photosynthesis.', 'The wall keeps a fixed shape.', 'The large vacuole stores water and sap.'],
    parts: [
      { id: 'cell-wall', name: 'cell wall', does: 'gives the cell a strong fixed shape and supports the plant', look: 'the thick outer box' },
      { id: 'membrane', name: 'cell membrane', does: 'controls what enters and leaves the cell', look: 'the thin layer just inside the wall' },
      { id: 'nucleus', name: 'nucleus', does: 'controls the cell and holds its instructions', look: 'the round body near the edge' },
      { id: 'chloroplast', name: 'chloroplast', does: 'traps sunlight to make food by photosynthesis', look: 'the green oval structures' },
      { id: 'vacuole', name: 'large vacuole', does: 'stores water and keeps the cell firm', look: 'the big space in the middle' },
      { id: 'cytoplasm', name: 'cytoplasm', does: 'is the jelly where the chemical reactions of life happen', look: 'the jelly between the parts' },
    ] },
  { id: 'animal-cell', name: 'Animal cell', group: 'Animals', size: 'about 0.02 mm', blurb: 'a rounded, flexible cell with no cell wall and no chloroplasts.',
    facts: ['Animal cells have no cell wall.', 'They have no chloroplasts.', 'Their vacuoles are small.'],
    parts: [
      { id: 'membrane', name: 'cell membrane', does: 'controls what enters and leaves the cell', look: 'the thin flexible outer layer' },
      { id: 'nucleus', name: 'nucleus', does: 'controls the cell and holds its instructions', look: 'the big round body in the centre' },
      { id: 'mitochondrion', name: 'mitochondrion', does: 'releases energy from food by respiration', look: 'the small bean-shaped bodies' },
      { id: 'cytoplasm', name: 'cytoplasm', does: 'is the jelly where the chemical reactions of life happen', look: 'the grainy jelly' },
    ] },
  { id: 'red-blood-cell', name: 'Red blood cell', group: 'Human blood', size: 'about 0.007 mm', blurb: 'a small disc, dented in the middle, that carries oxygen around the body.',
    facts: ['It has no nucleus.', 'It contains haemoglobin.', 'The dented disc shape gives a large surface for oxygen.'],
    parts: [
      { id: 'haemoglobin', name: 'haemoglobin', does: 'holds oxygen so the blood can carry it', look: 'the red pigment inside the cell' },
      { id: 'membrane', name: 'cell membrane', does: 'controls what enters and leaves the cell', look: 'the thin outer edge' },
      { id: 'dent', name: 'biconcave dent', does: 'gives a large surface area for taking up oxygen quickly', look: 'the pale dent in the middle' },
    ] },
  { id: 'bacterium', name: 'Bacterium (bacillus)', group: 'Bacteria', size: 'about 0.002 mm', blurb: 'a tiny rod-shaped cell with no nucleus.',
    facts: ['Bacteria have no true nucleus.', 'Their DNA floats in the cytoplasm.', 'Some have a flagellum to swim.'],
    parts: [
      { id: 'cell-wall', name: 'cell wall', does: 'protects the cell and keeps its rod shape', look: 'the tough outer layer' },
      { id: 'dna', name: 'circular DNA', does: 'holds the instructions of the cell, floating freely', look: 'the loop in the middle' },
      { id: 'flagellum', name: 'flagellum', does: 'spins like a tail to move the cell', look: 'the long tail' },
      { id: 'cytoplasm', name: 'cytoplasm', does: 'is the jelly where the chemical reactions of life happen', look: 'the jelly inside the wall' },
    ] },
];
export const specimen = (id: string) => SPECIMENS.find((s) => s.id === id)!;
export const partTutorId = (specId: string, partId: string) => `spec.${specId}.${partId}`;
