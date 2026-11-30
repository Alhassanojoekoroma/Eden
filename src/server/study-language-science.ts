import { choice, makeCourse, type Context } from "./study-content";
type Choice = [prompt: string, options: string, why: string];
type Unit = [
  id: string,
  title: string,
  topic: string,
  objective: string,
  recap: string,
  hint: string,
  refs: number[],
  items: Choice[],
];
function units(track: string, subject: string, rows: Unit[], module?: string) {
  for (const [id, title, topic, objective, recap, hint, refs, items] of rows) {
    const ctx: Context = { track, subject, topic, module };
    const authored = items.map(([p, opts, why], i) =>
      choice(
        ctx,
        id + "-" + (i + 1),
        p,
        opts.split("|"),
        why,
        hint,
        i === 0
          ? "foundation"
          : i === items.length - 1
            ? "challenge"
            : "application",
      ),
    );
    makeCourse(ctx, id, title, objective, recap, [
      ...refs.slice(0, 2),
      ...authored,
      ...refs.slice(2),
    ]);
  }
}
export function addLanguageAndScience() {
  units("NPSE", "English", [
    [
      "npse-garden",
      "Read The School Garden",
      "Comprehension",
      "Read the short passage and look for the sentence that supports each answer.",
      "Distinguish who did each task, when it happened and why the teacher praised the group.",
      "Find the detail in the passage before selecting an answer.",
      [118, 119, 120, 121],
      [],
    ],
    [
      "npse-word-classes",
      "Find the job of a word",
      "Parts of speech",
      "Read a word in its sentence and identify what it does.",
      "A verb names an action or state. An adverb can describe how an action happens.",
      "Which word names the action and which describes it?",
      [107, 113, 114],
      [
        [
          "In ‘Fatu carried the heavy box’, which word describes the box?",
          "heavy|carried|Fatu",
          "Heavy describes the noun box, so it is an adjective.",
        ],
        [
          "Which word replaces the name in ‘Sorie smiled because Sorie won’?",
          "he|they|it",
          "He refers back to Sorie as the person who won.",
        ],
      ],
    ],
    [
      "npse-verb-time",
      "Choose the time of an action",
      "Tenses",
      "Use words about time to select the verb that fits.",
      "A habit takes the simple present. An earlier completed event can take the past perfect.",
      "Which words tell you when the action happens?",
      [104, 109],
      [
        [
          "Last night, the pupils ___ their work.",
          "finished|finish|finishes",
          "Last night places the action in the past.",
        ],
        [
          "Every Friday, the children ___ to the library.",
          "walk|walks|walked yesterday",
          "The plural subject children takes walk for a habit.",
        ],
        [
          "Before I arrived, the bell had ___.",
          "rung|rang|ring",
          "After had, use the past participle rung.",
        ],
      ],
    ],
    [
      "npse-vocabulary",
      "Use meaning to choose a word",
      "Vocabulary",
      "Use the surrounding words to work out what a word means.",
      "Check a synonym by putting it back into the sentence. An antonym reverses the intended meaning.",
      "Would the replacement preserve the meaning?",
      [105, 106, 108],
      [
        [
          "The narrow lane allowed only one bicycle through. Which word means the opposite of narrow?",
          "wide|short|steep",
          "Wide describes the opposite width.",
        ],
        [
          "The pupil was eager to begin. Which word fits eager here?",
          "keen|sleepy|late",
          "Keen means interested and ready to act.",
        ],
      ],
    ],
    [
      "npse-questions",
      "Write and recognise questions",
      "Punctuation",
      "Read a sentence aloud and decide how its beginning and ending signal a question.",
      "Direct questions normally begin with a capital and end with a question mark.",
      "Does the speaker ask for an answer?",
      [117, 110, 112],
      [
        [
          "Which word starts a question about a place?",
          "Where|When|Why",
          "Where asks for a location.",
        ],
        [
          "Which is a complete question?",
          "Did Hawa bring a pen?|Hawa brought a pen.|Bring a pen.",
          "Did begins a direct yes-or-no question.",
        ],
      ],
    ],
  ]);
  units("BECE", "English", [
    [
      "bece-agreement",
      "Match subjects and verbs",
      "Agreement",
      "Look past descriptive phrases to find the head of the subject.",
      "The grammatical subject controls the number of the verb.",
      "Who or what performs the action?",
      [122],
      [
        [
          "The basket of oranges ___ heavy.",
          "is|are|have",
          "Basket is the singular head of the subject.",
        ],
        [
          "The boys beside the gate ___ ready.",
          "are|is|was",
          "Boys is plural, so it takes are.",
        ],
        [
          "Each of the pupils ___ a pencil.",
          "has|have|having",
          "Each is singular even when followed by of the pupils.",
        ],
      ],
    ],
    [
      "bece-clauses-study",
      "Connect ideas in clauses",
      "Relative clauses",
      "Look for the relationship between two clauses before choosing their link.",
      "Choose a conjunction for cause, contrast or result. Use whose to show possession.",
      "What relationship links the two ideas?",
      [124, 127],
      [
        [
          "Musa took an umbrella ___ it was raining.",
          "because|although|unless",
          "The rain gives the reason for taking the umbrella.",
        ],
        [
          "Which clause depends on another to complete its meaning?",
          "although the gate was open|The gate was open.|We entered the yard.",
          "Although introduces a subordinate clause.",
        ],
        [
          "Complete ‘The nurse ___ helped us was kind.’",
          "who|whose|where",
          "Who is the subject of helped and refers to a person.",
        ],
      ],
    ],
    [
      "bece-time",
      "Time, conditions and reporting",
      "Tenses",
      "Place the events on a timeline before changing the verb.",
      "Check whether an action is a real future possibility, a completed event or a report of earlier speech.",
      "Which event happened first?",
      [123, 125],
      [
        [
          "At noon yesterday, we ___ the classroom when the bell rang.",
          "were sweeping|are sweeping|shall sweep",
          "The past continuous describes the action already in progress.",
        ],
        [
          "She said that she ___ the book the day before.",
          "had returned|will return|returns tomorrow",
          "The return occurred before the past reporting verb.",
        ],
        [
          "Choose the first conditional.",
          "If the boat arrives, we will leave.|If the boat arrived yesterday, we left.|The boat has arrived.",
          "A possible future condition uses if + present, then will.",
        ],
      ],
    ],
    [
      "bece-comparison",
      "Compare precisely",
      "Comparatives",
      "Compare two things using one comparative marker. Use a superlative for a group.",
      "Choose the form required by the number of things compared and avoid doubling the marker.",
      "Are you comparing two things or the whole group?",
      [126],
      [
        [
          "Of the two routes, the uphill path is ___.",
          "steeper|steepest|most steepest",
          "Two routes require a comparative.",
        ],
        [
          "Of all six essays, this one is the ___.",
          "most detailed|more detailed|detail",
          "The whole group calls for a superlative.",
        ],
        [
          "Choose the comparative of good in ‘This plan is ___ than mine.’",
          "better|best|gooder",
          "Better is the irregular comparative of good.",
        ],
      ],
    ],
  ]);
  units("WASSCE", "English", [
    [
      "wassce-clause-study",
      "Analyse the sentence structure",
      "Clauses",
      "Separate the main clause from dependent material and check parallel forms.",
      "A subordinate clause cannot usually stand alone. Parallel items should share a grammatical form.",
      "Identify the finite verb in each clause.",
      [131, 133],
      [
        [
          "In ‘Although the tide rose, the crew waited’, which clause makes the main assertion?",
          "the crew waited|Although the tide rose|the tide",
          "The crew waited can stand as a complete statement.",
        ],
        [
          "Which form completes the parallel list ‘to observe, to record and ___’?",
          "to compare|comparing|comparison",
          "Three infinitives preserve parallel structure.",
        ],
        [
          "In ‘The book that I borrowed is here’, what does ‘that I borrowed’ describe?",
          "the book|the location|the speaker’s mood",
          "The restrictive relative clause identifies which book.",
        ],
      ],
    ],
    [
      "wassce-formal",
      "Choose an appropriate register",
      "Register",
      "Identify the reader and the purpose before choosing words.",
      "A formal request states its purpose precisely and uses a courteous tone.",
      "Would this wording suit a public official?",
      [129, 132],
      [
        [
          "Choose the clearest formal request for a meeting.",
          "I would be grateful for an appointment.|Meet me now!|Hey, fit me in.",
          "The first wording is specific and courteous.",
        ],
        [
          "Which closing fits a British-style letter beginning ‘Dear Sir or Madam’?",
          "Yours faithfully|Cheers|See you soon",
          "Yours faithfully conventionally follows a salutation with no personal name.",
        ],
        [
          "Which sentence removes unnecessary words while keeping the meaning of ‘at this point in time’?",
          "We need the figures now.|We need the figures eventually.|We needed the figures.",
          "Now expresses the same time reference concisely.",
        ],
      ],
    ],
    [
      "wassce-conditionals",
      "Reason about a past alternative",
      "Conditionals",
      "Decide which event was hypothetical and when its result would have occurred.",
      "An unreal past condition uses a past perfect clause with would have and a past participle.",
      "What actually happened, and what is only imagined?",
      [130],
      [
        [
          "Complete: If he had read the notice, he ___ the meeting.",
          "would have attended|will attend|attends",
          "The condition and its imagined result are both in the past.",
        ],
        [
          "‘Had we left earlier’ has the same meaning as which clause?",
          "If we had left earlier|When we leave early|Because we left earlier",
          "Inversion with had replaces if in this past condition.",
        ],
        [
          "Which sentence refers to an unreal present situation?",
          "If I knew the route, I would guide you.|If I had known, I would have guided you.|I know the route.",
          "Knew with would guide describes a present hypothetical situation.",
        ],
      ],
    ],
    [
      "wassce-grammar",
      "Agreement across phrases",
      "Agreement",
      "Find the controlling subject even when another noun stands nearer the verb.",
      "Check the grammatical number of the head noun or pronoun before choosing the verb.",
      "Set aside the phrase between the head and the verb.",
      [128],
      [
        [
          "The quality of the answers ___ improved.",
          "has|have|are",
          "Quality is singular.",
        ],
        [
          "Several of the reports ___ missing.",
          "are|is|was",
          "Several refers to more than one report.",
        ],
        [
          "The notes, together with the register, ___ on the desk.",
          "are|is|has",
          "Together with does not change the plural head notes.",
        ],
        [
          "Choose the sentence with a singular collective quantity.",
          "Ten kilometres is a long walk.|The walkers is here.|The paths is steep.",
          "Ten kilometres denotes one distance in this sentence.",
        ],
      ],
    ],
  ]);
  const gp = (module: string, rows: Unit[]) =>
    units("NPSE", "General Paper", rows, module);
  gp("Science", [
    [
      "npse-plants",
      "How plants use light",
      "Photosynthesis",
      "Trace what a green plant takes in and what light supplies.",
      "Green plants use light energy, water and carbon dioxide to make sugars. They also respire.",
      "Separate the source of energy from the materials entering the plant.",
      [136, 139],
      [
        [
          "Which part usually takes water from the soil?",
          "Roots|Petals|Fruit",
          "Roots absorb water, which moves to other parts of the plant.",
        ],
        [
          "Which statement about green plants is correct?",
          "They respire in daylight and darkness.|They respire only at night.|They never respire.",
          "Plant cells release energy through respiration both day and night.",
        ],
        [
          "In a food chain, what passes from a leaf to the caterpillar that eats it?",
          "Energy stored in food|New sunlight|The leaf’s roots",
          "The caterpillar receives chemical energy from the leaf.",
        ],
      ],
    ],
    [
      "npse-water",
      "Water and a changing sky",
      "States of matter",
      "Follow water as it changes state, and distinguish these changes from the motion of Earth.",
      "Water can evaporate and condense. Earth’s rotation explains the daily cycle of daylight.",
      "Is the change in the water or in Earth’s position?",
      [137, 138],
      [
        [
          "Drops form on the outside of a cold bottle. Where did the water come from?",
          "Water vapour in the air|Water passing through the glass|Ice appearing from nowhere",
          "Airborne water vapour cooled and condensed on the bottle.",
        ],
        [
          "What happens to ice as it melts?",
          "It becomes liquid water.|It becomes soil.|It becomes a different element.",
          "Melting changes the state of water.",
        ],
        [
          "Earth’s journey around the Sun is called what?",
          "Revolution|Daily rotation|Evaporation",
          "Revolution is orbital motion around the Sun.",
        ],
      ],
    ],
  ]);
  gp("Agricultural Science", [
    [
      "npse-farm",
      "Plan a nursery and field",
      "Farm operations",
      "Relate a crop’s needs to the work done in a nursery and field.",
      "A nursery shelters young seedlings. Transplanting moves them to the field and compost adds organic matter.",
      "Which action supports the plant at this stage?",
      [140, 142, 141],
      [
        [
          "Why leave space between transplanted seedlings?",
          "To reduce competition for light and water|To stop roots growing|To remove all soil",
          "Spacing gives each seedling access to resources.",
        ],
        [
          "Which farm task removes plants competing with the crop?",
          "Weeding|Harvesting|Milking",
          "Weeding removes unwanted competing plants.",
        ],
      ],
    ],
  ]);
  gp("Home Economics", [
    [
      "npse-meals",
      "Choose foods for a meal",
      "Food groups",
      "Plan a varied meal by considering the different jobs that foods do.",
      "A varied meal can combine a starchy staple, a protein source and vegetables or fruit.",
      "Which part of the meal is missing?",
      [143, 144, 145],
      [
        [
          "A plate contains rice and beans. Which addition increases its vegetable variety?",
          "Pumpkin leaves|Another spoon of rice|A pinch of salt",
          "Pumpkin leaves add a vegetable to the staple and pulses.",
        ],
        [
          "Which practice keeps clean utensils ready to use?",
          "Store them clean and dry|Place them on the floor|Wipe them with a dirty cloth",
          "Clean, dry storage reduces contact with dirt.",
        ],
      ],
    ],
  ]);
  gp("Physical and Health Education", [
    [
      "npse-play",
      "Make safe choices at school",
      "Safety",
      "Consider the safest first choice in ordinary school and play situations.",
      "Clean hands, a clear play area and asking an adult for help all support safe participation.",
      "What can a pupil safely do in this situation?",
      [146, 147, 148],
      [
        [
          "Before a running game, what should the group do about stones in the play area?",
          "Tell the adult and clear the area safely|Run around them at speed|Cover them with paper",
          "A clear play area reduces trip hazards.",
        ],
        [
          "Which rule helps a team game run fairly?",
          "Follow the agreed rules and referee’s decisions|Change the score secretly|Ignore the boundary",
          "Agreed rules give both teams the same conditions.",
        ],
      ],
    ],
  ]);
  gp("Social Studies", [
    [
      "npse-community",
      "Understand a community",
      "Family and community",
      "Connect families, shared spaces and public decisions with everyday community life.",
      "Community responsibilities include caring for shared places and respecting other people’s roles.",
      "Who shares this space or responsibility?",
      [150, 151, 152],
      [
        [
          "Which is a shared community facility?",
          "A public library|One pupil’s pencil case|A private diary",
          "A public library provides a service to the community.",
        ],
        [
          "Which action helps a group make a fair decision?",
          "Hear different views before voting|Silence every other view|Count one person twice",
          "Hearing views and counting votes fairly supports participation.",
        ],
      ],
    ],
    [
      "npse-weather",
      "Read weather observations",
      "Weather",
      "Match a weather observation to the instrument that makes it.",
      "Weather describes short-term atmospheric conditions. A rain gauge measures rainfall and a vane shows wind direction.",
      "What is the instrument actually measuring?",
      [149],
      [
        [
          "Which observation describes weather today?",
          "It rained this morning.|The region has a long rainy season.|Many years have been averaged.",
          "This morning refers to a short period.",
        ],
        [
          "What does a wind vane show?",
          "Wind direction|Rainfall amount|Air pressure",
          "The vane turns with the wind and indicates its direction.",
        ],
        [
          "Which unit suits a rain-gauge reading?",
          "Millimetres|Kilograms|Degrees Celsius",
          "Rainfall is measured as a depth of water.",
        ],
      ],
    ],
  ]);
  units("BECE", "Science", [
    [
      "bece-cells",
      "Relate cell structures to functions",
      "Cells",
      "Match a structure with the job it performs in a cell.",
      "Chloroplasts capture light for photosynthesis. The cell membrane controls exchange with the surroundings.",
      "Which structure has the required function?",
      [154],
      [
        [
          "Which cell structure contains most genetic material in a typical plant cell?",
          "Nucleus|Cell wall|Large vacuole",
          "Most genetic material is in the nucleus.",
        ],
        [
          "Which structure controls movement into and out of the cell?",
          "Cell membrane|Petal|Stem",
          "The cell membrane regulates exchange with the surroundings.",
        ],
        [
          "Which structure adds rigid support to a typical plant cell?",
          "Cell wall|Nucleus|Cytoplasm",
          "The cell wall provides support outside the membrane.",
        ],
      ],
    ],
    [
      "bece-mixtures",
      "Choose a separation method",
      "Mixtures",
      "Choose a method using a difference in particle size, solubility or magnetism.",
      "Separation changes the grouping of materials while their chemical identities remain.",
      "Which property differs between the components?",
      [155, 158],
      [
        [
          "How can a magnet help separate iron filings from dry sand?",
          "It attracts the iron filings.|It dissolves the sand.|It attracts both equally.",
          "Iron is attracted to a magnet while sand is not.",
        ],
        [
          "In filtration, where does insoluble sand remain?",
          "On the filter|Dissolved in the filtrate|In the air",
          "Grains too large for the pores remain as residue.",
        ],
        [
          "Which method lets a learner obtain dry salt from a salt solution in a classroom simulation?",
          "Evaporation|Magnetic separation|Sieving",
          "Removing the water leaves the dissolved solid behind.",
        ],
      ],
    ],
    [
      "bece-energy",
      "Trace energy and forces",
      "Energy",
      "Distinguish energy transfer from a force acting on an object.",
      "A force can change motion. Energy transfers between stores and becomes less available up a food chain.",
      "What quantity does the question describe?",
      [156, 159],
      [
        [
          "A falling mango speeds up. Which force pulls it towards Earth?",
          "Gravity|Friction upwards|Magnetism",
          "Gravity attracts the mango towards Earth.",
        ],
        [
          "A moving bicycle slows when the brakes act. Which energy store increases in the brakes?",
          "Thermal|Chemical fuel|Gravitational",
          "Friction transfers energy to thermal stores.",
        ],
        [
          "Which body receives energy directly from grass in grass → goat → human?",
          "Goat|Human|Sun",
          "The goat eats the grass and receives some stored energy.",
        ],
      ],
    ],
    [
      "bece-circuits",
      "Reason about a complete circuit",
      "Electricity",
      "Trace the path around a simple circuit diagram and look for gaps or branches.",
      "Current requires a complete conducting path. A break in a single series path stops that current.",
      "Could a charge travel all the way around the path?",
      [157],
      [
        [
          "Which component can deliberately break the path in a simple circuit?",
          "Switch|Closed wire loop|Plastic label",
          "Opening a switch creates a gap.",
        ],
        [
          "A circuit splits into two paths before rejoining. What is the arrangement called?",
          "Parallel|Series only|Open by definition",
          "Parallel branches provide alternative paths.",
        ],
        [
          "Which material would most readily complete the path in a desk-top circuit diagram?",
          "Copper wire|Dry plastic|A rubber band",
          "Copper is a good electrical conductor.",
        ],
      ],
    ],
  ]);
  units("WASSCE", "Chemistry", [
    [
      "wassce-atoms",
      "Identify atomic structure",
      "Atomic structure",
      "Use proton, neutron and electron counts to interpret an atom or ion.",
      "Atomic number counts protons. Mass number counts protons plus neutrons.",
      "Which particles contribute to the quantity being asked about?",
      [160],
      [
        [
          "An atom has 11 protons and 12 neutrons. What is its mass number?",
          "23|11|12",
          "11 + 12 = 23.",
        ],
        [
          "Two atoms of one element have different mass numbers. What differs?",
          "Neutron number|Proton number|Chemical symbol necessarily",
          "Isotopes have the same proton number and different neutron numbers.",
        ],
        [
          "A neutral atom loses one electron. What is its charge?",
          "+1|−1|0",
          "Losing one negative charge leaves a net charge of +1.",
        ],
      ],
    ],
    [
      "wassce-bonds",
      "Link bonding to electrons",
      "Bonding",
      "Decide whether electrons are shared or transferred before naming the bonding.",
      "A covalent bond involves a shared electron pair. Ionic compounds are held together by attraction between opposite charges.",
      "Follow the electrons and then consider the attraction.",
      [161],
      [
        [
          "What attracts neighbouring ions in solid sodium chloride?",
          "Opposite electrical charges|Shared pairs between every ion|Gravity alone",
          "Cations and anions attract electrostatically.",
        ],
        [
          "A chlorine atom gains an electron. Which ion results?",
          "Cl⁻|Cl⁺|Cl²⁺",
          "An extra electron gives a single negative charge.",
        ],
        [
          "Which description fits a single covalent bond?",
          "One shared electron pair|One transferred neutron|Two separate protons",
          "A shared pair forms one single covalent bond.",
        ],
      ],
    ],
    [
      "wassce-moles",
      "Use molar mass",
      "Mole concept",
      "Use amount = mass divided by molar mass and keep the units in each calculation.",
      "Grams divided by grams per mole give moles. Multiply moles by molar mass to recover grams.",
      "Which quantity should cancel when you divide?",
      [162],
      [
        [
          "What is the amount in 44 g of CO₂ when M = 44 g/mol?",
          "1 mol|44 mol|0.5 mol",
          "44 g ÷ 44 g/mol = 1 mol.",
        ],
        [
          "Find the mass of 0.25 mol of a substance with M = 40 g/mol.",
          "10 g|160 g|40 g",
          "0.25 × 40 = 10 g.",
        ],
        [
          "A 9 g sample is 0.5 mol. What is its molar mass?",
          "18 g/mol|4.5 g/mol|0.056 g/mol",
          "9 ÷ 0.5 = 18 g/mol.",
        ],
      ],
    ],
    [
      "wassce-balance-atoms",
      "Conserve atoms in equations",
      "Balancing equations",
      "Use coefficients to change molecule counts while leaving each chemical formula intact.",
      "A balanced equation has equal counts of every element on both sides, in the lowest whole-number ratio.",
      "Count each element separately and check common factors.",
      [166, 167, 168, 169],
      [],
    ],
    [
      "wassce-change",
      "Explain chemical change",
      "Reaction principles",
      "Distinguish electron transfer, acidity and the effect of temperature in a particle model.",
      "Oxidation involves loss of electrons. Temperature changes the distribution of particle energies.",
      "What evidence or particle process is described?",
      [163, 164, 165],
      [
        [
          "In the electron-transfer model, reduction is what?",
          "Gain of electrons|Loss of protons|Loss of electrons",
          "Reduction is gain of electrons, paired with oxidation elsewhere.",
        ],
        [
          "Why does a catalyst change reaction rate?",
          "It provides a pathway with lower activation energy.|It raises every particle’s mass.|It changes the balanced equation.",
          "A lower-energy pathway makes more collisions effective.",
        ],
      ],
    ],
  ]);
  units("WASSCE", "Science", [
    [
      "wassce-inquiry",
      "Interpret a fair comparison",
      "Scientific inquiry",
      "Identify what is changed, what is measured and what must stay the same.",
      "Repeated measurements help estimate variability. Control variables keep comparisons interpretable.",
      "Which variable is the investigator deliberately changing?",
      [],
      [
        [
          "A student compares the growth of identical seedlings at different light levels. What is the independent variable?",
          "Light level|Measured growth|Plant species",
          "Light is varied deliberately.",
        ],
        [
          "In that comparison, which measurement is a dependent variable?",
          "Increase in height|Chosen light setting|Type of seed",
          "Height change is the observed response.",
        ],
        [
          "Why measure several seedlings at each light level?",
          "To estimate natural variation|To guarantee identical heights|To change every variable",
          "Replicates reveal variation among individual plants.",
        ],
        [
          "Why use the same watering schedule for all groups?",
          "To reduce a competing explanation|To make every result exactly equal|To remove the light source",
          "Different water supply could also affect growth.",
        ],
      ],
    ],
    [
      "wassce-energy-systems",
      "Account for energy transfers",
      "Energy",
      "Track useful outputs and energy transferred to the surroundings.",
      "Energy is conserved even when less is available for the intended output.",
      "Consider the whole system and its surroundings.",
      [],
      [
        [
          "A motor receives 100 J and lifts a load through 60 J of work. What is its efficiency?",
          "60%|40%|160%",
          "Useful energy divided by input is 60/100.",
        ],
        [
          "Where can the rest of a motor’s energy input go?",
          "Thermal energy and sound|Out of existence|Into new electrons",
          "Friction and electrical resistance can heat the surroundings.",
        ],
        [
          "A lamp uses 200 J and emits 30 J as visible light. How much transfers by other routes?",
          "170 J|230 J|30 J",
          "Conservation gives 200 − 30 = 170 J.",
        ],
        [
          "Which comparison shows improved efficiency at the same useful output?",
          "Less energy input|More energy wasted|A larger casing only",
          "Efficiency rises when the same useful output requires less input.",
        ],
      ],
    ],
  ]);
}
