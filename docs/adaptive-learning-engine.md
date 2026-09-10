# Adaptive learning engine

What is built, how it decides, and what it deliberately does not claim.

---

## The loop, and where it currently breaks

```
ASSESS      practice quiz or mock examination        ✅ built
ANALYSE     per-answer marking against a topic        ✅ built
IDENTIFY    topic-level standing + trend              ✅ built
PRIORITISE  weakest-first, evidence-gated             ✅ built
RECOMMEND   "Learn this" → guide, "Practise it" → quiz ✅ built
TEACH       AI study guide on that topic              ✅ built
PRACTICE    prefilled quiz on that topic              ✅ built
REASSESS    next answers re-enter the diagnosis       ✅ built
MEASURE     recency-weighted, with trend              ✅ built
UPDATE      recomputed from raw answers               ✅ built
LEARN       did the recommendation help?              ❌ NOT BUILT
```

The loop closes for the *student*. It does not close for the *system*: nothing
records what was recommended or what followed, so the engine cannot tell a good
recommendation from a useless one.

---

## Evidence

Two sources, both per question, both carrying a topic:

| Source | Table | Topic via |
|---|---|---|
| AI practice quizzes | `QuizAnswer` | `PracticeQuestion.topicId` |
| Teacher mock examinations | `ExamAnswer` | `MockExamQuestion.topicId` |

Excluded on purpose:

- **Unmarked short answers** (`isCorrect IS NULL`) — an answer awaiting a human
  marker is not evidence.
- **Untagged questions** — a question the generator left unattributed is absent
  from the diagnosis rather than attached to the wrong topic. Unattributed is the
  safe failure: absent evidence weakens a diagnosis, wrong evidence corrupts it.

Bounded to 500 answers per source per read. The trend window is 4, so this is far
more evidence than the rules consume, while keeping a hot path cheap on the
low-spec devices this product targets.

---

## How a topic is judged

`lib/learning/diagnosis.ts` — pure and synchronous, so the rules are directly
testable without a database. 20 unit tests.

```ts
WEAK_ACCURACY     60   // below this: needs work
STRONG_ACCURACY   80   // at or above: secure
MIN_EVIDENCE       4   // answers before any judgement at all
TREND_WINDOW       4   // answers per half of the comparison
TREND_SENSITIVITY 10   // points that count as a real move
HALF_LIFE_DAYS    45   // an answer this old counts half
STALE_AFTER_DAYS  90   // beyond this, say so rather than assert
```

### Four rules, and why each exists

**1. Evidence before judgement.** Below `MIN_EVIDENCE` a topic is
`NOT_ENOUGH_EVIDENCE` and appears to nobody. Two wrong answers is not a weakness;
telling a student to revise something they have barely touched wastes the one
resource they cannot get back.

**2. Accumulate, do not overwrite.** Every marked answer counts. One bad quiz does
not erase a good record, and one good quiz does not clear a real gap.

**3. Weight by recency.** A 45-day half-life. A student who struggled with
fractions in March and has answered well since should stop being told to revise
fractions — but their history should not be *deleted* to achieve that. Exponential
decay expresses "counts less" without a cutoff that makes evidence vanish on an
arbitrary day.

> The student sees raw `accuracy` — a fact about what they did. `standing` is
> judged on `weightedAccuracy`. Showing a weighted number would mean showing a
> percentage that does not match their answers.

**4. Report direction separately from level.** A student on 38% who was on 0% is
improving. Telling them only "needs work" is discouraging and, in the way that
matters, wrong. Both halves of the trend comparison need a full window, so a
trend is never drawn from two answers against four.

### Staleness

Past `STALE_AFTER_DAYS` a topic is flagged `stale`. **This is not the same as
weak.** It means the evidence describes who the student was, not who they are, and
the honest response is to reassess rather than restate a months-old verdict as
current fact.

### Standings

`NEEDS_WORK` · `MIXED` · `SECURE` · `NOT_ENOUGH_EVIDENCE`

Four states, not the seven in the brief. Each of these four changes what the
student is shown. Adding *Introduced*, *Developing* and *Mastered* would add
vocabulary without changing behaviour, and a label that changes nothing is
decoration. Revisit when lessons exist and "Introduced" can mean something
concrete.

---

## What the student sees

**Dashboard — "What to study next"**: up to three weakest topics, each with the
raw evidence ("You have answered 1 of 6 correctly"), the trend when known, and two
actions:

```
Learn this   → /guides?subject=…&topic=…     (prefilled study guide)
Practise it  → /practice?subject=…&topic=…   (prefilled quiz)
```

Learn is offered before practise deliberately: a student weak on a topic needs the
explanation before another set of questions.

**My Learning** shows the full per-topic breakdown, weakest first, with trend
arrows in text (`↑ up 75`) rather than colour alone.

Every surface states the basis: *"Chosen from the questions you have actually
answered, not a prediction."*

---

## What this engine will not do

**It will not predict an examination outcome.** The AI system prompts forbid
readiness claims, and the dashboard says plainly that the numbers are not a
prediction of a result. A confident readiness score built on AI-generated practice
of unmeasured quality would be a fabrication dressed as guidance — and the students
are children.

> This conflicts with the brief, which asks for a readiness indicator. Both
> positions are defensible; the project currently holds the cautious one. **This
> needs an explicit decision, not a silent default.** A defensible middle exists:
> a *preparation coverage* figure — how much of the syllabus has been practised
> and at what standing — which describes what has happened rather than predicting
> what will.

---

## Not built

| Capability | Why it is not there |
|---|---|
| Recommendation history | The single biggest gap. Without it there is no feedback signal and no way to evaluate the engine |
| Difficulty adaptation | Difficulty is chosen by the student; class level sets the default only |
| Common-mistake detection | No distractor-level analysis. Requires storing which wrong option was chosen and clustering it |
| Time-pressure analysis | No per-question timing, so timed and untimed accuracy cannot be compared |
| Diagnostic assessment | The profile is built from whatever the student happens to practise, not from a designed instrument |
| Prerequisites | No topic graph, so the engine cannot recommend the thing *underneath* a weakness |
| Per-examination experience | NPSE, BECE and WASSCE differ in content filtering only — no age-appropriate variation, progressive hints, or gamification |

**Honest caveat:** no question has ever been tagged with a topic by a real model
(`AI_PROVIDER=disabled`). The plumbing is proven against seeded data. Until it runs
against a live provider, the evidence floor is doing more work than the tagger.
