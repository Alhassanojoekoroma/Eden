import {
  anchor,
  fixtures as original,
  validateFixture,
  type Fixture,
} from "./content";
import type { Lesson } from "@/lesson/contracts";

type Input = {
  id: string;
  track: string;
  subject: string;
  topic: string;
  title: string;
  prompt: string;
  widget:
    | Omit<
        Extract<Lesson, { widgetType: "choice" }>,
        "sceneObjects" | "id" | "version" | "prompt" | "title"
      >
    | { widgetType: "sequence"; tokens: string[] }
    | {
        widgetType: "diagram_label";
        diagram: "plant" | "water" | "circuit";
        focus: number;
        options: string[];
      }
    | { widgetType: "match"; left: string[]; options: string[] }
    | { widgetType: "graph"; maximum: number; points: number };
  key: string[];
  hints: [string, string, string];
  why: string;
  focus: string;
  position: number;
};
function originalExercise(i: Input): Fixture & { position: number } {
  const sceneObjects = [
    anchor("focus-region", i.focus, [
      "point_to",
      "highlight",
      "outline",
      "label",
      "ghost_drag",
    ]),
    anchor("answer-input", "Your response", [
      "point_to",
      "highlight",
      "outline",
      "set_expression",
    ]),
  ];
  const lesson = {
    id: "lesson-" + i.id,
    version: 1,
    title: i.title,
    prompt: i.prompt,
    ...i.widget,
    sceneObjects,
  } as Lesson;
  const f = validateFixture({
    track: i.track,
    subject: i.subject,
    topicId: i.id,
    topic: i.topic,
    source: "EDEN original local preview · " + i.title,
    lesson,
    rubric: {
      expected: i.key,
      misconception: i.widget.widgetType.toUpperCase() + "_RELATION",
      hints: i.hints.map((caption, index) => ({
        caption,
        target: index === 2 ? "answer-input" : "focus-region",
      })),
      explanation: i.why,
    },
  });
  return { ...f, position: i.position };
}
const items: Input[] = [
  {
    id: "npse-sentence",
    track: "NPSE",
    subject: "English",
    topic: "Word order",
    title: "Build a sentence",
    prompt: "Build a sentence about the market.",
    widget: {
      widgetType: "sequence",
      tokens: ["opens", "The market", "early."],
    },
    key: ["1,0,2"],
    hints: [
      "Which words name the place?",
      "Place the action after the subject.",
      "Read your words from left to right.",
    ],
    why: "The market is the subject. The complete sentence is ‘The market opens early.’",
    focus: "Sentence strip",
    position: 20,
  },
  {
    id: "npse-plant",
    track: "NPSE",
    subject: "Science",
    topic: "Plants",
    title: "Parts of a plant",
    prompt: "Label the part below the soil.",
    widget: {
      widgetType: "diagram_label",
      diagram: "plant",
      focus: 0,
      options: ["Leaf", "Roots", "Stem"],
    },
    key: ["Roots"],
    hints: [
      "Look below the soil line.",
      "This part takes in water.",
      "Move its name to the label box.",
    ],
    why: "Roots take in water from the soil and anchor the plant.",
    focus: "Outlined plant part",
    position: 10,
  },
  {
    id: "npse-materials",
    track: "NPSE",
    subject: "Science",
    topic: "Materials",
    title: "Match everyday materials",
    prompt: "Match each object to its material.",
    widget: {
      widgetType: "match",
      left: ["Glass jar", "Wooden stool", "Iron nail"],
      options: ["Metal", "Glass", "Wood"],
    },
    key: ["1,2,0"],
    hints: [
      "Start with one object you recognise.",
      "Think about what each object is made from.",
      "Give each material one place.",
    ],
    why: "A glass jar is glass, a wooden stool is wood, and an iron nail is metal.",
    focus: "Objects to match",
    position: 20,
  },
  {
    id: "bece-clauses",
    track: "BECE",
    subject: "English",
    topic: "Sentence structure",
    title: "Order the clauses",
    prompt: "Build a sentence that starts with a reason.",
    widget: {
      widgetType: "sequence",
      tokens: ["we waited", "Because it rained,", "inside."],
    },
    key: ["1,0,2"],
    hints: [
      "Find the words that introduce a reason.",
      "Look for the comma between the two parts.",
      "Read the whole sentence once.",
    ],
    why: "Because introduces the reason. ‘We waited inside’ gives the result.",
    focus: "Sentence strip",
    position: 10,
  },
  {
    id: "bece-water",
    track: "BECE",
    subject: "Science",
    topic: "The water cycle",
    title: "Water changing state",
    prompt: "Label the upward movement from the water.",
    widget: {
      widgetType: "diagram_label",
      diagram: "water",
      focus: 0,
      options: ["Condensation", "Evaporation", "Precipitation"],
    },
    key: ["Evaporation"],
    hints: [
      "Follow the arrow leaving the water.",
      "Liquid is changing into vapour.",
      "Choose the name of that change.",
    ],
    why: "Evaporation changes liquid water into water vapour. Condensation forms droplets from vapour.",
    focus: "Arrow above the water",
    position: 10,
  },
  {
    id: "bece-coordinates",
    track: "BECE",
    subject: "Mathematics",
    topic: "Coordinates",
    title: "Place a point",
    prompt: "Mark the point (3, 2).",
    widget: { widgetType: "graph", maximum: 5, points: 1 },
    key: ["3,2"],
    hints: [
      "Start at the origin.",
      "The horizontal coordinate comes first.",
      "Check the height of your point.",
    ],
    why: "Move three units right along x, then two units up along y.",
    focus: "Coordinate grid",
    position: 20,
  },
  {
    id: "wassce-order",
    track: "WASSCE",
    subject: "English",
    topic: "Cohesion",
    title: "Build a contrast",
    prompt: "Arrange the words to express a contrast.",
    widget: {
      widgetType: "sequence",
      tokens: ["the match", "Despite the rain,", "continued."],
    },
    key: ["1,0,2"],
    hints: [
      "Find the phrase that signals a contrast.",
      "The comma separates the opening phrase.",
      "Which words form the main clause?",
    ],
    why: "‘Despite the rain’ introduces the contrast. ‘The match continued’ is the main clause.",
    focus: "Sentence strip",
    position: 20,
  },
  {
    id: "wassce-purpose",
    track: "WASSCE",
    subject: "English",
    topic: "Reading for purpose",
    title: "Identify the writer’s purpose",
    prompt:
      "“Please return borrowed books by Friday.” What is the writer doing?",
    widget: {
      widgetType: "choice",
      options: ["Making a request", "Describing a place", "Telling a story"],
    },
    key: ["Making a request"],
    hints: [
      "Look at the opening word.",
      "What does the writer want the reader to do?",
      "Choose the purpose that fits.",
    ],
    why: "‘Please return’ asks the reader to take an action.",
    focus: "Answer choices",
    position: 30,
  },
  {
    id: "wassce-gradient",
    track: "WASSCE",
    subject: "Mathematics",
    topic: "Graphs",
    title: "Draw a line segment",
    prompt: "Join (1, 2) and (4, 5) on the grid.",
    widget: { widgetType: "graph", maximum: 6, points: 2 },
    key: ["1,2|4,5", "4,5|1,2"],
    hints: [
      "Locate one endpoint at a time.",
      "Read x first, then y.",
      "Check both ends of your segment.",
    ],
    why: "The segment joins the two marked coordinate pairs. Its rise and run are both three.",
    focus: "Coordinate grid",
    position: 10,
  },
  {
    id: "wassce-circuit",
    track: "WASSCE",
    subject: "Science",
    topic: "Electric circuits",
    title: "Read a circuit symbol",
    prompt: "Label the circled component.",
    widget: {
      widgetType: "diagram_label",
      diagram: "circuit",
      focus: 0,
      options: ["Cell", "Lamp", "Switch"],
    },
    key: ["Lamp"],
    hints: [
      "Look inside the circled component.",
      "Notice the crossed lines inside its circle.",
      "Match the symbol to its name.",
    ],
    why: "A circle containing a cross represents a lamp in this circuit.",
    focus: "Circled circuit component",
    position: 10,
  },
];
const exercises = items.map(originalExercise);
export const library = [
  ...original.map((f) => ({ ...f, position: 10 })),
  ...original
    .filter((f) => f.lesson.widgetType === "cloze")
    .map((f) => ({
      ...validateFixture({
        ...f,
        lesson: {
          ...f.lesson,
          version: 2,
          sceneObjects: [
            ...f.lesson.sceneObjects,
            anchor("word-slot", "Word in the gap"),
          ],
        },
      }),
      position: 10,
    })),
  ...original.flatMap((f) =>
    f.track === "WASSCE" && f.lesson.widgetType === "cloze"
      ? [
          {
            ...validateFixture({
              ...f,
              lesson: {
                ...f.lesson,
                version: 3,
                subjectText: "the supervisor",
                sceneObjects: [
                  ...f.lesson.sceneObjects,
                  anchor("word-slot", "Word in the gap"),
                ],
              },
            }),
            position: 10,
          },
        ]
      : [],
  ),
  ...exercises,
  ...exercises
    .filter((f) => f.lesson.widgetType === "graph")
    .map((f) => ({
      ...f,
      ...validateFixture({
        ...f,
        lesson: {
          ...f.lesson,
          version: 2,
          sceneObjects: [
            ...f.lesson.sceneObjects,
            anchor("graph-frame", "(x, y)", [
              "point_to",
              "draw_path",
              "set_expression",
            ]),
          ],
        },
      }),
    })),
];
