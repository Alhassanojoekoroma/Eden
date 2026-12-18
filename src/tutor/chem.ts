// Chemistry lab logic: what happens when substances are mixed in a beaker. Pure and deterministic (no AI).
// Simplified school-level rules, each one a real reaction or property taught for BECE/WASSCE chemistry.
export interface Substance { id: string; name: string; formula: string; kind: 'solid' | 'liquid'; colour: string; soluble?: boolean; acid?: number; base?: number; note: string }

export const SUBSTANCES: Substance[] = [
  { id: 'water', name: 'Water', formula: 'H2O', kind: 'liquid', colour: '#bfe6ff', note: 'The universal solvent. Neutral (pH 7).' },
  { id: 'vinegar', name: 'Vinegar', formula: 'CH3COOH (ethanoic acid)', kind: 'liquid', colour: '#f1e2b0', acid: 1, note: 'A weak acid.' },
  { id: 'hcl', name: 'Dilute hydrochloric acid', formula: 'HCl', kind: 'liquid', colour: '#e6f2ff', acid: 3, note: 'A strong acid. Handle with care in a real lab.' },
  { id: 'indicator', name: 'Universal indicator', formula: '', kind: 'liquid', colour: '#7ad06b', note: 'Changes colour with acidity: red (acid), green (neutral), blue/purple (alkali).' },
  { id: 'salt', name: 'Salt', formula: 'NaCl', kind: 'solid', colour: '#f4f4f4', soluble: true, note: 'Sodium chloride. Dissolves in water.' },
  { id: 'sugar', name: 'Sugar', formula: 'C12H22O11', kind: 'solid', colour: '#fffdf5', soluble: true, note: 'Dissolves in water.' },
  { id: 'sand', name: 'Sand', formula: 'SiO2', kind: 'solid', colour: '#d9b779', soluble: false, note: 'Does not dissolve in water (insoluble).' },
  { id: 'soda', name: 'Baking soda', formula: 'NaHCO3', kind: 'solid', colour: '#fbfbfb', soluble: true, base: 1.5, note: 'Sodium hydrogencarbonate. A weak base.' },
  { id: 'cuso4', name: 'Copper sulfate', formula: 'CuSO4', kind: 'solid', colour: '#3b82f6', soluble: true, note: 'Blue crystals. Makes a blue solution.' },
  { id: 'iron', name: 'Iron filings', formula: 'Fe', kind: 'solid', colour: '#6b7280', soluble: false, note: 'A magnetic metal.' },
  { id: 'zinc', name: 'Zinc', formula: 'Zn', kind: 'solid', colour: '#9ca3af', soluble: false, note: 'A reactive metal.' },
];
export const sub = (id: string) => SUBSTANCES.find((s) => s.id === id)!;

export type Contents = Record<string, number>;           // substance id -> scoops (0..3)
export const MAX_SCOOPS = 3;
export const MAX_TOTAL = 9;
export const total = (c: Contents) => Object.values(c).reduce((a, b) => a + b, 0);

export interface Outcome {
  kind: 'empty' | 'pure' | 'dry-mixture' | 'solution' | 'suspension' | 'reaction';
  liquidColour: string;
  level: number;                          // 0..1 liquid height
  settled: { id: string; count: number }[];   // insoluble solids on the bottom
  dissolved: string[];
  coated?: boolean;                       // metal coated with copper
  gas?: 'carbon dioxide' | 'hydrogen';
  bubbling: boolean;
  indicator?: { colour: string; ph: string; word: 'acid' | 'neutral' | 'alkali' };
  observations: string[];
  equation?: string;
  reactionId?: 'neutralisation' | 'acid-metal' | 'displacement';
}

const has = (c: Contents, id: string) => (c[id] ?? 0) > 0;
const LIQ = ['water', 'vinegar', 'hcl'];
const IND: Record<string, { colour: string; ph: string; word: 'acid' | 'neutral' | 'alkali' }> = {
  strongAcid: { colour: '#e11d48', ph: 'pH 1 to 2', word: 'acid' }, weakAcid: { colour: '#f97316', ph: 'pH 3 to 4', word: 'acid' },
  neutral: { colour: '#22c55e', ph: 'pH 7', word: 'neutral' }, alkali: { colour: '#3b82f6', ph: 'pH 8 to 9', word: 'alkali' },
};

