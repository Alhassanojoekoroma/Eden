import type { Lesson, LevelId } from "./board";

type Check = [question: string, answers: string[], hint: string, reasoning: string, alternative?: string];
type Material = {
  level: LevelId; subject: string; topic: string; keywords: string[];
  idea: string; example: string; walkthrough: string; checks: [Check, Check];
};

function board(material: Material): Lesson {
  const { level, subject, topic, keywords, idea, example, walkthrough, checks } = material;
  const id = level.toLowerCase() + "-" + topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  return {
    id, level, subject, topic, title: topic, keywords: [topic.toLowerCase(), ...keywords],
    steps: [
      { do: "write", id: "concept", text: topic, style: "title", say: idea },
      { do: "write", id: "example", text: example, ink: "blue", say: walkthrough },
      ...checks.map(([question, answers, hint, reasoning, alternative], i) => ({
        do: "ask" as const, id: "check-" + (i + 1), kind: alternative ? "choice" as const : "text" as const, question,
        answers: alternative ? [answers[0]] : answers,
        ...(alternative ? { options: (i % 2 ? [alternative, answers[0]] : [answers[0], alternative]).map(label =>
          ({ id: label, label, ...(label === alternative ? { why: hint } : {}) })) } : {}),
        hints: [hint, walkthrough], explain: reasoning,
        solution: [{ do: "write" as const, text: answers[0], say: reasoning, ink: "green" as const }],
      })),
    ],
  };
}

export const classLibrary: Lesson[] = materials().map(board);

