import type { Lesson } from "./contracts";

export const narrationInstructions: Record<Lesson["widgetType"], string> = {
  angle_sum:
    "Look at the sectors around the centre. Enter the size of the unmarked sector in degrees.",
  fraction_shading:
    "Tap the equal parts to shade them. Tap a shaded part again to clear it.",
  cloze:
    "Read the sentence on both sides of the gap. Move a word into the gap and read the sentence again.",
  sequence:
    "Arrange the tiles in order. You can tap to add a tile or drag it into position.",
  match:
    "Select a term and its partner. Check that every pair describes the same relationship.",
  graph:
    "Move the coordinates and mark each point on the axes. The horizontal coordinate comes first.",
  diagram_label:
    "Look inside the dotted outline. Tap a label or drag it to the label space.",
  choice:
    "Read each possibility and compare it with the clue in the question before you choose.",
  entry:
    "Work out the relationship in the question, then enter your response in the field.",
  abacus:
    "Each column has a different place value. Change its digit and watch the beads.",
  balance:
    "Try an operation on both sides of the balance and observe what stays equal.",
  thermometer:
    "A thermometer measures temperature. Move the slider and compare the liquid level with the numbered scale.",
  circuit_lab:
    "Trace the path from the cell. Try the switch and resistor and watch the current in amperes.",
  atom_balance:
    "A coefficient multiplies a whole formula. Adjust the numbers and compare the rows in the atom table.",
};
export function narrationFor(lesson: Lesson) {
  return lesson.prompt + " " + narrationInstructions[lesson.widgetType];
}
