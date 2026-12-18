// Pre-written class lessons (tested, always available offline). The AI can generate more; these are the safe fallback and the demo set.
import { levelIndex, type Lesson, type LevelId, type Step } from './board';
import { fractionLessons } from "./fraction-path";
import { classLibrary } from './class-library';
import { subjectOf } from './subjects';

const fractions: Lesson = {
  id: 'maths-adding-fractions', level: 'P5', subject: 'Mathematics', topic: 'Adding fractions', title: 'Adding fractions',
  keywords: ['fraction', 'fractions', 'adding fractions', 'add fractions', 'pizza'],
  steps: [
    { do: 'write', text: 'Adding fractions', style: 'title', id: 't' },
    { do: 'say', say: 'A fraction is a part of a whole. Today we learn to add fractions, step by step.' },
    { do: 'draw', shape: 'pie', parts: 4, filled: 1, id: 'p1', say: 'Here is a pizza cut into 4 equal slices. One slice is shaded.' },
    { do: 'write', text: '1/4', id: 'f1', say: 'This is one quarter. The bottom number says how many equal parts. The top number says how many parts we have.' },
    { do: 'mark', target: 'f1', how: 'circle', ink: 'red' },
    { do: 'write', text: '1/4 + 2/4', id: 'e1', say: 'Now add one quarter and two quarters. The slices are the same size, so we only add the tops.' },
    { do: 'write', text: 'tops: 1 + 2 = 3', id: 'e2', ink: 'blue', style: 'note' },
    { do: 'write', text: 'the bottom stays 4', id: 'e3', ink: 'blue', style: 'note' },
    { do: 'write', text: '= 3/4', id: 'e4', ink: 'green', say: 'So one quarter plus two quarters makes three quarters.' },
    { do: 'mark', target: 'e4', how: 'box', ink: 'green' },
    { do: 'draw', shape: 'pie', parts: 4, filled: 3, id: 'p2', say: 'See? Three slices are shaded now.' },
    { do: 'ask', id: 'a1', question: 'Your turn:  2/5 + 1/5 = ?', kind: 'text', answers: ['3/5'], placeholder: 'e.g. 1/2',
      hints: ['The bottoms are both 5, so the bottom stays 5. Only the tops are added.', 'Add the tops: what is 2 plus 1? Write that number over the bottom number 5.'],
      solution: [{ do: 'write', text: '2 + 1 = 3', style: 'note', ink: 'blue', say: 'Add the tops: two plus one.' }, { do: 'write', text: '= 3/5', ink: 'green', say: 'Keep the bottom: five.' }],
      explain: 'When the bottoms are the same, add the tops and keep the bottom.' },
    { do: 'write', text: 'Different bottoms', style: 'title', id: 't2', say: 'What if the bottoms are different?' },
    { do: 'write', text: '1/2 + 1/4', id: 'd1', say: 'Take one half plus one quarter. We cannot add halves and quarters directly, because the slices are different sizes.' },
    { do: 'draw', shape: 'bar', parts: 2, filled: 1, id: 'b1', say: 'This bar is cut in halves.' },
    { do: 'draw', shape: 'bar', parts: 4, filled: 2, id: 'b2', say: 'This bar is cut in quarters. Look: one half covers the same space as two quarters.' },
    { do: 'write', text: '1/2 = 2/4', id: 'd2', ink: 'blue', say: 'So we change one half into two quarters. Now the slices match.' },
    { do: 'arrow', from: 'd1', to: 'd2', ink: 'blue' },
    { do: 'write', text: '2/4 + 1/4 = 3/4', id: 'd3', ink: 'green', say: 'Add the tops, keep the bottom: three quarters.' },
    { do: 'mark', target: 'd3', how: 'box', ink: 'green' },
    { do: 'ask', id: 'a2', question: 'Your turn:  1/3 + 1/6 = ?', kind: 'text', answers: ['1/2', '3/6'], placeholder: 'e.g. 1/2',
      hints: ['Make the bottoms the same first. How many sixths are the same as one third?', 'Multiply the top and the bottom of 1/3 by 2 to turn it into sixths, then add the tops.'],
      solution: [{ do: 'write', text: '1/3 = 2/6', style: 'note', ink: 'blue', say: 'One third is two sixths.' }, { do: 'write', text: '2/6 + 1/6 = 3/6', say: 'Add the tops.' }, { do: 'write', text: '3/6 = 1/2', ink: 'green', say: 'Three sixths simplifies to one half.' }],
      explain: 'Make the bottoms equal first, then add the tops. You can simplify at the end.' },
  ],
};

