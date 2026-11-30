// Counts refer to atoms per molecule or formula unit in these symbolic equations.
export const reactions = {
  water: {
    species: ["H₂", "O₂", "H₂O"],
    elements: ["H", "O"],
    atoms: [
      [2, 0],
      [0, 2],
      [2, 1],
    ],
  },
  magnesia: {
    species: ["Mg", "O₂", "MgO"],
    elements: ["Mg", "O"],
    atoms: [
      [1, 0],
      [0, 2],
      [1, 1],
    ],
  },
  rust: {
    species: ["Fe", "O₂", "Fe₂O₃"],
    elements: ["Fe", "O"],
    atoms: [
      [1, 0],
      [0, 2],
      [2, 3],
    ],
  },
} as const;

export function atomTotals(
  reaction: keyof typeof reactions,
  coefficients: number[],
) {
  const { elements, atoms } = reactions[reaction];
  return elements.map((element, i) => ({
    element,
    left: atoms[0][i] * coefficients[0] + atoms[1][i] * coefficients[1],
    right: atoms[2][i] * coefficients[2],
  }));
}
