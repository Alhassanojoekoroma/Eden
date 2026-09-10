# Adaptive learning — decision record

Choices where a reasonable engineer would have gone the other way, and the reason
this one did not. Written so a later maintainer can overturn a decision knowingly
rather than by accident.

---

## D-01 · Topic lives on the question, not the set

**Decision.** `PracticeQuestion.topicId` and `MockExamQuestion.topicId`, both
nullable.

**Alternative.** Keep topic on the parent set, which already had one.

**Why not.** A set holds at most one topic, and a subject-wide set is explicitly
told to "cover a spread of core topics". Those questions span several topics and
the parent records none of them, so a wrong answer becomes evidence about nothing
in particular. Every downstream capability — weak-topic detection, targeted
recommendation, mastery, improvement tracking — is blocked on this one column.

**Cost.** Every question now needs a topic from somewhere, which created D-02.

---

## D-02 · A model's topic tag is a hint, never a key

**Decision.** The generator is given the closed list of that subject's real topic
names and asked to copy one exactly. On persist, the label is normalised
(lowercased, punctuation stripped) and matched against real `Topic` rows for that
subject. **No match resolves to `null`.**

**Alternative.** Create topics from model output, or store the label as free text.

**Why not.** Either makes a hallucinated name into taxonomy. A model that invents
"Quadratics & Factorising" would fragment a real topic into near-duplicates and
quietly corrupt every affected student's diagnosis.

**The principle.** Absent evidence weakens a diagnosis; wrong evidence corrupts
it. Unattributed is therefore the safe failure.

The same rule applies to the teacher path: `resolveExamTopic` checks the chosen
topic belongs to that paper's *own subject*, so a form post cannot attach a
Mathematics topic to a Biology paper.

---

## D-03 · An evidence floor before any judgement

**Decision.** Below four answered questions a topic is `NOT_ENOUGH_EVIDENCE` and
is shown to nobody.

**Alternative.** Report accuracy from the first answer.

**Why not.** One wrong answer is 0%. A system that says "you are weak at
Probability" because a student misread a single question is not diagnosing, it is
reacting to noise — and it spends the student's scarcest resource, study time, on
a phantom.

**Trade-off.** A student with genuinely little practice sees an empty
recommendation panel. That is the honest state, and the empty state says so.

---

## D-04 · Recency weighting instead of a cutoff

**Decision.** Exponential decay, 45-day half-life. Judgement uses the weighted
figure; the student is shown raw accuracy.

**Alternatives considered.**

| Option | Rejected because |
|---|---|
| Lifetime average | A student who fixed fractions in March is still told to revise fractions in September |
| Last-N answers only | A single bad session erases a long good record |
| Hard cutoff at N days | Evidence vanishes on an arbitrary day; a student's standing changes because a date passed, not because they did anything |

**Why the split display.** `accuracy` is a fact about what the student did and must
match their answers. `weightedAccuracy` is a model, and showing it as their score
would mean showing a percentage they cannot reconcile with their own history.

---

## D-05 · Stale is not weak

**Decision.** Past 90 days without an answer a topic is flagged `stale`.

**Why.** The alternative is asserting a months-old verdict as current fact. Stale
means "this describes who you were" and invites reassessment. It is the honest
handling of the NPSE → BECE → WASSCE journey: history is context, current
performance is evidence.

---

## D-06 · Four standings, not seven

**Decision.** `NEEDS_WORK` · `MIXED` · `SECURE` · `NOT_ENOUGH_EVIDENCE`.

**Alternative.** The brief's seven-state model (Not Started, Introduced, Learning,
Developing, Proficient, Mastered, Needs Review).

**Why not.** Each of the four changes what the student is shown. *Introduced* and
*Developing* would not — there are no lessons yet for "Introduced" to mean
anything. A label that changes no behaviour is decoration, and seven grades of
weakness invite false precision from an evidence base of a few dozen answers.

**Revisit when** lessons exist as entities.

---

## D-07 · Both assessment sources count, unmarked answers do not

**Decision.** `QuizAnswer` and `ExamAnswer` both feed the diagnosis. Short answers
with `isCorrect IS NULL` are excluded.

**Why it mattered.** Mock examinations were originally invisible to the loop. A
student could sit a full timed, invigilated, teacher-authored paper and none of it
influenced what they were told to study — while AI-generated practice of unmeasured
quality drove every recommendation. The most trustworthy evidence was discarded
and the least verified was authoritative.

**On exclusions.** An answer awaiting a human marker is not evidence of anything
yet. Counting it as wrong would punish a student for their teacher's backlog.

---

## D-08 · Bounded reads on a hot path

**Decision.** 500 answers per source per read.

**Why.** The diagnosis renders on `/dashboard` and `/me`. An unbounded read grows
with a student's entire history, on the low-end Android phones and metered data
this product targets. The trend window is 4, so 500 is far more than the rules
consume.

**Trade-off.** A student with more than 500 answers on one source loses the oldest
from consideration. With recency weighting already in place, those answers were
contributing very little.

---

## D-09 · No readiness prediction — **OPEN**

**Current position.** The engine refuses to predict outcomes. The AI system
prompts forbid readiness claims; the dashboard states the numbers are not a
prediction of an examination result.

**Reasoning.** A readiness percentage built on AI-generated practice whose quality
has never been measured would be a fabrication dressed as guidance. The users
include children, and a confident wrong number could change how hard someone
studies.

**But the brief asks for a readiness indicator, and this conflict is unresolved.**

**A defensible middle** exists and is recommended: report **preparation coverage**
— how much of a syllabus has been practised and at what standing — which describes
what has happened rather than predicting what will. It answers the student's real
question ("am I ready?") without asserting an outcome.

**This needs an owner's decision.** It is recorded here rather than settled
silently.

---

## D-10 · Recommendations are computed, not recorded — **KNOWN GAP**

**Current state.** Weak topics are derived per render. Nothing persists what was
recommended, whether the student acted on it, or what their performance did
afterwards.

**Consequence.** The loop closes for the student and not for the system. There is
no way to answer "do these recommendations help?", which is the question that
decides whether any of this is worth keeping.

**Intended fix.** A `Recommendation` record — topic, reason, standing at the time,
timestamp, action taken, and the standing some interval later. Cheap now, and the
only route to an evidence-based engine. It is also the data any future ML would
need, so recording it early costs little and buys the option.
