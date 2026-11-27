import { item, makeCourse, type Context } from "./study-content";

type Example = [prompt: string, key: string, explanation: string];
function numericUnit(
  track: string,
  subject: string,
  id: string,
  topic: string,
  title: string,
  objective: string,
  recap: string,
  hint: string,
  examples: Example[],
  starter: number[] = [],
) {
  const ctx = { track, subject, topic };
  const refs = examples.map(([prompt, key, why], i) =>
    item(
      ctx,
      "eden-study-" + id + "-" + (i + 1),
      prompt,
      { widgetType: "entry", rule: "number", label: "Your answer" },
      key,
      why,
      hint,
      i === examples.length - 1
        ? "challenge"
        : i === 0
          ? "foundation"
          : "application",
    ),
  );
  makeCourse(
    ctx,
    id,
    title,
    objective,
    recap,
    [...starter.slice(0, 2), ...refs, ...starter.slice(2)].slice(0, 9),
  );
}
export function addMaths() {
  const primary = "NPSE",
    middle = "BECE",
    upper = "WASSCE",
    maths = "Mathematics";
  const originalUnits: [
    string,
    string,
    string,
    string,
    string,
    number[],
    Example[],
  ][] = [
    [
      "rounding",
      "Approximations",
      "Round and estimate",
      "Locate the two nearest multiples. Compare their distances to the number.",
      "At the halfway point for positive whole numbers, round to the larger multiple.",
      [8, 9, 10, 11, 12],
      [
        [
          "A lorry carries 2,450 bricks. Round to the nearest hundred.",
          "2500",
          "2,450 is halfway between 2,400 and 2,500. Round up to 2,500.",
        ],
      ],
    ],
    [
      "percent",
      "Percentages",
      "Percentages of groups",
      "Split a quantity into hundredths, then take the required number of parts.",
      "A percentage is a fraction with denominator 100.",
      [19, 20, 21, 22, 23],
      [
        [
          "A club saves NLe 80. How many leones are 15% of its savings?",
          "12",
          "10% is 8 and 5% is 4. Together they make NLe 12.",
        ],
      ],
    ],
    [
      "line-angles",
      "Angles",
      "Angles on a straight line",
      "Imagine turning halfway around a point. The two adjacent angles total 180°.",
      "Subtract a known adjacent angle from 180° to find its partner.",
      [27, 28, 29, 30, 31],
      [
        [
          "Two equal adjacent angles fill a straight line. How many degrees is each?",
          "90",
          "Each is half of 180°, which is 90°.",
        ],
      ],
    ],
    [
      "area",
      "Area and perimeter",
      "Measure area and boundary",
      "Cover a rectangle with squares, then trace its boundary. These measure different things.",
      "Area is length times width. Perimeter is twice the sum of length and width.",
      [33, 34, 35, 36, 37],
      [
        [
          "A fence encloses a rectangle 7 m long with perimeter 22 m. How many metres wide is it?",
          "4",
          "Half the perimeter is 11 m. Subtract the 7 m length to find the width.",
        ],
      ],
    ],
    [
      "factors",
      "Factors and multiples",
      "Make equal groups",
      "Find a group size that divides every quantity without a remainder.",
      "The highest common factor is the largest whole number that divides every quantity.",
      [43, 44, 45, 46, 47],
      [
        [
          "There are 24 blue beads and 36 green beads. What is the largest number of identical packs using every bead?",
          "12",
          "Each of 12 packs gets 2 blue beads and 3 green beads. No larger number divides both quantities.",
        ],
      ],
    ],
    [
      "commerce",
      "Commerce",
      "Profit at the market",
      "Compare what a trader receives with what the trader paid.",
      "Profit is selling price minus cost. If the cost is larger, the difference is a loss.",
      [48, 49, 50, 51, 52],
      [
        [
          "A trader pays NLe 70 for a basket and sells it for NLe 64. How many leones did the trader lose?",
          "6",
          "The cost exceeds the selling price by 70 − 64 = 6.",
        ],
      ],
    ],
    [
      "volume",
      "Volume and capacity",
      "Count layers of cubes",
      "Imagine covering the base with unit cubes and stacking equal layers.",
      "Multiply length, width and height in the same unit. A cubic centimetre is one millilitre.",
      [53, 54, 55, 56],
      [
        [
          "A container holds 30 cubic centimetres. How many millilitres can it hold?",
          "30",
          "Each cubic centimetre holds one millilitre.",
        ],
        [
          "A box has volume 60 cm³ and base area 15 cm². How many centimetres high is it?",
          "4",
          "Four layers of 15 unit cubes make a volume of 60 cm³.",
        ],
      ],
    ],
  ];
  for (const [
    id,
    topic,
    title,
    objective,
    recap,
    refs,
    examples,
  ] of originalUnits)
    numericUnit(
      primary,
      maths,
      "npse-" + id,
      topic,
      title,
      objective,
      recap,
      "Which quantity and unit does the question ask for?",
      examples,
      refs,
    );
  const frac: Context = { track: primary, subject: maths, topic: "Fractions" };
  makeCourse(
    frac,
    "npse-equivalent-fractions",
    "Equivalent fractions",
    "Shade equal parts before changing the written fraction.",
    "Dividing numerator and denominator by the same factor preserves the share.",
    [
      item(
        frac,
        "eden-study-four-sixths",
        "Shade four sixths of the strip.",
        { widgetType: "fraction_shading", parts: 6 },
        "4",
        "Four of six equal parts cover the same share as two thirds.",
        "How many equal pieces make the whole?",
        "foundation",
        "equal-parts",
      ),
      13,
      14,
      15,
      16,
      17,
    ],
  );
  numericUnit(
    primary,
    maths,
    "npse-ratio",
    "Ratio and proportion",
    "Share in a ratio",
    "Count equal shares before calculating how much each person receives.",
    "Add the ratio parts, divide the total by that count and multiply by the requested parts.",
    "How many equal shares make the total?",
    [
      [
        "Share 18 oranges in the ratio 1 : 2. How many go in the smaller share?",
        "6",
        "Three parts equal 18 oranges. One part is 6.",
      ],
      [
        "A fruit drink uses water and juice in the ratio 3 : 1. How many cups of water go with 2 cups of juice?",
        "6",
        "Doubling the juice from 1 to 2 doubles the water from 3 to 6.",
      ],
      [
        "Share NLe 35 in the ratio 2 : 5. How many leones are in the larger share?",
        "25",
        "Seven equal parts give NLe 5 per part. Five parts make NLe 25.",
      ],
      [
        "Four blue tiles go with six green tiles. At the same ratio, how many green tiles go with ten blue tiles?",
        "15",
        "Two blue tiles go with three green tiles. Ten blue requires 5 × 3 green.",
      ],
    ],
  );
  numericUnit(
    primary,
    maths,
    "npse-decimals",
    "Decimals",
    "Work with tenths and hundredths",
    "Line up the decimal points so each column has one place value.",
    "Zeros to the right of a decimal fraction preserve its value.",
    "Align ones with ones and tenths with tenths.",
    [
      [
        "What is the value of the 7 in 4.72?",
        "0.7",
        "The 7 is in the tenths place.",
      ],
      [
        "A ribbon is 1.25 m long. Add 0.4 m. Give the total in metres.",
        "1.65",
        "1.25 + 0.40 = 1.65.",
      ],
      [
        "A bottle holds 2 litres. How many litres remain after pouring out 0.75 litre?",
        "1.25",
        "2.00 − 0.75 = 1.25.",
      ],
      [
        "Which decimal is halfway between 0.6 and 0.7?",
        "0.65",
        "The gap is 0.10. Add half the gap, 0.05, to 0.60.",
      ],
    ],
  );
  numericUnit(
    primary,
    maths,
    "npse-averages",
    "Mean, mode and median",
    "Describe a set of scores",
    "Sort the scores and decide whether the question asks for the centre, an equal share or a frequency.",
    "The mean uses the total, the median uses position and the mode uses frequency.",
    "Try arranging the values in order.",
    [
      [
        "Find the mean of 4, 6 and 8.",
        "6",
        "The total is 18. Dividing by 3 gives 6.",
      ],
      [
        "Find the median of 8, 3, 10, 5 and 7.",
        "7",
        "In order they are 3, 5, 7, 8, 10. The middle score is 7.",
      ],
      ["Find the mode of 6, 2, 6, 8 and 4.", "6", "Only 6 occurs twice."],
      [
        "Four scores have mean 7. Three scores are 5, 6 and 8. Find the fourth.",
        "9",
        "The total must be 28. The known scores add to 19, leaving 9.",
      ],
    ],
  );
  numericUnit(
    middle,
    maths,
    "bece-right-triangles",
    "Pythagoras",
    "The longest side of a right triangle",
    "Use the square on each shorter side to find the square on the longest side.",
    "Only a right triangle satisfies this rule for its two legs and hypotenuse.",
    "Which side is opposite the right angle?",
    [
      [
        "A 10 m ladder forms the hypotenuse of a right triangle. Its foot is 6 m from the wall. How high does it reach, in metres?",
        "8",
        "The height squared is 100 − 36 = 64. Its positive square root is 8.",
      ],
    ],
    [67, 68, 69, 70, 71],
  );
  numericUnit(
    middle,
    maths,
    "bece-expressions",
    "Algebraic expressions",
    "Substitute into expressions",
    "Replace every occurrence of the variable, keeping multiplication and addition in the correct order.",
    "Substitution turns an expression into a calculation. Brackets protect the sign of a negative value.",
    "What number replaces the letter?",
    [["Evaluate 3x − 2 when x = −4.", "-14", "3 × (−4) − 2 = −12 − 2 = −14."]],
    [73, 74, 75, 76, 77],
  );
  numericUnit(
    upper,
    maths,
    "wassce-sequences",
    "Sequences",
    "Arithmetic progressions",
    "Build a term from the first value and the number of equal jumps.",
    "The nth term is a + (n − 1)d because the first term requires zero jumps.",
    "How many jumps separate the requested term from the first?",
    [
      [
        "An arithmetic progression has first term 20 and difference −3. Find its eighth term.",
        "-1",
        "20 + 7 × (−3) = −1.",
      ],
    ],
    [94, 95, 96, 97, 98],
  );
  const vertex: Context = { track: upper, subject: maths, topic: "Graphs" };
  makeCourse(
    vertex,
    "wassce-vertices",
    "Locate a parabola’s vertex",
    "Read horizontal and vertical shifts in vertex form. The bracket vanishes at the vertex.",
    "For y = (x − h)² + k the turning point is (h, k).",
    [88, 89, 90, 91, 92, 93],
  );
  for (const [id, topic, title, obj, recap, hint, examples] of secondaryMath)
    numericUnit(
      id.startsWith("bece") ? middle : upper,
      maths,
      id,
      topic,
      title,
      obj,
      recap,
      hint,
      examples,
    );
}

