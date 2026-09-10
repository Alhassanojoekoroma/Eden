import type {
  DistributionMode,
  EducationLevel,
  ExamType,
  PaperType,
  PublicationStatus,
  RightsStatus,
  VerificationStatus,
} from '@prisma/client';

/**
 * Development / demonstration seed data.
 *
 * IMPORTANT — every paper record below is a DEMONSTRATION RECORD. None of them
 * reproduces a real examination paper, and none carries a real document file.
 * They exist so that search, filtering, the rights gates, the viewer states and
 * the offline packs can be exercised end to end before any rights-cleared
 * content is ingested.
 *
 * Content Rights Policy section 2 is the reason the rights states below are
 * mostly NOT "authorized": the default posture of this system is that a paper
 * may not be distributed until someone has recorded permission for it.
 */

export const DEMO_NOTICE =
  'DEMO CONTENT — NOT AN OFFICIAL EXAMINATION PAPER. This is a placeholder record used to demonstrate the platform.';

export interface SeedExam {
  slug: string;
  name: string;
  examType: ExamType;
  level: EducationLevel;
  description: string;
  sortOrder: number;
}

export const EXAMS: SeedExam[] = [
  {
    slug: 'npse',
    name: 'NPSE',
    examType: 'NPSE',
    level: 'PRIMARY',
    description:
      'National Primary School Examination, taken at the end of primary school in Sierra Leone.',
    sortOrder: 1,
  },
  {
    slug: 'bece',
    name: 'BECE',
    examType: 'BECE',
    level: 'JUNIOR_SECONDARY',
    description:
      'Basic Education Certificate Examination, taken at the end of junior secondary school.',
    sortOrder: 2,
  },
  {
    slug: 'wassce',
    name: 'WASSCE',
    examType: 'WASSCE',
    level: 'SENIOR_SECONDARY',
    description:
      'West African Senior School Certificate Examination for candidates in senior secondary school.',
    sortOrder: 3,
  },
  {
    slug: 'private-wassce',
    name: 'Private WASSCE',
    examType: 'PRIVATE_WASSCE',
    level: 'SENIOR_SECONDARY',
    description:
      'WASSCE for private candidates sitting the examination outside a school registration.',
    sortOrder: 4,
  },
];

export interface SeedSubject {
  slug: string;
  code: string;
  name: string;
  level: EducationLevel;
  exams: ExamType[];
  topics: Array<{ slug: string; name: string; description: string }>;
}

