import {
  bank,
  courses,
  item,
  makeCourse,
  choice,
  type Context,
} from "./study-content";
import { addMaths } from "./study-maths";
import { addLanguageAndScience } from "./study-language-science";
import { addScienceLabs } from "./science-library";
import { addReasoning } from "./study-reasoning";
export { bank, courses };
const places: Context = {
  track: "NPSE",
  subject: "Mathematics",
  topic: "Numbers",
};
const digits = (
  id: string,
  prompt: string,
  start: string,
  focus: number,
  key: string,
  why: string,
  hint: string,
) =>
  item(
    places,
    "eden-study-" + id,
    prompt,
    { widgetType: "abacus", start, focus },
    key,
    why,
    hint,
  );
const value = (
  c: Context,
  id: string,
  prompt: string,
  key: string,
  why: string,
  hint: string,
  rule: "number" | "roots" | "pair" = "number",
) =>
  item(
    c,
    "eden-study-" + id,
    prompt,
    {
      widgetType: "entry",
      rule,
      label:
        rule === "roots"
          ? "Both roots, separated by a comma"
          : rule === "pair"
            ? "Coordinates (x, y)"
            : "Your answer",
    },
    key,
    why,
    hint,
  );
makeCourse(
  places,
  "npse-place-value",
  "Place value to millions",
  "Use the seven columns to build a number. Each place is worth ten times the place to its right.",
  "A zero holds an empty place. Multiply each digit by its place value, then add the parts.",
  [
    digits(
      "build-millions",
      "Build 2,415,307 on the abacus.",
      "2015307",
      1,
      "2415307",
      "Four beads in the hundred-thousands column contribute 400,000.",
      "Which column sits just to the right of millions?",
    ),
    value(
      places,
      "four-value",
      "In 2,415,307, what value does the digit 4 represent?",
      "400000",
      "Four hundred-thousands make 400,000.",
      "Count left from ones to the sixth column.",
    ),
    digits(
      "zero-columns",
      "Build 1,203,045. Keep the empty places.",
      "1203040",
      2,
      "1203045",
      "The ten-thousands and hundreds columns are empty. The final 5 belongs in ones.",
      "Where must the zero stay between 2 and 3?",
    ),
    digits(
      "build-independent",
      "Build 3,052,146 on the abacus.",
      "3052006",
      2,
      "3052146",
      "Three millions, five ten-thousands, two thousands, one hundred, four tens and six ones make 3,052,146.",
      "Read one column at a time, beginning with millions.",
    ),
    value(
      places,
      "five-value",
      "In 3,052,146, what is the value of the 5?",
      "50000",
      "5 × 10,000 = 50,000.",
      "Count five places from the right, starting with ones.",
    ),
    choice(
      places,
      "expanded",
      "Which sum is the expanded form of 704,083?",
      [
        "700,000 + 4,000 + 80 + 3",
        "700,000 + 40,000 + 80 + 3",
        "70,000 + 4,000 + 800 + 3",
      ],
      "The 7 is in hundred-thousands, 4 in thousands, 8 in tens and 3 in ones.",
      "Which non-zero digit is in the thousands column?",
    ),
    choice(
      places,
      "million-compare",
      "Which number is larger?",
      ["1,000,000", "999,999"],
      "The seven-digit number has a millions place. The six-digit number has none.",
      "Compare the number of digits first.",
    ),
    7,
  ],
);
const english: Context = {
  track: "NPSE",
  subject: "English",
  topic: "Sentence construction",
};
makeCourse(
  english,
  "npse-sentence-builder",
  "Build and improve a sentence",
  "Arrange the words, then use the subject, verb and punctuation to check the meaning.",
  "Read the sentence aloud. Match its verb to its subject and its ending to its purpose.",
  [
    116,
    107,
    104,
    item(
      english,
      "eden-study-pupils-order",
      "Build a sentence about what the pupils did.",
      {
        widgetType: "sequence",
        tokens: ["plants.", "watered", "The pupils", "the"],
      },
      "2,1,3,0",
      "The pupils watered the plants. The subject comes before the action and its object.",
      "Who did the watering?",
    ),
    113,
    117,
    110,
    105,
    118,
  ],
);
const life: Context = {
  track: "NPSE",
  subject: "General Paper",
  module: "Science",
  topic: "Life cycles",
};
makeCourse(
  life,
  "npse-life-and-energy",
  "Life cycles and food chains",
  "Follow a butterfly as its body changes, then follow energy from a plant to its consumers.",
  "A butterfly changes form as it grows. A food-chain arrow points from food towards the organism receiving its energy.",
  [
    153,
    134,
    135,
    choice(
      life,
      "larva",
      "Which butterfly stage feeds and grows as a caterpillar?",
      ["Larva", "Pupa", "Adult"],
      "The caterpillar is the larva. It grows before entering the pupa stage.",
      "Look for the feeding stage before the chrysalis.",
    ),
    choice(
      life,
      "producer",
      "A rice plant makes sugars using sunlight. How is it classified in a food chain?",
      ["Producer", "Primary consumer", "Secondary consumer"],
      "The plant makes its own food using light energy, so it is a producer.",
      "Which group begins most food chains?",
    ),
    choice(
      life,
      "sunlight",
      "Where does the energy entering most food chains first come from?",
      ["Sunlight", "The soil itself", "The last consumer"],
      "Producers capture light energy from the Sun. Some energy passes on when they are eaten.",
      "What energy source do green plants use?",
    ),
    choice(
      life,
      "consumer",
      "In rice → grasshopper → frog, which animal eats the first consumer?",
      ["Frog", "Grasshopper", "Rice"],
      "The grasshopper eats rice. The frog receives energy by eating the grasshopper.",
      "Follow the arrow leaving the grasshopper.",
    ),
  ],
);
const algebra: Context = {
  track: "BECE",
  subject: "Mathematics",
  topic: "Linear equations",
};
makeCourse(
  algebra,
  "bece-linear-equations",
  "Keep an equation in balance",
  "Undo one operation at a time. Doing the same thing to both sides keeps them equal.",
  "Use inverse operations to isolate x. Substitute the value into the original equation to check it.",
  [
    item(
      algebra,
      "eden-study-balance",
      "Isolate x on the balance: 2x + 3 = 11.",
      { widgetType: "balance", coefficient: 2, offset: 3, right: 11 },
      "subtract,divide",
      "Subtract 3 on both sides to get 2x = 8. Divide both sides by 2 to get x = 4. Substitution gives 2 × 4 + 3 = 11.",
      "What could you remove from both sides first?",
    ),
    ...[
      ["x7", "x + 7 = 12", "5", "12 − 7 = 5."],
      ["3x", "3x = 18", "6", "18 ÷ 3 = 6."],
      ["4x", "4x − 5 = 19", "6", "Add 5 to obtain 4x = 24, then divide by 4."],
      [
        "2x",
        "2x + 5 = 17",
        "6",
        "Subtract 5 to obtain 2x = 12, then divide by 2.",
      ],
      [
        "both",
        "5x + 2 = 3x + 10",
        "4",
        "Subtract 3x and 2 on both sides. Then 2x = 8.",
      ],
    ].map(([id, eq, key, why]) =>
      value(
        algebra,
        "linear-" + id,
        "Find x: " + eq + ".",
        key,
        why,
        "Which inverse operation preserves equality?",
      ),
    ),
  ],
);
const quad: Context = {
  track: "WASSCE",
  subject: "Mathematics",
  topic: "Quadratic equations",
};
makeCourse(
  quad,
  "wassce-quadratic-roots",
  "Quadratic roots and their graph",
  "Place points where the parabola crosses the x-axis. At these points the function has value zero.",
  "Each x-intercept corresponds to a zero factor. Substitution checks every proposed root.",
  [
    item(
      quad,
      "eden-study-parabola",
      "Mark both x-intercepts of y = x² − 5x + 6.",
      { widgetType: "graph", maximum: 6, points: 2, quadratic: [1, -5, 6] },
      "2,0|3,0",
      "The curve crosses at (2, 0) and (3, 0). The factors are (x − 2)(x − 3).",
      "What is the y-coordinate of a point on the x-axis?",
    ),
    78,
    choice(
      quad,
      "quad-factors",
      "Which expression factors x² − 7x + 12?",
      ["(x − 3)(x − 4)", "(x + 3)(x + 4)", "(x − 2)(x − 6)"],
      "−3 and −4 multiply to 12 and add to −7.",
      "Check the constant and the coefficient of x.",
    ),
    value(
      quad,
      "difference-squares",
      "Find both roots of x² − 9 = 0.",
      "-3,3",
      "(x − 3)(x + 3) = 0 gives −3 and 3.",
      "Which two numbers have a square of 9?",
      "roots",
    ),
    value(
      quad,
      "mixed-roots",
      "Find both roots of x² + x − 6 = 0.",
      "-3,2",
      "(x + 3)(x − 2) = 0 gives −3 and 2.",
      "Find two integers with product −6 and sum 1.",
      "roots",
    ),
    88,
    value(
      quad,
      "axis-crossings",
      "Give the two x-values where y = x² − 4 meets the x-axis.",
      "-2,2",
      "The intercepts are (−2, 0) and (2, 0). Both x-values have square 4.",
      "At a crossing, set y equal to zero.",
      "roots",
    ),
  ],
);

