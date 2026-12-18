import { useState } from "react";
import type { Lesson } from "./board";

// These contrasts are authored independently of the graded questions. Never
// take preview text from an ask, its hints, or the worked answer that follows.
export const contrasts: Record<string, string> = {
  "Fraction basics": "If the pieces are different sizes, counting them alone cannot tell us the fraction. Check that the parts are equal first.",
  "Equivalent fractions": "Fold a strip in half. Fold it again and open it up. The same half now covers two of the four sections.",
  "Comparing fractions": "Imagine sharing equal loaves. A piece for one of three people is larger than a piece for one of five.",
  "Adding fractions": "Two quarters and one quarter are three quarter-sized pieces. Their size stays the same.",
  "First sounds": "Say sun and sock slowly. Their endings change, but both begin with the same hiss. Listen to the sound before looking at the spelling.",
  "One more": "Put three stones in a row. Keep all three and put one beside them. Only the new stone changes the count, so you move just one step along the number line.",
  "Naming words": "In ‘Mariama carries rice’, Mariama names a person and rice names a thing. Carries tells us what she does. It is an action word.",
  "Parts of a plant": "Follow water from the soil. Roots take it in, the stem carries it upwards and the leaves use it to make food in sunlight.",
  "Growing number patterns": "Look at 4, 7, 10. Both gaps are 3. Always check a second gap before deciding whether the same rule will work again.",
  "States of water": "Ice holds its shape, liquid water takes the shape of its cup and water vapour spreads out. Heating changes how the particles move. It is still water.",
  "Word relationships": "A key opens a lock. A password opens an account. The words are different, but the first item gives access to the second in both pairs.",
  "Rectangle perimeter": "Imagine walking around a garden 5 m long and 2 m wide. You walk 5, 2, 5 and 2 metres. Multiplying 5 by 2 would measure the ground inside instead.",
  "Past tense": "‘I play’ becomes ‘I played’ for yesterday. ‘I go’ becomes ‘I went’. Check whether the verb follows the usual pattern before adding a new ending.",
  "Missing operations": "With 8 and 2, addition gives 10 and multiplication gives 16. Put the sign back in the gap and check the entire statement.",
  "Food chains": "Grass → grasshopper → bird. The arrow shows energy passing from the food to the eater. Start with a plant that captures light.",
  "Prefixes and meaning": "Take ‘unfair’. Remove un- and fair is still a word. Put it back and the meaning reverses. Check that meaning in the sentence.",
  "Plant cell structures": "The wall helps the cell hold its shape. Just inside it, the membrane controls what enters and leaves. A diagram can show both as outlines.",
  "Average speed": "Cover 12 km in an hour and rest for an hour. The whole trip averages 6 km per hour. The rest adds time even though it adds no distance.",
  "Elements and compounds": "O₂ contains two atoms of the same element. CO₂ has carbon and oxygen bonded together. Count different kinds of atom when deciding which is a compound.",
  "Joining clauses": "‘It rained, so we waited’ gives a result. ‘We waited because it rained’ gives a reason. Decide which idea comes next before picking the joining word.",
  "Electric current": "If 12 coulombs pass a point in 3 seconds, 4 coulombs pass per second on average. That rate is 4 amperes. Charge and current use different units.",
  "Breathing and gas exchange": "Breathing moves air to the lungs. At the tiny air sacs oxygen then moves into the blood and carbon dioxide moves in the opposite direction.",
  "Vector addition": "Imagine walking two steps east and one west. Your net shift is one step east. A northward step changes your other coordinate, so keep the two directions separate.",
  "Relative formula mass": "In CO₂ the small 2 belongs to oxygen alone. Count one carbon and two oxygens before adding their masses. A coefficient before the formula would apply to all of it.",
  "Wave frequency": "Mark a fixed point and count complete waves going past it. Six waves in two seconds means three each second. The height of the waves does not enter this count.",
  "Inherited traits": "An inherited trait is passed on through genetic information. A skill learned through practice can also run in a family, so resemblance alone is insufficient evidence.",
  "Differentiating powers": "The graph of x² is flat at zero and steeper at 3. Its derivative 2x gives slopes 0 and 6 at those inputs. The derivative describes change, not the height of the graph.",
  "Evidence and inference": "A writer mentions wet umbrellas at the door. Rain is a reasonable inference, but a time or a storm would require more evidence. Point to the words supporting the claim.",
};

function FunctionModel() {
  const [books, setBooks] = useState(2);
  return <div className="function-rule">
    <label>Number of books
      <input type="range" min="1" max="3" step="1" value={books} onChange={e => setBooks(e.currentTarget.valueAsNumber)} />
    </label>
    <output aria-live="polite">f({books}) = 2 × {books} + 3 = {books * 2 + 3} leones</output>
    <svg viewBox="0 0 300 142" role="img" aria-label={"Input " + books + " books maps to " + (2*books+3) + " leones. The domain is 1, 2, 3. The range is 5, 7, 9."}>
      <text x="15" y="16">Domain</text><text x="233" y="16">Range</text>
      {[1,2,3].map(n => <g key={n} transform={"translate(0 " + (n * 37 + 5) + ")"} fill={books === n ? "#6d28d9" : "#5f5670"}>
        <path d="M66 0H230m-6 -5l6 5 -6 5" stroke="currentColor" color={books === n ? "#7c3aed" : "#c8c1d6"} strokeWidth={books === n ? 3 : 1.5} fill="none"/>
        <rect x="113" y="-12" width="74" height="24" rx="7" fill={books === n ? "#ede9fe" : "white"}/>
        <text x="40" y="5" textAnchor="middle">{n}</text><text x="150" y="5" textAnchor="middle">× 2 + 3</text>
        <text x="256" y="5" textAnchor="middle">{n * 2 + 3}</text>
      </g>)}
    </svg>
  </div>;
}

export function ConceptReview({lesson, ready, read}: {lesson: Lesson; ready: () => void; read: (lines: string[]) => void}) {
  const firstAsk = lesson.steps.findIndex(step => step.do === "ask");
  const lines = lesson.steps.slice(0, Math.max(0, firstAsk)).flatMap(step =>
    step.do === "ask" || step.do === "clear" ? [] : step.say ? [step.say] : []
  );
  const contrast = contrasts[lesson.topic];
  return <section className="concept-review" data-testid="concept-review" aria-label="Concept review">
    <h3>Before you practise</h3>
    {lesson.id === "maths-functions" ? <FunctionModel/> :
      <p>{contrast ?? lines.at(-1) ?? "Take another look at the worked example on the board."}</p>}
    {lines.length > 0 && <details>
      <summary>Review the explanation</summary>
      {lines.map((line, i) => <p key={i}>{line}</p>)}
      <button type="button" className="text-button" onClick={()=>read(contrast ? [...lines, contrast] : lines)}>Read explanation aloud</button>
    </details>}
    <button type="button" className="button" onClick={ready}>I’m ready to practise</button>
  </section>;
}