const algebra: Lesson = {
  id: 'maths-algebra-intro', level: 'JSS1', subject: 'Mathematics', topic: 'Algebra: solving equations', title: 'Algebra: finding x',
  keywords: ['algebra', 'equation', 'equations', 'solve', 'solving', 'linear equation', 'unknown', 'letters', 'x', 'balance'],
  steps: [
    { do: 'write', text: 'Algebra: finding x', style: 'title', id: 't' },
    { do: 'say', say: 'In algebra, a letter stands for a number we do not know yet. Our job is to find it.' },
    { do: 'write', text: 'x + 3 = 7', id: 'eq1', say: 'Think of x as a hidden number. x plus three makes seven.' },
    { do: 'mark', target: 'eq1', how: 'box', ink: 'red' },
    { do: 'say', say: 'An equation is like a balance. Whatever we do to one side, we must do to the other side.' },
    { do: 'write', text: 'x + 3 - 3 = 7 - 3', id: 's1', ink: 'blue', say: 'To get x alone, take away three from both sides.' },
    { do: 'write', text: 'x = 4', id: 's2', ink: 'green', say: 'Seven minus three is four. So x is four.' },
    { do: 'mark', target: 's2', how: 'box', ink: 'green' },
    { do: 'write', text: 'Check: 4 + 3 = 7', style: 'note', ink: 'green', say: 'Always check by putting the answer back. Four plus three is seven. It works.' },
    { do: 'write', text: 'Two steps', style: 'title', id: 't2', say: 'Now an equation with two steps.' },
    { do: 'write', text: '2x + 4 = 14', id: 'eq2', say: '2x means two times x. First we remove the plus four.' },
    { do: 'write', text: '2x + 4 - 4 = 14 - 4', id: 'm1', ink: 'blue' },
    { do: 'write', text: '2x = 10', id: 'm2', say: 'Now two times x equals ten. To undo times two, divide both sides by two.' },
    { do: 'write', text: 'x = 10/2', id: 'm3', ink: 'blue' },
    { do: 'write', text: 'x = 5', id: 'm4', ink: 'green', say: 'So x is five.' },
    { do: 'mark', target: 'm4', how: 'box', ink: 'green' },
    { do: 'ask', id: 'a1', question: 'Your turn:  x + 9 = 20.  x = ?', kind: 'text', answers: ['11', 'x=11'], placeholder: 'x = ?',
      hints: ['Remove the plus nine by doing the opposite to both sides.', 'Subtract nine from both sides: what is 20 minus 9?'],
      solution: [{ do: 'write', text: 'x + 9 - 9 = 20 - 9', style: 'note', ink: 'blue', say: 'Subtract nine from both sides.' }, { do: 'write', text: 'x = 11', ink: 'green' }],
      explain: 'Do the opposite operation on both sides to get x alone.' },
    { do: 'ask', id: 'a2', question: 'Your turn:  3x - 5 = 10.  x = ?', kind: 'text', answers: ['5', 'x=5'], placeholder: 'x = ?',
      hints: ['First remove the minus five: do the opposite and add five to both sides.', 'After that, 3x equals a number. Divide both sides by 3 to get x alone.'],
      solution: [{ do: 'write', text: '3x - 5 + 5 = 10 + 5', style: 'note', ink: 'blue', say: 'Add five to both sides.' }, { do: 'write', text: '3x = 15', say: 'Three times x is fifteen.' }, { do: 'write', text: 'x = 15/3', ink: 'blue' }, { do: 'write', text: 'x = 5', ink: 'green' }],
      explain: 'Undo the subtraction by adding, then undo the multiplication by dividing.' },
  ],
};