addMaths();
addLanguageAndScience();
addReasoning();
for (const track of ["NPSE", "BECE", "WASSCE"]) {
  const entries = bank.filter((row) => row.track === track);
  const subjects = [...new Set(entries.map((row) => row.subject))];
  for (const subject of ["Mixed subjects", ...subjects]) {
    const pool =
      subject === "Mixed subjects"
        ? subjects.map((s) => entries.find((r) => r.subject === s)!)
        : entries.filter((r) => r.subject === subject);
    const uniqueTopics = [...new Map(pool.map((r) => [r.topic, r])).values()];
    const selection = [...new Set([...uniqueTopics, ...pool])].slice(0, 5);
    if (selection.length >= 3)
      makeCourse(
        {
          track,
          subject: subject === "Mixed subjects" ? "Mathematics" : subject,
          topic: "Mixed practice",
        },
        track.toLowerCase() + "-" + subject.toLowerCase().replaceAll(" ", "-"),
        subject === "Mixed subjects"
          ? "Mixed practice"
          : subject + " mixed practice",
        "Work through this short original practice set. Each question checks a different part of your understanding.",
        "Use the topic filter to revisit any questions that needed a second attempt.",
        selection.map((r) => r.lesson.id),
        true,
      );
  }
}
// Append new lessons after the original mixed sets so existing versions keep their question order.
addScienceLabs();