export const SUBJECTS: SeedSubject[] = [
  {
    slug: 'mathematics',
    code: 'MATH',
    name: 'Mathematics',
    level: 'SENIOR_SECONDARY',
    exams: ['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE'],
    topics: [
      {
        slug: 'algebra',
        name: 'Algebra',
        description: 'Expressions, equations, inequalities and the rules for rearranging them.',
      },
      {
        slug: 'geometry',
        name: 'Geometry',
        description: 'Angles, shapes, constructions, area, volume and geometric reasoning.',
      },
      {
        slug: 'statistics',
        name: 'Statistics and Probability',
        description: 'Collecting, presenting and interpreting data, and the likelihood of events.',
      },
      {
        slug: 'number-and-numeration',
        name: 'Number and Numeration',
        description: 'Fractions, decimals, percentages, ratio, indices and number bases.',
      },
    ],
  },
  {
    slug: 'english-language',
    code: 'ENG',
    name: 'English Language',
    level: 'SENIOR_SECONDARY',
    exams: ['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE'],
    topics: [
      {
        slug: 'comprehension',
        name: 'Comprehension',
        description: 'Reading a passage closely and answering questions on meaning and intent.',
      },
      {
        slug: 'grammar',
        name: 'Grammar and Usage',
        description: 'Parts of speech, tense, agreement, punctuation and sentence structure.',
      },
      {
        slug: 'essay-writing',
        name: 'Essay Writing',
        description: 'Planning and writing narrative, argumentative and formal-letter essays.',
      },
    ],
  },
  {
    slug: 'integrated-science',
    code: 'ISCI',
    name: 'Integrated Science',
    level: 'JUNIOR_SECONDARY',
    exams: ['BECE'],
    topics: [
      {
        slug: 'living-things',
        name: 'Living Things',
        description: 'Cells, classification, nutrition, and how living things are organised.',
      },
      {
        slug: 'matter-and-energy',
        name: 'Matter and Energy',
        description: 'States of matter, heat, forces, simple machines and energy transfer.',
      },
    ],
  },
  {
    slug: 'biology',
    code: 'BIO',
    name: 'Biology',
    level: 'SENIOR_SECONDARY',
    exams: ['WASSCE', 'PRIVATE_WASSCE'],
    topics: [
      {
        slug: 'cell-biology',
        name: 'Cell Biology',
        description: 'Cell structure, organelles, transport across membranes and cell division.',
      },
      {
        slug: 'genetics',
        name: 'Genetics',
        description: 'Inheritance, Mendel’s laws, variation and the basics of DNA.',
      },
      {
        slug: 'ecology',
        name: 'Ecology',
        description: 'Ecosystems, food chains, nutrient cycles and conservation.',
      },
    ],
  },
  {
    slug: 'chemistry',
    code: 'CHEM',
    name: 'Chemistry',
    level: 'SENIOR_SECONDARY',
    exams: ['WASSCE', 'PRIVATE_WASSCE'],
    topics: [
      {
        slug: 'atomic-structure',
        name: 'Atomic Structure',
        description: 'Atoms, isotopes, electron arrangement and the periodic table.',
      },
      {
        slug: 'chemical-bonding',
        name: 'Chemical Bonding',
        description: 'Ionic, covalent and metallic bonding, and the properties they produce.',
      },
      {
        slug: 'chemical-reactions',
        name: 'Chemical Reactions and Equations',
        description:
          'Writing and balancing equations, reaction types, and reacting quantities.',
      },
    ],
  },
  {
    slug: 'general-science',
    code: 'GSCI',
    name: 'General Science',
    level: 'PRIMARY',
    exams: ['NPSE'],
    topics: [
      {
        slug: 'plants-and-animals',
        name: 'Plants and Animals',
        description: 'Living things, their parts, how they are grouped and how they grow.',
      },
      {
        slug: 'human-body-and-health',
        name: 'The Human Body and Health',
        description: 'Body systems, food, hygiene and staying free of common diseases.',
      },
      {
        slug: 'matter-and-materials',
        name: 'Matter and Materials',
        description: 'Solids, liquids and gases, changes of state and the properties of materials.',
      },
      {
        slug: 'energy-and-forces',
        name: 'Energy and Forces',
        description: 'Light, heat, electricity, simple forces and where energy comes from.',
      },
    ],
  },
  {
    slug: 'financial-accounting',
    code: 'ACC',
    name: 'Financial Accounting',
    level: 'SENIOR_SECONDARY',
    exams: ['WASSCE', 'PRIVATE_WASSCE'],
    topics: [
      {
        slug: 'double-entry',
        name: 'Double Entry Bookkeeping',
        description: 'The dual effect of transactions, debits and credits, and source documents.',
      },
      {
        slug: 'ledgers-and-trial-balance',
        name: 'Ledgers and the Trial Balance',
        description: 'Posting to ledger accounts, balancing off and extracting a trial balance.',
      },
      {
        slug: 'final-accounts',
        name: 'Final Accounts',
        description:
          'Trading, profit and loss accounts, the balance sheet, and end-of-period adjustments.',
      },
    ],
  },
  {
    slug: 'physics',
    code: 'PHY',
    name: 'Physics',
    level: 'SENIOR_SECONDARY',
    exams: ['WASSCE', 'PRIVATE_WASSCE'],
    topics: [
      {
        slug: 'mechanics',
        name: 'Mechanics',
        description: 'Motion, forces, momentum, work, energy and power.',
      },
      {
        slug: 'electricity',
        name: 'Electricity',
        description: 'Current, voltage, resistance, circuits and electrical safety.',
      },
    ],
  },
  {
    slug: 'social-studies',
    code: 'SOSC',
    name: 'Social Studies',
    level: 'JUNIOR_SECONDARY',
    exams: ['NPSE', 'BECE'],
    topics: [
      {
        slug: 'citizenship',
        name: 'Citizenship',
        description: 'Rights, responsibilities, governance and community life.',
      },
      {
        slug: 'geography-of-sierra-leone',
        name: 'Geography of Sierra Leone',
        description: 'Regions, districts, climate, rivers and natural resources.',
      },
    ],
  },
];