const simultaneous: Lesson = {
  id: 'maths-simultaneous', level: 'JSS3', subject: 'Mathematics', topic: 'Simultaneous equations', title: 'Two equations, two unknowns',
  keywords: ['simultaneous', 'simultaneous equations', 'two equations', 'elimination', 'a and b', 'two unknowns', 'system of equations', 'find a and b'],
  steps: [
    { do: 'write', text: 'Two equations, two unknowns', style: 'title', id: 't' },
    { do: 'say', say: 'Let us find two mystery numbers, A and B.' },
    { do: 'write', text: 'A + B = 5', id: 'e0', say: 'Suppose A plus B equals five. Can we find A and B?' },
    { do: 'write', text: 'A = 1, B = 4   or   A = 2, B = 3   or   A = 0, B = 5', style: 'note', id: 'many', ink: 'blue', say: 'Many pairs work. One equation is not enough. We need a second clue.' },
    { do: 'write', text: 'A + B = 5     (1)', id: 'n1', say: 'Here is the second clue. Now we have two equations.' },
    { do: 'write', text: 'A - B = 1     (2)', id: 'n2' },
    { do: 'say', say: 'Look at B in both equations. One has plus B, the other has minus B. If we add the equations, B cancels out.' },
    { do: 'arrow', from: 'n1', to: 'n2', ink: 'red' },
    { do: 'write', text: '2A = 6', id: 's1', ink: 'blue', say: 'A plus A is two A. Five plus one is six.' },
    { do: 'write', text: 'A = 3', id: 's2', ink: 'green', say: 'Divide both sides by two. A is three.' },
    { do: 'mark', target: 's2', how: 'box', ink: 'green' },
    { do: 'write', text: '3 + B = 5', id: 's3', say: 'Now put A equals three back into equation one.' },
    { do: 'write', text: 'B = 2', id: 's4', ink: 'green', say: 'Five minus three is two. So B is two.' },
    { do: 'mark', target: 's4', how: 'box', ink: 'green' },
    { do: 'write', text: 'Check (2): 3 - 2 = 1  OK', style: 'note', ink: 'green', say: 'Check in equation two: three minus two is one. Both equations work.' },
    { do: 'ask', id: 'a1', question: 'Your turn:  P + Q = 9  and  P - Q = 3.  Find P and Q.', kind: 'text', answers: ['p=6, q=3'], placeholder: 'P = ?, Q = ?',
      hints: ['Add the two equations. The Q and the minus Q cancel, so only P is left.', 'You will get 2P equals a number. Divide by 2 to find P, then put it back into P + Q = 9 to find Q.'],
      solution: [{ do: 'write', text: '2P = 12', style: 'note', ink: 'blue', say: 'Add the equations: P plus P, and nine plus three.' }, { do: 'write', text: 'P = 6', ink: 'green' }, { do: 'write', text: '6 + Q = 9', style: 'note', ink: 'blue', say: 'Put P back into the first equation.' }, { do: 'write', text: 'Q = 3', ink: 'green' }],
      explain: 'Adding the equations cancelled Q. Then you found P, and put it back to find Q.' },
  ],
};

