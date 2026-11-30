import { choice, item, makeCourse, type Context } from "./study-content";

export function addReasoning() {
  const base = { track: "NPSE", subject: "Quantitative Reasoning" };
  const sequences = { ...base, topic: "Number sequences" };
  makeCourse(
    sequences,
    "npse-number-sequences",
    "Spot a constant step",
    "Find the change between neighbours, then test it on a second pair.",
    "A constant difference repeats between every adjacent pair.",
    [99, 100, 101, 102, 103],
  );
  const patterns: [
    string,
    string,
    string,
    string,
    [string, string, string][],
  ][] = [
    [
      "operands",
      "Missing operations",
      "Undo a change",
      "Inverse operations reverse each other.",
      [
        ["A number plus 9 gives 23. What is the number?", "14", "23 − 9 = 14."],
        ["A number was tripled to make 21. Find it.", "7", "21 ÷ 3 = 7."],
        [
          "Subtracting 8 from a number gives 11. Which number?",
          "19",
          "Undo subtraction by adding 8 to 11.",
        ],
        [
          "Double a number, then add 1, to get 15. Find the number.",
          "7",
          "Undo the last operation first: (15 − 1) ÷ 2 = 7.",
        ],
      ],
    ],
    [
      "machines",
      "Number analogies",
      "Use a number machine",
      "A valid rule must fit each input-output pair.",
      [
        [
          "A machine adds 4. If 3 becomes 7, what does 9 become?",
          "13",
          "9 + 4 = 13.",
        ],
        [
          "A machine doubles, then subtracts 1. What output comes from 6?",
          "11",
          "2 × 6 − 1 = 11.",
        ],
        [
          "A machine multiplies by 3 and adds 2. What output comes from 4?",
          "14",
          "3 × 4 + 2 = 14.",
        ],
        [
          "A machine squares its positive input. Which input gives 49?",
          "7",
          "7 × 7 = 49.",
        ],
      ],
    ],
    [
      "grouping",
      "Grouping",
      "Count groups and leftovers",
      "Distinguish the count of complete groups from the objects left over.",
      [
        [
          "How many complete groups of 4 can you make from 18 counters?",
          "4",
          "Four groups use 16 counters. Two remain.",
        ],
        [
          "When 29 beads are put into groups of 5, how many beads remain?",
          "4",
          "5 × 5 = 25 and 29 − 25 = 4.",
        ],
        [
          "Pupils sit in rows of 6. How many rows are needed for 20 pupils?",
          "4",
          "Three rows seat 18, so one more row is needed.",
        ],
        [
          "Three full trays hold 8 mangoes each. Five mangoes are loose. How many mangoes are there?",
          "29",
          "3 × 8 + 5 = 29.",
        ],
      ],
    ],
    [
      "grids",
      "Number grids",
      "Find the missing grid entry",
      "Apply the same row rule to each row and check the result.",
      [
        [
          "Each row totals 15. The last row is 4, 6, __. Find the missing entry.",
          "5",
          "15 − 4 − 6 = 5.",
        ],
        [
          "In every row the third number is twice the first plus the second. Complete 3, 5, __.",
          "11",
          "2 × 3 + 5 = 11.",
        ],
        [
          "The last entry is the product of the first two entries. Complete 7, __, 42.",
          "6",
          "42 ÷ 7 = 6.",
        ],
        [
          "Each column totals 21. One column contains 9, __, 5. Find the missing entry.",
          "7",
          "21 − 9 − 5 = 7.",
        ],
      ],
    ],
  ];
  for (const [id, topic, title, recap, items] of patterns) {
    const ctx = { ...base, topic };
    makeCourse(
      ctx,
      "npse-reason-" + id,
      title,
      "Test the rule on the given numbers, then use it to fill the missing position.",
      recap,
      items.map(([prompt, key, why], i) =>
        item(
          ctx,
          "eden-study-reason-" + id + "-" + i,
          prompt,
          { widgetType: "entry", rule: "number", label: "Missing number" },
          key,
          why,
          "Which operation connects the known values?",
          i === 3 ? "challenge" : "application",
        ),
      ),
    );
  }
  const vbase = { track: "NPSE", subject: "Verbal Reasoning" };
  const rows: [string, string, string, number[], [string, string, string][]][] =
    [
      [
        "analogies",
        "Complete an analogy",
        "Say the relationship in the first pair and use the same relationship in the second.",
        [170, 173],
        [
          [
            "A writer uses a pen as a painter uses a ___.",
            "brush|wall|book",
            "A brush is the painter’s tool.",
          ],
          [
            "A calf is to a cow as a lamb is to a ___.",
            "sheep|goat|hen",
            "Both pairs name a young animal and its adult.",
          ],
        ],
      ],
      [
        "sort",
        "Sort words into groups",
        "Choose one category that describes all but one item.",
        [171],
        [
          [
            "Which item is outside the group of tools?",
            "Mango|Saw|Spanner",
            "A mango is a fruit. A saw and a spanner are tools.",
          ],
          [
            "Which word is outside the group of actions?",
            "Window|Climb|Carry",
            "Window names an object and the other words name actions.",
          ],
          [
            "Which word is outside the group of months?",
            "Monday|April|August",
            "Monday names a weekday.",
          ],
        ],
      ],
      [
        "dictionary",
        "Find dictionary order",
        "Compare letters from left to right until two words differ.",
        [172],
        [
          [
            "Which comes first alphabetically?",
            "branch|bread|brick",
            "After br, a comes before e and i.",
          ],
          [
            "Which comes last alphabetically?",
            "storm|stamp|steam",
            "After st, o comes after a and e.",
          ],
          [
            "Which word comes between bag and ban?",
            "bake|bat|bee",
            "The third letter k falls between g and n.",
          ],
        ],
      ],
      [
        "meanings",
        "Recognise matching meanings",
        "Check whether replacing a word preserves its meaning in the sentence.",
        [174],
        [
          [
            "Which pair express similar feelings?",
            "glad / happy|glad / tired|quiet / loud",
            "Glad and happy both express pleasure.",
          ],
          [
            "Which word matches ‘quick’ in ‘a quick reply’?",
            "prompt|late|silent",
            "A prompt reply arrives quickly.",
          ],
          [
            "Which pair are opposites?",
            "arrive / depart|start / begin|large / big",
            "Arrive means to reach a place and depart means to leave it.",
          ],
        ],
      ],
      [
        "word-parts",
        "Build words from their parts",
        "Check how adding a prefix or ending changes meaning or grammatical role.",
        [],
        [
          [
            "Add un- to kind. What does the new word mean?",
            "Not kind|Very kind|Kind again",
            "The prefix un- can negate the meaning.",
          ],
          [
            "Which word means to read again?",
            "reread|reader|reading",
            "The prefix re- can mean again.",
          ],
          [
            "Which word names a person who teaches?",
            "teacher|teaching|taught",
            "The ending -er can name a person who performs an action.",
          ],
          [
            "Which base word is inside ‘careless’?",
            "care|lesser|carer",
            "The ending -less means without. Careless means without care.",
          ],
        ],
      ],
    ];
  for (const [id, title, objective, refs, items] of rows) {
    const ctx: Context = { ...vbase, topic: title };
    makeCourse(ctx, "npse-verbal-" + id, title, objective, objective, [
      ...refs,
      ...items.map(([p, o, w], i) =>
        choice(ctx, "verbal-" + id + "-" + i, p, o.split("|"), w, objective),
      ),
    ]);
  }
}
