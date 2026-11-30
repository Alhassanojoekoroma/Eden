import { anchor, validateFixture } from "./content";
const rows = [
  [
    "NPSE",
    "Mathematics",
    "A town library has 608,014 books in a counting exercise. What is the value of the digit 8?",
    "8,000|80,000|800|8",
    "The 8 occupies the thousands place.",
    "npse-place-value",
  ],
  [
    "NPSE",
    "English",
    "Which question is written correctly?",
    "When will the bus leave?|When will the bus leave.|when will the bus leave?|When Will The bus Leave.",
    "A direct question starts with a capital and ends with a question mark.",
    "npse-questions",
  ],
  [
    "NPSE",
    "General Paper",
    "A bean plant is eaten by a goat. Which way should the energy arrow point?",
    "Bean plant → goat|Goat → bean plant|Soil → goat|Goat → Sun",
    "The goat receives energy from the plant it eats.",
    "npse-life-and-energy",
  ],
  [
    "NPSE",
    "Quantitative Reasoning",
    "A rule multiplies a number by 4 then adds 1. Which output belongs to 5?",
    "21|24|25|9",
    "4 × 5 + 1 = 21.",
    "npse-reason-machines",
  ],
  [
    "BECE",
    "Mathematics",
    "Solve 3x − 4 = 17.",
    "7|5|6|9",
    "Add 4 and divide both sides by 3.",
    "bece-linear-equations",
  ],
  [
    "BECE",
    "English",
    "Choose the relative pronoun: The student ___ work won is here.",
    "whose|who|which|whom",
    "Whose indicates that the work belongs to the student.",
    "bece-clauses-study",
  ],
  [
    "BECE",
    "Science",
    "What remains on filter paper when chalk and water are filtered?",
    "Chalk residue|Pure water|Dissolved salt|Water vapour",
    "Insoluble chalk particles remain on the filter.",
    "bece-mixtures",
  ],
  [
    "BECE",
    "Mathematics",
    "A fair spinner has eight equal sectors, three green. Find the probability of green.",
    "3/8|5/8|3/5|8/3",
    "Three favourable sectors out of eight give 3/8.",
    "bece-chance",
  ],
  [
    "WASSCE",
    "Mathematics",
    "Which pair gives the roots of x² − 8x + 15 = 0?",
    "3 and 5|−3 and −5|1 and 15|−1 and −15",
    "The factors (x − 3)(x − 5) vanish at 3 and 5.",
    "wassce-quadratic-roots",
  ],
  [
    "WASSCE",
    "English",
    "Which opening gives a precise purpose for a formal letter?",
    "I am writing to request the examination timetable.|Well, you know what I need.|Things are happening.|Hello again, friend!",
    "The first sentence states the requested document directly and courteously.",
    "wassce-formal",
  ],
  [
    "WASSCE",
    "Chemistry",
    "What is the amount of substance in 11 g of CO₂ with molar mass 44 g/mol?",
    "0.25 mol|4 mol|11 mol|484 mol",
    "11 ÷ 44 = 0.25 mol.",
    "wassce-moles",
  ],
  [
    "WASSCE",
    "Science",
    "Which change would improve a comparison of two kinds of lamp?",
    "Keep the measurement distance the same.|Vary the distance each time.|Use a different meter for each reading.|Record only the largest result.",
    "A constant distance removes a competing explanation for a brightness difference.",
    "wassce-inquiry",
  ],
];
export const revisionMock = rows.map(
  ([track, subject, prompt, labels, why], index) => {
    const id = "mock-revision-" + (index + 1);
    const opts = labels.split("|"),
      key = opts[0];
    const split = (index + 1) % opts.length;
    return {
      ...validateFixture({
        track,
        subject,
        topic: "Timed revision",
        topicId:
          "revision-" +
          track.toLowerCase() +
          "-" +
          subject.toLowerCase().replaceAll(" ", "-"),
        source: "EDEN original dissertation revision assessment · " + id,
        lesson: {
          id,
          version: 1,
          title: subject + " revision " + (index + 1),
          prompt,
          widgetType: "choice",
          options: [...opts.slice(split), ...opts.slice(0, split)],
          sceneObjects: [
            anchor("focus-region", "Question"),
            anchor("answer-input", "Your response"),
          ],
        },
        rubric: {
          expected: [key],
          explanation: why,
          misconception: "REVIEW_TOPIC",
          hints: [1, 2, 3].map(() => ({
            target: "focus-region",
            caption: "Read the question carefully.",
          })),
        },
      }),
      position: index + 1,
      purpose: "MOCK" as const,
    };
  },
);
const core = [
  ["english", "course-npse-vocabulary"],
  ["mathematics", "course-npse-commerce"],
  ["general-paper", "course-npse-weather"],
  ["english", "course-npse-word-classes"],
  ["english", "course-bece-time"],
  ["mathematics", "lesson-bece-angles-001"],
  ["science", "course-bece-mixtures"],
  ["mathematics", "course-bece-proportion"],
  ["english", "course-wassce-grammar"],
  ["mathematics", "lesson-wassce-gradient"],
  ["science", "lesson-wassce-circuit"],
  ["english", "lesson-wassce-purpose"],
];
export function mockReviewLink(id: string) {
  const index = Number(id.split("-").at(-1)) - 1;
  const row = rows[index];
  const target =
    id.startsWith("mock-revision-") && row
      ? [row[1].toLowerCase().replaceAll(" ", "-"), "course-" + row[5]]
      : core[index];
  return target ? "/subjects/" + target[0] + "?lesson=" + target[1] : undefined;
}