const mixtures: Lesson = {
  id: 'chem-separating-mixtures', level: 'JSS2', subject: 'Chemistry', topic: 'Separating mixtures', title: 'Separating a mixture',
  keywords: ['mixture', 'mixtures', 'separating', 'separation', 'filtration', 'filter', 'evaporation', 'soluble', 'insoluble', 'solution', 'chemistry basics'],
  steps: [
    { do: 'write', text: 'Separating a mixture', style: 'title', id: 't' },
    { do: 'write', text: 'Mixture = substances mixed together, not chemically joined', id: 'def', say: 'A mixture is two or more substances that are only mixed together. They are not chemically joined, so each keeps its own properties.' },
    { do: 'draw', shape: 'beaker', level: 0.6, colour: '#cde8ff', label: 'sand + salt + water', id: 'b1', say: 'Here is a beaker with sand and salt in water.' },
    { do: 'write', text: 'Sand: insoluble (does not dissolve)', id: 'w1', ink: 'blue', say: 'Sand does not dissolve in water. We say it is insoluble.' },
    { do: 'write', text: 'Salt: soluble (dissolves)', id: 'w2', ink: 'blue', say: 'Salt dissolves in water. We say it is soluble.' },
    { do: 'write', text: 'Step 1: Filter', id: 'st1', say: 'Step one: filter. The sand is stuck on the filter paper, and the salt water passes through.' },
    { do: 'mark', target: 'st1', how: 'underline', ink: 'red' },
    { do: 'draw', shape: 'beaker', level: 0.4, colour: '#e3f2ff', label: 'salt water (filtrate)', id: 'b2' },
    { do: 'arrow', from: 'b1', to: 'b2', ink: 'blue' },
    { do: 'write', text: 'Step 2: Evaporate', id: 'st2', say: 'Step two: heat the salt water. The water evaporates as steam, and white salt crystals are left behind.' },
    { do: 'mark', target: 'st2', how: 'underline', ink: 'red' },
    { do: 'draw', shape: 'beaker', level: 0.06, colour: '#ffffff', label: 'salt crystals', id: 'b3' },
    { do: 'ask', id: 'a1', question: 'Which method separates sand from water?', kind: 'choice', answers: ['filter'],
      options: [{ id: 'filter', label: 'Filtering' }, { id: 'evap', label: 'Evaporation', why: 'Evaporation boils the water away and leaves the sand behind, but we lose the water. We want something that holds back the sand and lets the water through.' }, { id: 'dissolve', label: 'Dissolving', why: 'Sand is insoluble, so it will not dissolve however long you wait. We must physically hold it back.' }],
      hints: ['Sand is a solid that does not dissolve. What could hold back solid pieces but let liquid pass through?', 'Think of the paper in the funnel that trapped the sand in our picture.'],
      solution: [{ do: 'write', text: 'Sand is insoluble', style: 'note', ink: 'blue', say: 'Sand does not dissolve, so it stays as tiny solid pieces.' }, { do: 'write', text: 'Filter paper traps the sand', ink: 'green', say: 'Filter paper holds back the sand and lets the water pass through.' }],
      explain: 'Filtering separates an insoluble solid from a liquid.' },
    { do: 'ask', id: 'a2', question: 'After filtering, how do we get the salt out of the salt water?', kind: 'choice', answers: ['evap'],
      options: [{ id: 'filter2', label: 'Filter it again', why: 'The salt is dissolved. Its particles are so tiny that they pass straight through the filter paper again.' }, { id: 'evap', label: 'Evaporate the water' }, { id: 'more', label: 'Add more water', why: 'More water only makes the salt solution weaker. It does not bring the salt back out.' }],
      hints: ['The salt is dissolved, so a filter cannot catch it. What could remove only the water?', 'Remember step two: heating drives the water away as steam.'],
      solution: [{ do: 'write', text: 'Heat the salt water', style: 'note', ink: 'blue', say: 'Heating turns the water into steam.' }, { do: 'write', text: 'Salt crystals are left', ink: 'green', say: 'The salt stays behind as crystals.' }],
      explain: 'Evaporation removes the liquid and leaves the dissolved solid.' },
  ],
};

const agreement: Lesson = {
  id: 'english-subject-verb', level: 'JSS1', subject: 'English Language', topic: 'Subject and verb agreement', title: 'Subject and verb agreement',
  keywords: ['subject verb', 'subject-verb', 'agreement', 'concord', 'grammar', 'verbs', 'verb', 'sentence', 'singular', 'plural'],
  steps: [
    { do: 'write', text: 'Subject and verb agreement', style: 'title', id: 't' },
    { do: 'say', say: 'The subject is who or what the sentence is about. The verb is the action. They must agree.' },
    { do: 'write', text: 'One boy  →  plays', id: 'r1', say: 'One boy plays. One person, so the verb takes an s.' },
    { do: 'write', text: 'Two boys  →  play', id: 'r2', say: 'Two boys play. More than one person, so the verb has no s.' },
    { do: 'arrow', from: 'r1', to: 'r2', ink: 'red' },
    { do: 'write', text: 'singular subject  →  verb + s', id: 'rule1', ink: 'blue' },
    { do: 'write', text: 'plural subject  →  verb with no s', id: 'rule2', ink: 'blue', say: 'Remember these two rules.' },
    { do: 'mark', target: 'rule1', how: 'box', ink: 'green' },
    { do: 'mark', target: 'rule2', how: 'box', ink: 'green' },
    { do: 'ask', id: 'a1', question: 'The girls ____ to school every day.', kind: 'choice', answers: ['go'],
      options: [{ id: 'go', label: 'go' }, { id: 'goes', label: 'goes', why: '"The girls" means more than one girl. A plural subject takes a verb with no s, so "goes" does not fit.' }, { id: 'going', label: 'going', why: '"Going" is not a complete verb on its own here. We need a plain verb that agrees with "the girls".' }],
      hints: ['Count the girls: is the subject singular or plural?', 'The subject is plural, so use the verb with no s.'],
      solution: [{ do: 'write', text: 'The girls = plural', style: 'note', ink: 'blue', say: 'More than one girl, so the subject is plural.' }, { do: 'write', text: 'The girls go to school.', ink: 'green', say: 'Plural subject, verb with no s.' }],
      explain: 'A plural subject takes a verb with no s.' },
    { do: 'ask', id: 'a2', question: 'My sister ____ (to cook) rice every Sunday.', kind: 'text', answers: ['cooks'], placeholder: 'the verb',
      hints: ['Is "my sister" one person or more than one person?', 'One person is a singular subject, so the verb takes an s on the end.'],
      solution: [{ do: 'write', text: 'My sister = singular', style: 'note', ink: 'blue', say: 'One sister, so the subject is singular.' }, { do: 'write', text: 'My sister cooks rice.', ink: 'green' }],
      explain: 'A singular subject takes a verb with s.' },
  ],
};

