const patterns = [
  ["rectangle-perimeter", "rectangle"],
  ["average-speed", "motion"],
  ["electric-current", "current"],
  ["wave-frequency", "wave"],
  ["vector-addition", "vectors"],
  ["states-of-water", "water"],
  ["one-more", "counters"],
  ["parts-of-a-plant", "plant"],
  ["plant-cell", "cell"],
  ["breathing-and-gas", "lungs"],
  ["inherited-traits", "inheritance"],
  ["elements-and-compounds", "molecule"],
  ["relative-formula-mass", "molecule"],
  ["adding-fractions", "fraction"],
] as const;
export function classModel(id: string) {
  return patterns.find(([pattern]) => id.includes(pattern))?.[1];
}