export function analyse(c: Contents): Outcome {
  const ids = Object.keys(c).filter((k) => c[k] > 0);
  const liquids = ids.filter((i) => LIQ.includes(i));
  const solids = ids.filter((i) => sub(i).kind === 'solid');
  const hasLiquid = liquids.length > 0;
  const liquidScoops = liquids.reduce((a, i) => a + c[i], 0) + (has(c, 'indicator') ? 0.5 : 0);
  const o: Outcome = { kind: 'empty', liquidColour: 'transparent', level: 0, settled: [], dissolved: [], bubbling: false, observations: [] };
  if (!ids.length) { o.observations.push('The beaker is empty.'); return o; }
  if (!hasLiquid && !solids.length) { o.kind = 'pure'; o.liquidColour = '#e7dcf9'; o.level = 0.12; o.observations.push('Only a few drops of indicator. Add water or an acid to see it change colour.'); return o; }
  o.level = hasLiquid ? Math.min(0.88, 0.18 + liquidScoops * 0.12) : 0;
  o.liquidColour = hasLiquid ? (liquids.length === 1 && liquids[0] === 'water' ? '#bfe6ff' : liquids.includes('hcl') ? '#e6f2ff' : liquids.includes('vinegar') ? '#f3e8c4' : '#bfe6ff') : 'transparent';

  // ---- reactions ----
  const acidScoops = (c.vinegar ?? 0) * 1 + (c.hcl ?? 0) * 3;
  if (has(c, 'soda') && (has(c, 'vinegar') || has(c, 'hcl'))) {
    o.kind = 'reaction'; o.reactionId = 'neutralisation'; o.gas = 'carbon dioxide'; o.bubbling = true;
    o.observations.push('Fizzing! Bubbles of gas rise up.', 'The gas turns limewater milky: it is carbon dioxide.');
    o.equation = has(c, 'hcl') ? 'NaHCO3 + HCl -> NaCl + H2O + CO2' : 'NaHCO3 + CH3COOH -> CH3COONa + H2O + CO2';
  }
  if (has(c, 'zinc') && has(c, 'hcl')) {
    o.kind = 'reaction'; o.reactionId = 'acid-metal'; o.gas = 'hydrogen'; o.bubbling = true;
    o.observations.push('Bubbles of gas form on the zinc and it slowly gets smaller.', 'A lighted splint gives a squeaky pop: the gas is hydrogen.');
    o.equation = 'Zn + 2HCl -> ZnCl2 + H2';
  }
  if (has(c, 'iron') && has(c, 'cuso4') && hasLiquid) {
    o.kind = 'reaction'; o.reactionId = 'displacement'; o.coated = true;
    o.observations.push('A brown layer of copper coats the iron.', 'The blue colour of the solution fades to pale green.');
    o.equation = 'Fe + CuSO4 -> FeSO4 + Cu';
  }

  // ---- dissolving, settling ----
  if (hasLiquid) {
    for (const s of solids) {
      const def = sub(s);
      const reacted = (o.reactionId === 'neutralisation' && s === 'soda') || (o.reactionId === 'acid-metal' && s === 'zinc');
      if (reacted) continue;
      if (def.soluble) o.dissolved.push(s); else o.settled.push({ id: s, count: c[s] });
    }
    if (has(c, 'cuso4') && o.reactionId !== 'displacement') o.liquidColour = '#60a5fa';
    if (o.reactionId === 'displacement') { o.liquidColour = '#cfe8cf'; o.dissolved = o.dissolved.filter((d) => d !== 'cuso4'); }
    if (o.kind !== 'reaction') {
      if (o.settled.length) o.kind = 'suspension'; else if (o.dissolved.length || liquids.length > 1) o.kind = 'solution'; else o.kind = 'pure';
    }
    for (const d of o.dissolved) if (o.reactionId !== 'displacement') o.observations.push(`${sub(d).name} dissolves in the liquid: it is soluble.`);
    for (const st of o.settled) if (st.id !== 'iron' || o.reactionId !== 'displacement') o.observations.push(`${sub(st.id).name} sinks to the bottom: it is insoluble and does not dissolve.`);
    if (liquids.length > 1 && !o.reactionId) o.observations.push('The liquids mix completely: they are miscible.');
  } else {
    o.settled = solids.map((s) => ({ id: s, count: c[s] }));
    o.kind = solids.length > 1 ? 'dry-mixture' : 'pure';
    o.observations.push(solids.length > 1 ? 'A dry mixture: the solids lie side by side and keep their own properties.' : `Only ${sub(solids[0]).name.toLowerCase()} is in the beaker.`);
    return o;
  }

  // ---- indicator ----
  if (has(c, 'indicator')) {
    const baseScoops = (c.soda ?? 0) * 1.5;
    const net = acidScoops - baseScoops;
    const neutralised = o.reactionId === 'neutralisation';
    const r = neutralised && Math.abs(net) <= 1.5 ? IND.neutral : net > 2 ? IND.strongAcid : net > 0.5 ? IND.weakAcid : net < -0.5 ? IND.alkali : IND.neutral;
    o.indicator = r; o.liquidColour = r.colour;
    o.observations.push(`The indicator turns ${r.word === 'acid' ? (r.colour === IND.strongAcid.colour ? 'red' : 'orange') : r.word === 'alkali' ? 'blue' : 'green'}: ${r.word} (${r.ph}).`);
  }
  if (o.kind === 'pure' && o.liquidColour === '#bfe6ff' && !o.observations.length) o.observations.push('Clear liquid.');
  return o;
}