const decimals: Lesson = {
  id: 'maths-decimal-place-value', level: 'P6', subject: 'Mathematics', topic: 'Decimal place value', title: 'Decimal place value',
  keywords: ['decimal', 'decimals', 'decimal place value', 'tenths', 'hundredths', 'decimal point'],
  steps: [
    { do: 'write', text: 'Decimal place value', style: 'title', id: 'decimal-title' },
    { do: 'draw', shape: 'bar', parts: 10, filled: 4, id: 'decimal-tenths', say: 'This bar is one whole split into ten equal parts. Four shaded parts are four tenths.' },
    { do: 'write', text: '4/10 = 0.4', id: 'decimal-model', say: 'The first place to the right of the decimal point is tenths. A four in that place means four tenths.' },
    { do: 'write', text: '3.4 = 3 + 4/10', id: 'decimal-example', say: 'Three is to the left of the point, so it is three wholes. The four on the right adds four tenths.' },
    { do: 'mark', target: 'decimal-example', how: 'underline', ink: 'blue' },
    { do: 'ask', id: 'decimal-tenths-check', kind: 'text', question: 'In 5.7, which digit is in the tenths place?', answers: ['7'],
      hints: ['Find the decimal point first. Tenths are on the right side.', 'Look at the digit immediately to the right of the decimal point.'],
      solution: [{ do: 'write', text: '5.7 = 5 + 7/10', ink: 'blue', say: 'Five is the whole number part. The digit on the right is seven, so it means seven tenths.' }],
      explain: 'The first digit to the right of the decimal point tells us how many tenths there are.' },
    { do: 'write', text: '3.46 = 3 + 4/10 + 6/100', id: 'decimal-hundredths', say: 'The second place to the right is hundredths. Here we have four tenths and six hundredths.' },
    { do: 'ask', id: 'decimal-hundredths-check', kind: 'text', question: 'In 2.35, which digit is in the hundredths place?', answers: ['5'],
      hints: ['Begin at the decimal point and move right. The first digit is tenths.', 'Move one more place to the right. This second digit is the hundredths digit.'],
      solution: [{ do: 'write', text: '2.35 = 2 + 3/10 + 5/100', ink: 'blue', say: 'Three is in the tenths place. Five is the next digit, so it means five hundredths.' }],
      explain: 'The second digit to the right of the decimal point tells us how many hundredths there are.' },
  ],
};

