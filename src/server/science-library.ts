import { item, makeCourse, type Context } from "./study-content";
import { reactions } from "@/lesson/science";

export function addScienceLabs() {
  const heat: Context = {
    track: "NPSE",
    subject: "General Paper",
    module: "Science",
    topic: "Measuring temperature",
  };
  const thermometer = (
    id: string,
    prompt: string,
    start: number,
    target: number,
    reasoning: string,
  ) =>
    item(
      heat,
      "eden-study-thermal-" + id,
      prompt,
      { widgetType: "thermometer", start },
      String(target),
      reasoning,
      [
        "Look at the longer lines on the thermometer. How many degrees separate them?",
        "The shorter line is halfway between two numbered lines. One small slider movement changes one degree.",
        "Start at the given reading, then count the change in the direction the question describes.",
      ],
      "foundation",
    );
  makeCourse(
    heat,
    "npse-thermometer",
    "Read a thermometer",
    "Move a liquid column to represent a reading or a change in temperature.",
    "A temperature is a reading on the scale. A rise moves up the scale and a fall moves down.",
    [
      thermometer(
        "scale",
        "Set the thermometer halfway between 20 °C and 30 °C.",
        10,
        25,
        "The interval is ten degrees wide. Its midpoint is 25 °C.",
      ),
      thermometer(
        "warm",
        "Water starts at 18 °C and warms by 7 °C. Show the final reading.",
        18,
        25,
        "Warming increases the reading. 18 + 7 = 25 °C.",
      ),
      thermometer(
        "cool",
        "A drink cools from 32 °C by 9 °C. Show its new temperature.",
        32,
        23,
        "Cooling decreases the reading. 32 − 9 = 23 °C.",
      ),
    ],
  );

  const cell: Context = {
    track: "BECE",
    subject: "Science",
    topic: "Plant cells",
  };
  const parts = ["Nucleus", "Chloroplast", "Vacuole"];
  const cellStep = (
    focus: number,
    prompt: string,
    why: string,
    hints: [string, string, string],
  ) =>
    item(
      cell,
      "eden-study-cell-" + focus,
      prompt,
      { widgetType: "diagram_label", diagram: "cell", focus, options: parts },
      parts[focus],
      why,
      hints,
      "foundation",
    );
  makeCourse(
    cell,
    "bece-plant-cell",
    "Inside a leaf cell",
    "Label three structures in a simplified leaf cell and connect each to its function.",
    "The nucleus holds genetic information, chloroplasts capture light and the central vacuole contains cell sap.",
    [
      cellStep(
        0,
        "Label the circled structure that contains most of the cell’s genetic information.",
        "The nucleus contains the chromosomes and helps regulate cell activities.",
        [
          "Look inside the dotted oval. This structure has a smaller, darker dot inside it.",
          "Which organelle contains chromosomes?",
          "Compare the round structure with the green ovals and the large central space.",
        ],
      ),
      cellStep(
        1,
        "Label the circled structure that absorbs light for photosynthesis.",
        "A chloroplast contains chlorophyll, a pigment that absorbs light.",
        [
          "Look at the small green structure with stacks inside it.",
          "Photosynthesis uses light to help make sugars.",
          "Which structure contains the green pigment chlorophyll?",
        ],
      ),
      cellStep(
        2,
        "Label the large central compartment containing cell sap.",
        "The central vacuole contains cell sap. Water in it helps keep plant cells firm.",
        [
          "Find the large pale compartment inside the cell.",
          "Water and dissolved substances collect in this compartment.",
          "Look for the storage space occupying much of the centre.",
        ],
      ),
    ],
  );

  const electricity = (
    ctx: Context,
    id: string,
    title: string,
    volts: number,
    targets: number[],
    advanced = false,
  ) => {
    const lessons = targets.map((r, i) => {
      const amps = volts / r;
      return item(
        ctx,
        "eden-study-" + id + "-" + i,
        advanced
          ? `With a ${volts} V supply, set the resistance and switch to draw ${amps} A.`
          : `Use a ${r} Ω resistor and complete the circuit. Observe the current.`,
        { widgetType: "circuit_lab", volts },
        "1," + r,
        `The closed path carries current. For an ideal ${r} Ω resistor, I = V ÷ R = ${volts} ÷ ${r} = ${amps} A.`,
        [
          "Trace the loop. Can current flow through a gap?",
          "Close the switch, then change the resistance while watching the ammeter.",
          advanced
            ? "Use R = V ÷ I to find the required resistance, then check the meter."
            : "Read the resistance marked beside the resistor and compare it to the requested value.",
        ],
        advanced ? "challenge" : "application",
      );
    });
    makeCourse(
      ctx,
      id,
      title,
      "Use a switch and a resistor to control current in an ideal DC circuit.",
      "With a closed path and a fixed voltage, doubling the resistance halves the current.",
      lessons,
    );
  };
  const secondary: Context = {
    track: "BECE",
    subject: "Science",
    topic: "Electric circuits",
  };
  electricity(
    secondary,
    "bece-circuit-bench",
    "Build a closed circuit",
    8,
    [2, 4, 8],
  );
  electricity(
    secondary,
    "bece-circuit-current",
    "Set a target current",
    4,
    [8, 4, 2],
    true,
  );
  electricity(
    { track: "WASSCE", subject: "Science", topic: "Current and resistance" },
    "wassce-ohmic-load",
    "Investigate Ohm’s law",
    12,
    [4, 8, 2],
    true,
  );

  const chem: Context = {
    track: "WASSCE",
    subject: "Chemistry",
    topic: "Conservation of atoms",
  };
  const equations = [
    ["water", "2,1,2"],
    ["magnesia", "2,1,2"],
    ["rust", "4,3,2"],
  ] as const;
  makeCourse(
    chem,
    "wassce-atom-ledger",
    "Balance atoms on both sides",
    "Adjust whole-number coefficients and compare the live atom totals.",
    "Coefficients multiply complete formulas. Equal totals for every element show conservation of atoms.",
    equations.map(([reaction, key]) => {
      const s = reactions[reaction].species;
      return item(
        chem,
        "eden-study-atom-" + reaction,
        `Balance ${s[0]} + ${s[1]} → ${s[2]} using the smallest whole-number coefficients.`,
        { widgetType: "atom_balance", reaction },
        key,
        `The coefficients ${key.replaceAll(",", ", ")} give the same number of atoms of each element on both sides.`,
        [
          "Compare one row of the atom table at a time.",
          "Changing a coefficient multiplies every atom in that formula. Observe both rows after a change.",
          "Find a common multiple of the oxygen counts. Then balance the other element and reduce the coefficients if possible.",
        ],
        "challenge",
      );
    }),
  );

  const kitchen: Context = {
    track: "NPSE",
    subject: "General Paper",
    module: "Home Economics",
    topic: "Kitchen routines",
  };
  makeCourse(
    kitchen,
    "npse-kitchen-routines",
    "Plan a clean kitchen",
    "Match kitchen actions to their purpose, then put a short routine in order.",
    "Clean hands and surfaces, separate raw food from ready-to-eat food, and store perishable food promptly.",
    [
      item(
        kitchen,
        "eden-study-kitchen-match",
        "Match each kitchen action to its purpose.",
        {
          widgetType: "match",
          left: [
            "Wash hands with soap",
            "Separate raw meat",
            "Cover stored food",
          ],
          options: [
            "Keep flies away",
            "Remove dirt and germs",
            "Avoid cross-contamination",
          ],
        },
        "1,2,0",
        "Handwashing removes dirt and germs. Separate boards help prevent cross-contamination. Covers keep flies away.",
        "Think about the problem each action prevents.",
      ),
      item(
        kitchen,
        "eden-study-kitchen-order",
        "Arrange the stages for preparing fruit to serve.",
        {
          widgetType: "sequence",
          tokens: [
            "Serve on a clean plate",
            "Wash hands",
            "Rinse fruit with safe water",
            "Cut on a clean board",
          ],
        },
        "1,2,3,0",
        "Clean hands and fruit before cutting. Use a clean board and plate.",
        "Which actions happen before the fruit touches the board?",
      ),
      item(
        kitchen,
        "eden-study-kitchen-tools",
        "Match each task with a suitable tool.",
        {
          widgetType: "match",
          left: [
            "Measure a small volume",
            "Drain cooked rice",
            "Protect hands from a hot dish",
          ],
          options: ["Dry oven mitts", "Measuring spoon", "Colander"],
        },
        "1,2,0",
        "A spoon measures, a colander drains and dry oven mitts insulate hands.",
        "What function does each tool perform?",
      ),
    ],
  );
}