/** Filter: insoluble solids stay on the paper (residue); the liquid and dissolved substances pass through (filtrate). */
export function filter(c: Contents): { residue: Contents; filtrate: Contents } {
  const residue: Contents = {}; const filtrate: Contents = {};
  const o = analyse(c);
  for (const [id, n] of Object.entries(c)) {
    if (n <= 0) continue;
    const def = sub(id);
    const staysOnPaper = def.kind === 'solid' && (o.settled.some((s) => s.id === id));
    if (staysOnPaper) residue[id] = n; else filtrate[id] = n;
  }
  return { residue, filtrate };
}

/** Evaporate: the liquids boil away; dissolved solids are left behind as crystals. */
export function evaporate(c: Contents): { remaining: Contents; crystals: string[] } {
  const o = analyse(c); const remaining: Contents = {};
  for (const [id, n] of Object.entries(c)) if (n > 0 && sub(id).kind === 'solid' && !(o.reactionId === 'neutralisation' && id === 'soda') && !(o.reactionId === 'acid-metal' && id === 'zinc')) remaining[id] = n;
  return { remaining, crystals: o.dissolved.filter((d) => d !== 'cuso4' || o.reactionId !== 'displacement') };
}

// ---- practical tasks: graded the moment the beaker shows the right result ----
export interface LabTask { id: string; prompt: string; goal: (o: Outcome, state: LabState) => boolean; hint: string; success: string; explain: string }
export interface LabState { contents: Contents; residue: Contents; crystals: string[]; filtered: boolean; evaporated: boolean }
export const LAB_TASKS: LabTask[] = [
  { id: 'fizz', prompt: 'Make the beaker fizz with a gas.', goal: (o) => o.gas === 'carbon dioxide', hint: 'An acid plus baking soda gives off a gas. Which two substances on the shelf are they?', success: 'Fizzing! Acid + hydrogencarbonate makes carbon dioxide.', explain: 'An acid reacts with baking soda (a hydrogencarbonate) to make a salt, water and carbon dioxide gas.' },
  { id: 'salt', prompt: 'Make a clear salt solution.', goal: (o) => o.dissolved.includes('salt') && !o.settled.length && o.kind === 'solution', hint: 'A solution needs a solvent. Which liquid dissolves salt?', success: 'Salt dissolved in water: a solution.', explain: 'Salt is soluble, so its particles spread through the water and you cannot see them any more.' },
  { id: 'blue', prompt: 'Make a blue solution.', goal: (o) => o.liquidColour === '#60a5fa' && o.dissolved.includes('cuso4'), hint: 'One substance on the shelf has blue crystals. Dissolve it.', success: 'Copper sulfate dissolved: a blue solution.', explain: 'Copper(II) ions give the solution its blue colour.' },
  { id: 'hydrogen', prompt: 'Make hydrogen gas.', goal: (o) => o.gas === 'hydrogen', hint: 'A reactive metal plus a strong acid gives hydrogen.', success: 'Hydrogen! Metal + acid gives a salt and hydrogen.', explain: 'Zinc is more reactive than hydrogen, so it pushes hydrogen out of the acid.' },
  { id: 'displace', prompt: 'Make copper appear on the iron.', goal: (o) => o.reactionId === 'displacement', hint: 'Iron is more reactive than copper. Dissolve a copper compound in water and add iron.', success: 'Displacement! Iron pushed copper out of the solution.', explain: 'A more reactive metal displaces a less reactive metal from its salt solution.' },
  { id: 'indicator-acid', prompt: 'Make the indicator turn red.', goal: (o) => o.indicator?.colour === '#e11d48', hint: 'Red means a strong acid. Which liquid is the strong acid? Add the indicator too.', success: 'Red: a strong acid.', explain: 'Universal indicator is red for strong acids (pH 1 to 2).' },
  { id: 'separate', prompt: 'Separate sand from salty water.', goal: (o, s) => s.filtered && !!s.residue.sand && !!s.contents.salt, hint: 'Make salty water with sand in it, then use the Filter button. Which one stays on the paper?', success: 'Separated! The sand stayed on the filter paper, the salty water passed through.', explain: 'Insoluble sand is caught by the filter paper; dissolved salt passes through with the water.' },
  { id: 'crystals', prompt: 'Get salt crystals back from salty water.', goal: (o, s) => s.evaporated && s.crystals.includes('salt'), hint: 'Make salty water, then heat it until the water has gone (Evaporate).', success: 'Crystals! The water evaporated and the salt was left behind.', explain: 'Evaporation removes the solvent and leaves the dissolved solid behind.' },
];