// An original practice lesson. Placement is provisional pending syllabus review.
const functions: Lesson = {
  id: 'maths-functions', level: 'SS1', subject: 'Mathematics', topic: 'Functions', title: 'Functions',
  keywords: ['function', 'functions', 'input and output', 'domain and range', 'function notation'],
  steps: [
    { do: 'write', id: 'rule', style: 'title', text: 'Input → rule → output',
      say: 'A function gives exactly one output for every allowed input. We will follow a rule, work out its outputs and test whether a rule is a function.' },
    { do: 'write', id: 'price', text: '3 + 2 × number of books', ink: 'blue',
      say: 'Imagine a shop charges 3 leones to deliver an order, plus 2 leones per book. The number of books can change. The delivery charge stays fixed.' },
    { do: 'write', id: 'formula', text: 'f(x) = 2x + 3',
      say: 'Let x stand for the number of books. Read f of x as the total cost for x books. The brackets name the input. They do not mean f times x.' },
    { do: 'write', id: 'worked', text: 'f(4) = 2 × 4 + 3 = 11', ink: 'green',
      say: 'Replace x with 4. Four books cost 8 leones. Add the delivery charge once to get 11. As a check, one more book would raise the cost by 2.' },
    { do: 'mark', target: 'worked', how: 'underline', ink: 'blue' },
    { do: 'write', text: '1 → 5     2 → 7     3 → 9', id: 'mapping',
      say: 'Suppose the only orders allowed are one, two or three books. Those inputs form the domain. The possible costs, five, seven and nine, form the range.' },
    { do: 'write', text: '(2, 7) and (2, 9) cannot both fit', ink: 'red',
      say: 'On a graph the first coordinate is the input. At x equals 2 a vertical line must meet just one output. Two prices for that same order break the rule.' },
    { do: 'write', text: 'g(x) = x²     g(−2) = g(2) = 4',
      say: 'Different inputs can share an output. Squaring sends both negative two and positive two to four. Each input still has exactly one result.' },
    { do: 'ask', id: 'value', kind: 'text', question: 'For f(x) = 2x + 3, what is f(6)?', answers: ['15'],
      hints: ['Replace x with 6 everywhere in the rule.', 'Double six first, then add the fixed delivery charge once.'],
      solution: [{ do: 'write', text: 'f(6) = 2 × 6 + 3 = 12 + 3 = 15', ink: 'green' }],
      explain: 'Six books cost 12 leones before the fixed charge. Adding 3 gives 15 leones.' },
    { do: 'ask', id: 'unique', kind: 'choice', question: 'Which mapping is a function?', answers: ['shared'],
      options: [{ id: 'split', label: '1 → 4, 1 → 5', why: 'The same input, 1, would give two different results.' },
        { id: 'shared', label: '1 → 4, 2 → 4' }],
      hints: ['Compare the numbers before the arrows.', 'A repeated output is allowed. Look for an input with two different outputs.'],
      solution: [{ do: 'write', text: '1 → 4     2 → 4', ink: 'green' }],
      explain: 'Both inputs have just one result. The outputs may be equal.' },
  ],
};

export const LESSONS: Lesson[] = [...fractionLessons, fractions, decimals, functions, algebra, simultaneous, mixtures, agreement, ...classLibrary];
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);

const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
/** Best saved lesson for what the student asked ("I want to learn algebra"). Returns null if nothing is close (then ask the AI). */
export function findLesson(level: string | undefined, subjectText: string | undefined, topicText: string | undefined, { exactClass = false } = {}): Lesson | null {
  const subj = subjectText ? subjectOf(subjectText) : null; const tw = words(topicText ?? ''); const phrase = ' ' + tw.join(' ') + ' ';
  let best: { l: Lesson; score: number } | null = null;
  for (const l of LESSONS) {
    if (exactClass && (l.level !== level || subjectOf(l.subject).id !== subj?.id)) continue;
    let score = 0;
    const kwHit = l.keywords.filter((k) => k.length > 1 && phrase.includes(' ' + k.replace(/-/g, ' ') + ' ')).length;
    if (exactClass && !kwHit) continue;
    score += kwHit * 5;
    if (subj && subj.id !== 'general' && subjectOf(l.subject).id === subj.id) score += 3;
    if (score === 0) continue;
    if (level && levelIndex(level) >= 0) score += Math.max(0, 3 - Math.abs(levelIndex(level) - levelIndex(l.level)));
    if (!best || score > best.score) best = { l, score };
  }
  return best && best.score >= 5 ? best.l : null;
}
export function topicsFor(subjectText: string): string[] { const s = subjectOf(subjectText).id; return LESSONS.filter((l) => subjectOf(l.subject).id === s).map((l) => l.topic); }
export type { Step, LevelId };