const secondaryMath: [
  string,
  string,
  string,
  string,
  string,
  string,
  Example[],
][] = [
  [
    "bece-integers",
    "Integers",
    "Follow signed changes",
    "Picture a signed number line. A positive change moves right and a negative one moves left.",
    "Subtract the starting value from the ending value to find a signed change.",
    "On which side of zero do you finish?",
    [
      [
        "Start at −4 and move 7 places right. Where do you finish?",
        "3",
        "−4 + 7 = 3.",
      ],
      [
        "A temperature of 3 °C falls by 8 °C. What is the new reading in °C?",
        "-5",
        "3 − 8 = −5.",
      ],
      [
        "What is −6 × (−3)?",
        "18",
        "The product of two negative numbers is positive.",
      ],
      [
        "A lift moves from floor −2 to floor 5. How many floors does it climb?",
        "7",
        "5 − (−2) = 7.",
      ],
    ],
  ],
  [
    "bece-proportion",
    "Ratio",
    "Scale a recipe",
    "A proportional pair changes by the same factor. Find the amount for one unit when the factor is unclear.",
    "Equivalent ratios have the same unit rate.",
    "What amount goes with one unit?",
    [
      [
        "Three portions need 240 g of rice. How many grams make one portion?",
        "80",
        "240 ÷ 3 = 80.",
      ],
      [
        "At 80 g per portion, how many grams are needed for seven portions?",
        "560",
        "7 × 80 = 560.",
      ],
      [
        "A map scale represents 2 km per centimetre. What distance in km corresponds to 6.5 cm?",
        "13",
        "6.5 × 2 = 13.",
      ],
      [
        "If 5 notebooks cost NLe 30, how many notebooks can NLe 54 buy at that rate?",
        "9",
        "Each book costs NLe 6. 54 ÷ 6 = 9.",
      ],
    ],
  ],
  [
    "bece-shapes",
    "Mensuration",
    "Areas of composite shapes",
    "Divide the outline into rectangles whose interiors do not overlap.",
    "Add the areas of separate parts or subtract a cut-out from a larger shape.",
    "Which rectangles account for the whole area?",
    [
      [
        "A floor consists of a 6 m by 4 m rectangle and a separate 2 m by 3 m rectangle. What is the total area in m²?",
        "30",
        "24 + 6 = 30.",
      ],
      [
        "A 3 m by 2 m corner is removed from an 8 m by 5 m rectangle. Find the remaining area in m².",
        "34",
        "40 − 6 = 34.",
      ],
      [
        "A triangle has base 10 cm and perpendicular height 6 cm. Find its area in cm².",
        "30",
        "Half of 10 × 6 is 30.",
      ],
      [
        "A trapezium has parallel sides 4 cm and 8 cm, separated by 5 cm. Find its area in cm².",
        "30",
        "The mean parallel side is 6 cm. Multiply by the height of 5 cm.",
      ],
    ],
  ],
  [
    "bece-statistics",
    "Statistics",
    "Read frequency data",
    "Multiply each score by the number of times it occurs before finding its contribution.",
    "A frequency table represents repeated observations.",
    "How many observations does each row stand for?",
    [
      [
        "Three learners score 2 marks each, and two score 4 each. How many learners are recorded?",
        "5",
        "Add the frequencies 3 + 2.",
      ],
      [
        "Two learners score 3 marks each and four score 6 each. Find the total marks.",
        "30",
        "2 × 3 + 4 × 6 = 30.",
      ],
      [
        "A score of 2 occurs twice and a score of 5 occurs four times. Find the mean score.",
        "4",
        "The total is 24 across 6 scores.",
      ],
      [
        "In the ordered scores 1, 2, 2, 4, 6, 9, find the median.",
        "3",
        "Average the two middle values 2 and 4.",
      ],
    ],
  ],
  [
    "bece-chance",
    "Probability",
    "Count equally likely outcomes",
    "Count favourable outcomes and divide by the number of equally likely outcomes.",
    "Probabilities range from zero to one. A complementary event has probability one minus the original.",
    "Count outcomes before converting to a fraction.",
    [
      [
        "A fair die has six faces. Give the probability of rolling 6.",
        "1/6",
        "One of six equally likely outcomes is a six.",
      ],
      [
        "A bag holds 3 green and 2 yellow beads. Give the probability of drawing yellow at random.",
        "2/5",
        "Two of the five beads are yellow.",
      ],
      [
        "What is the probability of an even number on a fair six-sided die?",
        "1/2",
        "Three of the six faces are even.",
      ],
      [
        "Rain has probability 0.35. What is the probability of no rain?",
        "0.65",
        "The complement is 1 − 0.35 = 0.65.",
      ],
    ],
  ],
  [
    "wassce-indices",
    "Indices",
    "Simplify powers with the same base",
    "Interpret the exponent as a count of repeated factors before applying the index laws.",
    "Multiplication adds exponents and division subtracts them for the same non-zero base.",
    "Can the expression be written with a single base?",
    [
      ["In 2³ × 2⁵ = 2ⁿ, find n.", "8", "Add the exponents 3 and 5."],
      ["In 7⁹ ÷ 7⁴ = 7ⁿ, find n.", "5", "Subtract the four cancelled factors."],
      [
        "Evaluate 3⁻² as a fraction.",
        "1/9",
        "A negative exponent gives the reciprocal of 3².",
      ],
      [
        "In (5³)⁴ = 5ⁿ, find n.",
        "12",
        "Four copies of 5³ contain twelve factors of 5.",
      ],
    ],
  ],
  [
    "wassce-simultaneous",
    "Simultaneous equations",
    "Eliminate one unknown",
    "Combine the equations so that opposite coefficients cancel.",
    "A solution must satisfy both original equations.",
    "Which terms cancel when the equations are added or subtracted?",
    [
      ["If x + y = 9 and x − y = 3, find x.", "6", "Adding gives 2x = 12."],
      [
        "If 2x + y = 11 and x + y = 7, find y.",
        "3",
        "Subtracting gives x = 4. Then y = 7 − 4.",
      ],
      [
        "If 3a + b = 17 and a − b = 3, find b.",
        "2",
        "Adding gives a = 5. The second equation gives b = 2.",
      ],
      [
        "Two pens and a ruler cost NLe 17. A pen and a ruler cost NLe 11. Find the price of the ruler in NLe.",
        "5",
        "One pen costs 17 − 11 = 6, leaving 5 for the ruler.",
      ],
    ],
  ],
  [
    "wassce-probability",
    "Probability",
    "Sample without replacement",
    "Update both the favourable count and the total after removing an object.",
    "For successive draws multiply the probability at each stage.",
    "How many objects remain before the second draw?",
    [
      [
        "A bag contains 3 blue and 2 red beads. After removing one blue bead, what fraction of the remainder is blue?",
        "1/2",
        "Two of the four remaining beads are blue.",
      ],
      [
        "From 3 blue and 2 red beads, find the probability of two blue draws without replacement.",
        "3/10",
        "Multiply 3/5 by 2/4.",
      ],
      [
        "From 4 red and 2 white counters, find the probability of white then red without replacement.",
        "4/15",
        "Multiply 2/6 by 4/5.",
      ],
      [
        "A box has 4 green and 1 yellow counters. Find the probability that two draws without replacement have the same colour.",
        "3/5",
        "Only two green are possible. Multiply 4/5 by 3/4.",
      ],
    ],
  ],
  [
    "wassce-interest",
    "Financial mathematics",
    "Compare interest periods",
    "Convert the annual percent to a decimal and track the amount on which interest is earned.",
    "Simple interest uses the original principal. Compound interest uses the updated balance.",
    "Is the interest base fixed or changing?",
    [
      [
        "Find one year’s simple interest on NLe 800 at 5% in NLe.",
        "40",
        "800 × 0.05 = 40.",
      ],
      [
        "Find the total after three years of simple interest on NLe 600 at 4% per year.",
        "672",
        "Interest is 600 × 0.04 × 3 = 72. Add the principal.",
      ],
      [
        "Find the balance in NLe after two years on NLe 500 compounded annually at 10%.",
        "605",
        "500 × 1.1 × 1.1 = 605.",
      ],
      [
        "How much more interest does annual compounding earn than simple interest on NLe 1,000 at 5% for two years?",
        "2.5",
        "Compound interest is 102.50 and simple interest is 100.",
      ],
    ],
  ],
  [
    "wassce-functions",
    "Functions",
    "Evaluate and compose functions",
    "Follow the input through one function at a time, starting inside brackets.",
    "The order of composition can change the answer.",
    "What does the inner function produce?",
    [
      ["If f(x) = 3x − 4, find f(5).", "11", "3 × 5 − 4 = 11."],
      [
        "For g(x) = x² + 1 and f(x) = 2x, find g(f(3)).",
        "37",
        "f(3) = 6. Squaring and adding 1 gives 37.",
      ],
      [
        "For g(x) = x² + 1 and f(x) = 2x, find f(g(3)).",
        "20",
        "g(3) = 10, then f(10) = 20.",
      ],
      [
        "If f(x) = 4x + 3, which input gives an output of 31?",
        "7",
        "Undo the addition and the multiplication: (31 − 3) ÷ 4 = 7.",
      ],
    ],
  ],
];
