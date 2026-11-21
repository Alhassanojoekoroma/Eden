# 05 — Interactive Lesson Runtime and Widget System
This is the **central technical contract**. Every widget must work without AI, emit semantically meaningful events, expose bounded state, and provide named scene elements the tutor may reference.

## Shared interfaces (normative pseudocode)
```ts
type LessonMode = 'learn' | 'practice' | 'exam';
type SceneObject = { id:string; role:string; label:string; readableDescription:string; capabilities:('highlight'|'point'|'outline'|'annotate'|'ghost_drag')[] };
type StudentAction = { eventId:string; lessonId:string; lessonVersion:number; revision:number; objectId:string; kind:string; value:unknown; at:string };
type Evaluation = { status:'correct'|'incorrect'|'partial'|'incomplete'; score:number; misconceptionCodes:string[]; nextHintLevel:0|1|2|3 };
interface LessonWidget<State> {
  initialize(content:ValidatedLesson):State;
  reduce(state:State, action:StudentAction):State;
  inspect(state:State):{scene:SceneObject[]; learnerProgress:unknown; revision:number};
  evaluate(state:State, answerKey:unknown):Evaluation;
  render(state:State):React.ReactNode;
  describeForScreenReader(state:State):string;
  serialize(state:State):unknown;
}
```

## Widget types, by teaching mechanism
| Family | MVP interaction | Teaching affordance | Exam applicability |
|---|---|---|---|
| `angle_sum` | adjust/select unknown angle, inspect sectors | highlight angle arcs, trace full turn, label sum | BECE, appropriate WASSCE |
| `fraction_shading` | shade pieces, move numerator | outline equal parts, compare representations | NPSE/BECE |
| `number_line` | move marker, enter inequality | draw ticks, point to intervals | NPSE/BECE/WASSCE as appropriate |
| `graph_transform` | move/scale points or curve | animate translation, link equation and graph | WASSCE |
| `cloze` | type or choose missing word | underline clue, focus sentence structure | English across relevant tracks |
| `sentence_order` | reorder phrases/tokens | ghost move and explain grammar | English |
| `pronunciation_practice` | listen and speak, optional transcript | highlight syllables, replay model recording | English; formative only |
| `diagram_label` | drag names to body/system parts | label/outline target parts | Integrated Science |
| `chemistry_reaction` | adjust safe educational simulation parameters | visualize particles, bonds, reaction stages | WASSCE Chemistry |
| `process_sequence` | order science/home-economics steps | animate order and consequences | Integrated Science/Home Economics |
| `code_fill` | fill restricted code tokens | point to line, trace state; NEVER run arbitrary code in browser | Future UniNotepad / optional advanced lessons |

## Widget construction pattern
1. One JSON lesson definition (`schemas/lesson.schema.json`) names track, topic, content, widget type, semantic `sceneObjects`, response validator and explanatory steps.
2. Typed registry `widgetType → reducer+renderer+validator` loads approved content. **No arbitrary HTML/JS from content data.**
3. Local events include stable object IDs and monotonically increasing revision. An action with stale revision is rejected or re-based according to widget-specific policy.
4. `evaluate` computes score deterministically. Multi-part scoring uses explicit marking rules and maximum points.
5. Tutor receives a **minimal** observation (`widgetType`, question, student action summary, evaluation, hint history and registered scene IDs). Never private profile fields unless essential.
6. Visual actions are rendered by a separate component; **never** mutate actual answer state except by explicitly approved `demonstrate` ghost state.

## Example: angles around a point
Four sectors measure 60°, 70°, 80° and 100°. The missing sector is 50° since a complete revolution is 360°. Use learner-provided input; if learner says 40°, validator emits `MISSING_ANGLE_SUM_ERROR`. Tutor may point to each sector, draw a circle arc, ask for total, then hand control back. First hint does not tell the student 50°. On correct response, ask “How did you find it?” and show an optional worked comparison, not a forced redundant lecture. Fixture: `examples/angles_around_point.lesson.json`.

## English interaction
Cloze question must have permitted spelling/case/grammar variants; check against teacher-authored synonyms and contextual rules, not simple literal equality when alternatives exist. Pronunciation uses consented optional audio and never claims to diagnose a speech disorder; provide clear model audio, replay, syllable/text cues, optional confidence-qualified recognition and supportive feedback. Support text-only completion.

## Performance and accessibility
No excessive canvas rerender, 60 FPS target for simple pointer motion when device permits; fallback to reduced motion. SVG semantic descriptions and a no-drag alternative. At 320 px content rearranges vertically. Student input takes precedence over tutor movement; after interaction, cancel old tutorial timeline and fetch new state if needed.

## Content safety
AI cannot invent unseen diagram IDs, change hidden correct answer, or insert unreviewed content into a published question. Expose hints gradually with a 3-level cap, followed by an optional guided worked example in Learn mode only.