export interface SeedPaper {
  examType: ExamType;
  subjectSlug: string;
  year: number;
  paperNumber: string;
  type: PaperType;
  titleSuffix?: string;
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  rightsStatus: RightsStatus;
  distributionMode: DistributionMode;
  source: string;
  acquisitionMethod: string;
  restrictions?: string;
  /** Whether a placeholder asset row is created for this paper. */
  hasAsset: boolean;
}

/**
 * The spread below is deliberate. It gives QA and the acceptance tests at least
 * one paper in every meaningful state, including the ones that must be blocked:
 *
 *   AUTHORIZED + VIEW_DOWNLOAD  -> fully available          (E2E-04)
 *   AUTHORIZED + VIEW_ONLY      -> readable, no download    (E2E-05)
 *   RESTRICTED + VIEW_ONLY      -> readable under condition
 *   RESTRICTED + NONE           -> metadata only
 *   REQUESTED  + NONE           -> permission pending
 *   UNKNOWN    + NONE           -> metadata only, never served
 *   DENIED     + NONE           -> listed, never served
 *   PENDING verification        -> not listed at all
 *   WITHDRAWN                   -> not listed at all
 */
export const PAPERS: SeedPaper[] = [
  // --- WASSCE ---------------------------------------------------------------
  {
    examType: 'WASSCE',
    subjectSlug: 'mathematics',
    year: 2023,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'mathematics',
    year: 2022,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_ONLY',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    restrictions: 'Viewing permitted in-app; redistribution of the file is not permitted.',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'biology',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'biology',
    year: 2022,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'RESTRICTED',
    distributionMode: 'VIEW_ONLY',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    restrictions: 'Permission covers in-app study use only.',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'chemistry',
    year: 2023,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'REQUESTED',
    distributionMode: 'NONE',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Permission request pending',
    hasAsset: false,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'chemistry',
    year: 2021,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'UNKNOWN',
    distributionMode: 'NONE',
    source: 'Unconfirmed source',
    acquisitionMethod: 'Source not yet documented',
    hasAsset: false,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'physics',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'physics',
    year: 2022,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'DENIED',
    distributionMode: 'NONE',
    source: 'Rights holder declined',
    acquisitionMethod: 'Permission requested and declined',
    hasAsset: false,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'english-language',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'english-language',
    year: 2021,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  // Not verified yet — must not appear in any public listing.
  {
    examType: 'WASSCE',
    subjectSlug: 'physics',
    year: 2021,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'PENDING',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Awaiting content verification',
    hasAsset: false,
  },
  // Withdrawn — must disappear from listings while keeping its audit history.
  {
    examType: 'WASSCE',
    subjectSlug: 'chemistry',
    year: 2020,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'WITHDRAWN',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Withdrawn at the request of the source',
    hasAsset: false,
  },

  // --- Private WASSCE -------------------------------------------------------
  {
    examType: 'PRIVATE_WASSCE',
    subjectSlug: 'mathematics',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'PRIVATE_WASSCE',
    subjectSlug: 'english-language',
    year: 2022,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'RESTRICTED',
    distributionMode: 'NONE',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    restrictions: 'Metadata may be listed; the document may not be shared.',
    hasAsset: false,
  },

  // --- BECE -----------------------------------------------------------------
  {
    examType: 'BECE',
    subjectSlug: 'mathematics',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'BECE',
    subjectSlug: 'mathematics',
    year: 2022,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'BECE',
    subjectSlug: 'integrated-science',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'BECE',
    subjectSlug: 'integrated-science',
    year: 2022,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_ONLY',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    restrictions: 'In-app viewing only.',
    hasAsset: true,
  },
  {
    examType: 'BECE',
    subjectSlug: 'english-language',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'BECE',
    subjectSlug: 'social-studies',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'REQUESTED',
    distributionMode: 'NONE',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Permission request pending',
    hasAsset: false,
  },

  // --- NPSE -----------------------------------------------------------------
  {
    examType: 'NPSE',
    subjectSlug: 'general-science',
    year: 2022,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'financial-accounting',
    year: 2023,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'WASSCE',
    subjectSlug: 'chemistry',
    year: 2022,
    paperNumber: '2',
    type: 'THEORY',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'NPSE',
    subjectSlug: 'mathematics',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'NPSE',
    subjectSlug: 'english-language',
    year: 2023,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    hasAsset: true,
  },
  {
    examType: 'NPSE',
    subjectSlug: 'social-studies',
    year: 2022,
    paperNumber: '1',
    type: 'OBJECTIVE',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_ONLY',
    source: 'Demonstration source (synthetic record)',
    acquisitionMethod: 'Created for demonstration',
    restrictions: 'In-app viewing only.',
    hasAsset: true,
  },
];

/**
 * Retrieval corpus entries.
 *
 * These are original topic notes written for this project, not extracts from any
 * examination paper — which is why they are indexed as APPROVED_MATERIAL with
 * AUTHORIZED rights. They give the RAG pipeline something real to ground on so
 * retrieval can be demonstrated and tested without touching third-party content.
 */
export interface SeedMaterial {
  sourceId: string;
  title: string;
  subjectSlug: string;
  topicSlug: string;
  examType: ExamType | null;
  content: string;
}

export const MATERIALS: SeedMaterial[] = [
  {
    sourceId: 'material-math-algebra-01',
    title: 'Solving linear equations',
    subjectSlug: 'mathematics',
    topicSlug: 'algebra',
    examType: 'WASSCE',
    content: `A linear equation has the unknown raised only to the power one, such as 3x + 5 = 20.
The aim is to get the unknown alone on one side.

Method:
1. Remove anything added or subtracted on the side with the unknown, by doing the opposite to both sides. From 3x + 5 = 20, subtract 5 from both sides to get 3x = 15.
2. Remove anything multiplying the unknown, by dividing both sides. From 3x = 15, divide both sides by 3 to get x = 5.
3. Check by substituting back: 3(5) + 5 = 20, which is correct.

When the unknown appears on both sides, collect the unknown terms on one side first. For 5x - 4 = 2x + 11, subtract 2x from both sides to get 3x - 4 = 11, then add 4 to get 3x = 15, so x = 5.

When there are brackets, expand first. For 2(x + 3) = 14, expand to 2x + 6 = 14, then 2x = 8, so x = 4.

Common mistakes: doing an operation to only one side; changing a sign when moving a term across the equals sign incorrectly; and dividing only one term on a side instead of every term.`,
  },
  {
    sourceId: 'material-math-geometry-01',
    title: 'Angles in triangles and on straight lines',
    subjectSlug: 'mathematics',
    topicSlug: 'geometry',
    examType: 'BECE',
    content: `Angle facts used constantly in geometry questions:

- Angles on a straight line add up to 180 degrees.
- Angles around a point add up to 360 degrees.
- The three angles inside any triangle add up to 180 degrees.
- Angles in a quadrilateral add up to 360 degrees.
- Vertically opposite angles are equal.

Triangle types: an equilateral triangle has three equal sides and three 60-degree angles. An isosceles triangle has two equal sides and the two base angles are equal. A right-angled triangle contains one 90-degree angle.

The exterior angle of a triangle equals the sum of the two interior opposite angles. If a triangle has interior angles of 50 and 60 degrees, the exterior angle at the third vertex is 110 degrees.

Working method: label what you know on the diagram, name the fact you are using at each step, and write the reason beside each line of working. Marks are usually available for the reason as well as the number.`,
  },
  {
    sourceId: 'material-bio-cell-01',
    title: 'Cell structure and function',
    subjectSlug: 'biology',
    topicSlug: 'cell-biology',
    examType: 'WASSCE',
    content: `All living things are made of cells. Cells are described as either prokaryotic (no true nucleus, such as bacteria) or eukaryotic (with a nucleus, such as plant and animal cells).

Structures found in a typical animal cell:
- Cell membrane: controls what enters and leaves the cell; it is partially permeable.
- Cytoplasm: the jelly-like medium where most chemical reactions happen.
- Nucleus: holds the genetic material and controls the activities of the cell.
- Mitochondria: the site of aerobic respiration, releasing energy from glucose.
- Ribosomes: where proteins are made.

Plant cells have all of the above plus:
- Cell wall made of cellulose, which gives shape and support.
- Chloroplasts containing chlorophyll, where photosynthesis happens.
- A large permanent vacuole filled with cell sap, which keeps the cell turgid.

Movement across the membrane: diffusion is the net movement of particles from high to low concentration; osmosis is the movement of water across a partially permeable membrane from a dilute to a more concentrated solution; active transport moves substances against the concentration gradient and requires energy from respiration.`,
  },
  {
    sourceId: 'material-bio-genetics-01',
    title: 'Basic inheritance and monohybrid crosses',
    subjectSlug: 'biology',
    topicSlug: 'genetics',
    examType: 'WASSCE',
    content: `A gene is a section of DNA that codes for a characteristic. Different versions of the same gene are called alleles. An organism carries two alleles for each gene, one from each parent.

An allele is dominant if it shows in the organism whenever it is present, and recessive if it only shows when both alleles are recessive. Dominant alleles are written as a capital letter, recessive as the same letter in lower case.

Genotype means the alleles an organism has, such as Tt. Phenotype means the characteristic you can observe, such as tall. An organism is homozygous when both alleles are the same (TT or tt) and heterozygous when they differ (Tt).

A monohybrid cross follows one characteristic. Crossing two heterozygous tall plants (Tt x Tt) gives the genotypes TT, Tt, Tt, tt, which is a 3:1 ratio of tall to short in the phenotype.

Use a Punnett square: write one parent's alleles across the top, the other down the side, and fill each box with the combination. Always state the ratio and say clearly which phenotype it refers to.`,
  },
  {
    sourceId: 'material-chem-atomic-01',
    title: 'Atomic structure and the periodic table',
    subjectSlug: 'chemistry',
    topicSlug: 'atomic-structure',
    examType: 'WASSCE',
    content: `An atom has a small central nucleus containing protons and neutrons, surrounded by electrons in shells.

- Proton: relative charge +1, relative mass 1.
- Neutron: relative charge 0, relative mass 1.
- Electron: relative charge -1, relative mass negligible.

The atomic number is the number of protons and defines the element. The mass number is the total number of protons and neutrons. The number of neutrons is the mass number minus the atomic number.

Isotopes are atoms of the same element with the same number of protons but different numbers of neutrons. They have the same chemical properties because chemical behaviour depends on electron arrangement.

Electron shells fill in order: 2 in the first shell, then 8, then 8. Sodium has 11 electrons arranged 2, 8, 1.

In the periodic table, the group number tells you the number of electrons in the outer shell, and the period number tells you how many shells are occupied. Group 1 metals have one outer electron and are very reactive; Group 8 (noble gases) have full outer shells and are unreactive.`,
  },
  {
    sourceId: 'material-phy-mechanics-01',
    title: 'Motion, forces and the equations of motion',
    subjectSlug: 'physics',
    topicSlug: 'mechanics',
    examType: 'WASSCE',
    content: `Speed is distance divided by time. Velocity is speed in a stated direction. Acceleration is the rate of change of velocity, calculated as (final velocity - initial velocity) divided by time.

The equations of motion for constant acceleration, with u as initial velocity, v as final velocity, a as acceleration, t as time and s as displacement:
- v = u + at
- s = ut + (1/2)at squared
- v squared = u squared + 2as

Newton's laws:
1. An object stays at rest or moves at constant velocity unless a resultant force acts on it.
2. Resultant force equals mass times acceleration (F = ma).
3. For every action there is an equal and opposite reaction.

Weight is the force of gravity on a mass: W = mg, where g is about 9.8 metres per second squared.

Method for a numerical question: list the quantities you are given with their symbols, identify what is asked for, choose the equation that links them, substitute, then state the unit. Marks are usually given for the correct equation even if the arithmetic slips.`,
  },
  {
    sourceId: 'material-eng-comprehension-01',
    title: 'Approaching a comprehension passage',
    subjectSlug: 'english-language',
    topicSlug: 'comprehension',
    examType: 'BECE',
    content: `Comprehension tests whether you can find, interpret and explain information from a passage.

A reliable method:
1. Read the whole passage once for the general sense before looking at any question.
2. Read the questions, then read the passage again with those questions in mind.
3. Find the part of the passage that answers each question and mark it.
4. Answer in your own words wherever the question allows it. Copying a whole sentence rarely earns full marks.
5. Check how many marks a question carries. Two marks usually means two separate points are wanted.

Question types you will meet:
- Literal: the answer is stated directly in the passage.
- Inference: the answer is suggested but not stated, so you must explain what the writer implies and point to the words that show it.
- Vocabulary in context: give the meaning the word carries in that sentence, not its dictionary meaning in general.
- Grammatical naming: identify the part of speech or the function of an underlined phrase.

Answer in complete sentences unless told otherwise, and keep to the tense used in the question.`,
  },
  {
    sourceId: 'material-eng-grammar-01',
    title: 'Subject-verb agreement and common errors',
    subjectSlug: 'english-language',
    topicSlug: 'grammar',
    examType: 'WASSCE',
    content: `A verb must agree with its subject in number.

- A singular subject takes a singular verb: The boy walks to school.
- A plural subject takes a plural verb: The boys walk to school.

Cases that catch candidates out:
- Words between the subject and verb do not change the agreement. In "The box of books is heavy", the subject is "box", not "books", so the verb is "is".
- Subjects joined by "and" are usually plural: Salu and Fatmata are here.
- Subjects joined by "or" or "nor" agree with the nearer subject: Neither the teacher nor the pupils were present.
- "Each", "every", "everyone", "somebody" and "nobody" are singular: Everyone has arrived.
- Collective nouns such as "team" or "committee" take a singular verb when acting as one unit.

Other frequent errors: using the past tense after "did" (write "did not go", not "did not went"); double negatives; and confusing "their", "there" and "they're".`,
  },
  {
    sourceId: 'material-isci-living-01',
    title: 'Classification and characteristics of living things',
    subjectSlug: 'integrated-science',
    topicSlug: 'living-things',
    examType: 'BECE',
    content: `All living things carry out seven life processes, often remembered as MRS GREN: Movement, Respiration, Sensitivity, Growth, Reproduction, Excretion and Nutrition.

Living things are sorted into groups so they can be studied. The main kingdoms are animals, plants, fungi, protists and bacteria.

Animals are divided into vertebrates, which have a backbone, and invertebrates, which do not. The five vertebrate groups are fish, amphibians, reptiles, birds and mammals. Mammals have hair, give birth to live young and feed them on milk. Birds have feathers and lay hard-shelled eggs. Reptiles have dry scaly skin and lay soft-shelled eggs on land. Amphibians live partly in water and partly on land. Fish have gills and wet scales.

Nutrition: plants make their own food by photosynthesis and are called autotrophs. Animals take in ready-made food and are called heterotrophs.

A balanced diet contains carbohydrates for energy, proteins for growth and repair, fats for stored energy, vitamins and minerals for health, fibre for digestion, and water.`,
  },
  {
    sourceId: 'material-sosc-citizenship-01',
    title: 'Rights and responsibilities of a citizen',
    subjectSlug: 'social-studies',
    topicSlug: 'citizenship',
    examType: 'BECE',
    content: `A citizen is a legally recognised member of a country who owes allegiance to it and is entitled to its protection.

Ways citizenship may be acquired include birth, descent (through parents), registration and naturalisation.

Rights commonly held by citizens include the right to life, the right to education, freedom of speech and expression, freedom of movement, freedom of worship, the right to own property, and the right to a fair hearing.

Responsibilities that go with those rights include obeying the law, paying taxes, protecting public property, respecting the rights of others, taking part in community development, and voting in elections where eligible.

Rights and responsibilities are linked: the right to a clean environment carries the responsibility not to pollute it, and the right to free expression carries the responsibility not to spread falsehood that harms others.

Good citizenship also involves tolerance of different ethnic groups and religions, which supports national unity and peace.`,
  },
];

export interface SeedPack {
  slug: string;
  title: string;
  description: string;
  examType: ExamType;
  subjectSlug?: string;
}

export const PACKS: SeedPack[] = [
  {
    slug: 'wassce-mathematics-core',
    title: 'WASSCE Mathematics core pack',
    description:
      'Paper details and topic notes for WASSCE Mathematics, so you can revise without a connection.',
    examType: 'WASSCE',
    subjectSlug: 'mathematics',
  },
  {
    slug: 'bece-science-core',
    title: 'BECE Integrated Science core pack',
    description: 'Paper details and topic notes for BECE Integrated Science.',
    examType: 'BECE',
    subjectSlug: 'integrated-science',
  },
  {
    slug: 'npse-starter',
    title: 'NPSE starter pack',
    description: 'A small pack of NPSE paper details for offline browsing.',
    examType: 'NPSE',
  },
];