function materials(): Material[] {
  return [
    { level: "P1", subject: "English Language", topic: "First sounds", keywords: ["letter sounds", "phonics"],
      idea: "Listen to the start of a word. Say it slowly and stop after its first sound.", example: "sun → s", walkthrough: "Stretch the word sun. The sound you hear first is s, before the sound of the vowel.",
      checks: [["Which letter starts the word mat?", ["m"], "Say mat very slowly.", "Your lips meet to make m before you say the rest of mat."], ["Which letter starts fish?", ["f"], "Listen before you hear ish.", "The first sound in fish is written with f."]] },
    { level: "P1", subject: "Mathematics", topic: "One more", keywords: ["counting", "one more"],
      idea: "Add one object to a group. The new total is the next counting number.", example: "3 mangoes + 1 mango = 4 mangoes", walkthrough: "Keep the three mangoes in mind. Count on one number to reach four.",
      checks: [["You have 4 shells and find one more. How many now?", ["5","five"], "Say the number just after four.", "Counting on once from four gives five."], ["One more than 8 is what number?", ["9","nine"], "Start at eight and count once.", "Nine comes immediately after eight."]] },
    { level: "P2", subject: "English Language", topic: "Naming words", keywords: ["nouns", "naming words"],
      idea: "A noun names a person, a place, or a thing. Look for what a sentence is about.", example: "The drum rolls. → drum", walkthrough: "Drum names the object you could point to. Rolls tells you what happens.",
      checks: [["In 'Birds sing', which word names the animals?", ["birds"], "Which word could label a picture?", "Birds names the animals. Sing tells what they do.", "sing"], ["In 'A teacher speaks', which word names a person?", ["teacher"], "Who is speaking?", "Teacher names the person doing the speaking.", "speaks"]] },
    { level: "P2", subject: "General Paper", topic: "Parts of a plant", keywords: ["roots", "leaves", "plant parts"],
      idea: "Plant parts do different jobs. Think about where a part is and what it can reach.", example: "roots → water from the soil", walkthrough: "Roots spread through the soil and take up water. Leaves face the light and help the plant make food.",
      checks: [["Which part takes in water from the soil?", ["roots","root"], "Look below the stem.", "Roots are in contact with water in the soil."], ["Which green parts use sunlight to make food?", ["leaves","leaf"], "Think of the flat parts on the stem.", "Leaves catch sunlight that the plant uses to make food."]] },
    { level: "P3", subject: "Quantitative Reasoning", topic: "Growing number patterns", keywords: ["number sequences", "number pattern"],
      idea: "Compare neighbouring numbers to find the rule. Test your rule on a second pair.", example: "4, 7, 10 → add 3", walkthrough: "Seven minus four is three. Ten minus seven is also three, so the same jump works twice.",
      checks: [["What follows 5, 9, 13?", ["17"], "Find the jump from five to nine.", "Each jump adds four. Thirteen plus four is seventeen."], ["What follows 18, 15, 12?", ["9"], "Decide whether the numbers rise or fall.", "Each jump takes away three. Twelve minus three is nine."]] },
    { level: "P3", subject: "General Paper", topic: "States of water", keywords: ["melting","freezing","ice"],
      idea: "The same water can be solid or liquid. The direction of the change gives the process its name.", example: "ice → liquid water: melting", walkthrough: "When ice gains enough heat it melts. When liquid water loses enough heat it freezes.",
      checks: [["An ice cube becomes a puddle. Name the change.", ["melting"], "Follow the change from solid to liquid.", "Melting changes solid ice into liquid water."], ["Water becomes ice. Name the change.", ["freezing"], "Which change goes from liquid to solid?", "Freezing changes liquid water into solid ice."]] },
    { level: "P4", subject: "Verbal Reasoning", topic: "Word relationships", keywords: ["analogy","analogies"],
      idea: "In a word analogy, work out the link in the first pair. Use that same link for the next pair.", example: "bird : nest  |  bee : hive", walkthrough: "A nest is a home for a bird. A hive is a home for bees. The link is animal to home.",
      checks: [["Hand is to glove as foot is to what item worn inside a shoe?", ["sock","a sock"], "What covers a foot inside a shoe?", "A glove covers a hand and a sock covers a foot."], ["Puppy is to dog as kitten is to what animal?", ["cat","a cat"], "Name the adult animal.", "Both pairs link a young animal to its adult name."]] },
    { level: "P4", subject: "Mathematics", topic: "Rectangle perimeter", keywords: ["perimeter","rectangle"],
      idea: "Perimeter measures the distance around the boundary. A rectangle has two lengths and two widths.", example: "5 + 3 + 5 + 3 = 16 cm", walkthrough: "Trace all four edges of a five by three rectangle. Opposite edges match, so each length occurs twice.",
      checks: [["A rectangle is 6 cm by 2 cm. What is its perimeter in cm?", ["16","16 cm"], "Walk along six, two, six and two.", "The four edges add to sixteen centimetres."], ["A square has side 7 cm. What is its perimeter in cm?", ["28","28 cm"], "A square has four equal edges.", "Four edges of seven centimetres add to twenty-eight."]] },
    { level: "P5", subject: "English Language", topic: "Past tense", keywords: ["past tense","irregular verbs"],
      idea: "A past-tense verb places an event before now. Some verbs change the whole word.", example: "Today I go. Yesterday I went.", walkthrough: "Yesterday gives the time clue. Go changes to went when the journey has already happened.",
      checks: [["Yesterday I ___ a letter. Use the past of write.", ["wrote"], "Read it as something already finished.", "The past of write is wrote."], ["Last week we ___ the match. Use the past of see.", ["saw"], "See changes its vowel in the past.", "Saw describes seeing that happened last week."]] },
    { level: "P5", subject: "Quantitative Reasoning", topic: "Missing operations", keywords: ["missing operation","number puzzle"],
      idea: "Try each operation and check the result. The size of the answer can help narrow the choices.", example: "18 ? 3 = 6 → divide", walkthrough: "Adding or multiplying would increase eighteen. Splitting it into three equal groups gives six.",
      checks: [["Which operation makes 7 ? 4 = 28?", ["multiply","multiplication","×","*"], "Think of four equal groups of seven.", "Multiplication combines four sevens to make twenty-eight."], ["Which operation makes 24 ? 6 = 4?", ["divide","division","÷","/"], "Split twenty-four into six equal groups.", "Each group contains four, so the operation is division."]] },
    { level: "P6", subject: "General Paper", topic: "Food chains", keywords: ["producer","consumer","food chain"],
      idea: "Follow energy from food to the animal that eats it. A producer makes its own food using light.", example: "grass → grasshopper → frog", walkthrough: "The grasshopper eats grass. The frog eats the grasshopper. Each arrow shows energy moving to the eater.",
      checks: [["In grass → rabbit → hawk, name the producer.", ["grass"], "Look for the plant.", "Grass uses light to make food.", "rabbit"], ["In maize → mouse → owl, which animal gets energy directly from maize?", ["mouse","the mouse"], "Follow the first arrow only.", "The mouse eats maize. The owl gets that energy indirectly.", "owl"]] },
    { level: "P6", subject: "Verbal Reasoning", topic: "Prefixes and meaning", keywords: ["prefix","prefixes","word parts"],
      idea: "A prefix goes at the start of a word and changes its meaning. Keep the meaning of the base word in view.", example: "re + read = read again", walkthrough: "Read names the action. Adding re tells you to do that action again. Un often means the opposite.",
      checks: [["Which word means to write again?", ["rewrite"], "Add the prefix for again to write.", "Re plus write makes rewrite."], ["Add a prefix to fair to mean the opposite.", ["unfair"], "Use the prefix meaning not.", "Unfair means not fair."]] },
    { level: "JSS1", subject: "Biology", topic: "Plant cell structures", keywords: ["cell wall","plant cells","chloroplast"],
      idea: "A plant cell has structures with different jobs. Connect each structure to what the cell needs.", example: "cell wall → support; chloroplast → captures light", walkthrough: "The rigid wall supports the cell. Chloroplasts contain chlorophyll, which absorbs light for photosynthesis.",
      checks: [["Which rigid layer outside the membrane supports a plant cell?", ["cell wall","the cell wall"], "Think of the layer that gives shape.", "The cell wall provides support outside the membrane."], ["Which organelles contain chlorophyll?", ["chloroplasts","chloroplast"], "Think of the structures that absorb light.", "Chloroplasts contain the light-absorbing pigment chlorophyll."]] },
    { level: "JSS1", subject: "Physics", topic: "Average speed", keywords: ["speed","distance","travel time"],
      idea: "Average speed tells us how much distance is covered per unit of time. Divide the total distance by the total time.", example: "60 metres in 12 seconds → 60 ÷ 12 = 5 m/s", walkthrough: "Imagine sharing sixty metres equally across twelve seconds. Five metres per second is the average.",
      checks: [["A runner travels 80 m in 10 s. Give the average speed in m/s.", ["8","8 m/s"], "Divide metres by seconds.", "Eighty divided by ten is eight metres per second."], ["At a steady 3 m/s, how far in metres will a toy travel in 7 s?", ["21","21 m"], "Each second adds three metres.", "Distance is speed times time, so three times seven is twenty-one."]] },
    { level: "JSS2", subject: "Chemistry", topic: "Elements and compounds", keywords: ["elements","compounds","chemical formula"],
      idea: "An element contains one type of atom. A compound has atoms of different elements chemically bonded.", example: "O₂: one element. H₂O: two elements.", walkthrough: "Count different element symbols, not just atoms. O appears twice in oxygen gas but it is still one type of atom.",
      checks: [["Is CO₂ an element or a compound?", ["compound","a compound"], "Look for two different capital-letter symbols.", "Carbon and oxygen are different elements bonded in carbon dioxide.", "element"], ["How many different elements are in H₂O?", ["2","two"], "Count the symbols H and O once each.", "Water contains hydrogen and oxygen, so there are two elements."]] },
    { level: "JSS2", subject: "English Language", topic: "Joining clauses", keywords: ["conjunctions","clauses","because","although"],
      idea: "A joining word shows how two ideas relate. Because introduces a reason. Although introduces a contrast.", example: "Although it rained, the match continued.", walkthrough: "Rain might have stopped the match. Although signals that the second idea goes against that expectation.",
      checks: [["Choose because or although: I carried water ___ the walk was long.", ["because"], "Does the walk give a reason or a surprise?", "The long walk explains the decision to carry water.", "although"], ["Choose because or although: ___ she was tired, she finished.", ["although"], "Does being tired make finishing less expected?", "Although introduces a contrast between tiredness and finishing.", "because"]] },
    { level: "JSS3", subject: "Physics", topic: "Electric current", keywords: ["electric current","charge","amperes"],
      idea: "Current measures how much electric charge passes a point each second.", example: "12 coulombs in 4 seconds → I = Q ÷ t = 3 A", walkthrough: "Divide charge by elapsed time. One ampere means one coulomb passes the point per second.",
      checks: [["18 C passes in 6 s. Give the current in amperes.", ["3","3 A"], "Divide eighteen by six.", "Three coulombs per second is three amperes."], ["A current of 2 A flows for 5 s. How many coulombs pass?", ["10","10 C"], "Multiply charge per second by time.", "Two coulombs pass each second for five seconds, giving ten."]] },
    { level: "JSS3", subject: "Biology", topic: "Breathing and gas exchange", keywords: ["lungs","gas exchange","alveoli"],
      idea: "Breathing moves air. Gas exchange moves oxygen and carbon dioxide between air and blood across thin surfaces.", example: "air in an alveolus → oxygen → blood", walkthrough: "Oxygen diffuses into the blood when its concentration is higher in the alveolus. Carbon dioxide moves the other way.",
      checks: [["Which gas moves from alveolar air into the blood?", ["oxygen","O2"], "Which gas is needed for aerobic respiration?", "Oxygen diffuses into the blood across the thin alveolar wall."], ["Name the tiny air sacs where this exchange happens.", ["alveoli","alveolus"], "Look at the air sacs at the ends of the airways.", "The alveoli provide a large surface area for gas exchange."]] },
    { level: "SS1", subject: "Further Mathematics", topic: "Vector addition", keywords: ["vectors","vector addition","components"],
      idea: "A two-dimensional vector has horizontal and vertical components. Add corresponding components separately.", example: "(2, 3) + (4, −1) = (6, 2)", walkthrough: "Two plus four gives the horizontal movement. Three minus one gives the vertical movement.",
      checks: [["For (3, 2) + (5, 4), what is the horizontal component?", ["8"], "Use the first number from each pair.", "Three plus five is eight."], ["For (4, −2) + (1, 6), what is the vertical component?", ["4"], "Add the second components with their signs.", "Minus two plus six gives four units upward."]] },
    { level: "SS1", subject: "Chemistry", topic: "Relative formula mass", keywords: ["formula mass","relative mass"],
      idea: "Multiply each relative atomic mass by the number of its atoms. Add these contributions to get relative formula mass.", example: "H₂O: 2 × 1 + 16 = 18", walkthrough: "There are two hydrogen atoms and one oxygen atom. A missing subscript counts as one.",
      checks: [["Find the relative formula mass of CO₂. Use C = 12 and O = 16.", ["44"], "Include two contributions from oxygen.", "Twelve plus twice sixteen gives forty-four."], ["Find the relative formula mass of NH₃. Use N = 14 and H = 1.", ["17"], "Count one nitrogen and three hydrogens.", "Fourteen plus three times one gives seventeen."]] },
    { level: "SS2", subject: "Physics", topic: "Wave frequency", keywords: ["waves","frequency","period"],
      idea: "Frequency counts complete cycles per second. Period measures the time for one complete cycle.", example: "20 cycles in 4 s → 5 Hz; period = 1/5 s", walkthrough: "Divide the number of cycles by the elapsed time. The reciprocal of frequency gives the period.",
      checks: [["A wave completes 36 cycles in 6 seconds. Give its frequency in Hz.", ["6","6 Hz"], "Count how many cycles fit into one second.", "Thirty-six divided by six gives six hertz."], ["A wave has frequency 4 Hz. Give its period in seconds.", ["0.25","1/4","0.25 s"], "One second contains four complete cycles.", "Each cycle takes one quarter of a second."]] },
    { level: "SS2", subject: "Biology", topic: "Inherited traits", keywords: ["genetics","alleles","inheritance","heterozygous"],
      idea: "An allele is a version of a gene. At a simple inherited locus, a diploid offspring receives one allele from each parent.", example: "Tt × tt → possible offspring: Tt or tt", walkthrough: "The first parent can pass T or t. The second passes only t. Pair one allele from each parent for each possibility.",
      checks: [["Is Tt homozygous or heterozygous?", ["heterozygous"], "Check whether the two alleles match.", "Heterozygous means the two alleles differ.", "homozygous"], ["In Tt × tt, what fraction of offspring is expected to be tt?", ["1/2","0.5","50%"], "The first parent passes t in half its gametes.", "Half the equally likely combinations are tt. This is a probability, not a guaranteed family count."]] },
    { level: "SS3", subject: "Further Mathematics", topic: "Differentiating powers", keywords: ["derivative","power rule","differentiation"],
      idea: "A derivative measures the local rate of change. For a power of x, multiply by its exponent and reduce that exponent by one.", example: "y = 3x⁴ → dy/dx = 12x³", walkthrough: "Multiply the coefficient three by the exponent four. The new exponent is four minus one.",
      checks: [["For y = 2x⁵, what coefficient multiplies x⁴ in the derivative?", ["10"], "Multiply the original coefficient by the exponent.", "Two times five gives a coefficient of ten."], ["For y = x³, what is the gradient at x = 2?", ["12"], "First differentiate, then substitute two.", "The derivative is three x squared. At two it equals three times four."]] },
    { level: "SS3", subject: "English Language", topic: "Evidence and inference", keywords: ["inference","comprehension","evidence"],
      idea: "An observation is stated directly. An inference is a conclusion you support with clues from the passage.", example: "Binta shook rain off her coat. → She was probably outside in the rain.", walkthrough: "The wet coat is evidence. Being outside is plausible, though the sentence never states it directly.",
      checks: [["A text says the ground was wet. Is 'the ground was wet' an observation or inference?", ["observation","an observation"], "Check whether the words are directly stated.", "The passage states the wet ground directly, so it is an observation.", "inference"], ["From the wet ground alone, is 'it rained' an observation or inference?", ["inference","an inference"], "Could something else have made the ground wet?", "Rain is one explanation, but another source of water is possible.", "observation"]] },
  ];
}
