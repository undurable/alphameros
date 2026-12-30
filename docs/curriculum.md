# Curriculum and editorial plan

The editorial plan for Alphameros: what the course teaches, in what order, how
each lesson is built, and how content is produced. It answers SPEC §9.3
(textbook basis). Course content itself stays in `/content` as data; this
document is the brief that new lesson files are written against.

## 1. Goal and audience

**Goal:** a learner who finishes the course can **read Attic prose
(Xenophon, Lysias, Plato) with a dictionary**, and has short bridges into
Homer and the Koine.

**Audience:** adults, self-taught, studying about **10 minutes a day**, with
no prior Greek. They study in English or Italian. Some come with a school
background (Italian _liceo classico_); for them the course is a structured
way to review.

**Scope:** Attic Greek of the 5th–4th century BC as the base. Erasmian
pronunciation (see `pronunciation.md`). Polytonic script throughout.

**The sequence is our own.** It follows the order of topics common to
inductive textbooks (_Athenaze_, JACT _Reading Greek_, Ørberg-style readers),
but every sentence, story and explanation is written for Alphameros
(CC BY-SA 4.0). Nothing is copied from those books.

## 2. Learning principles

Each principle below is tied to a mechanic the course already has or plans
to build.

| Principle                         | Source                               | How Alphameros applies it                                                                                                                                          |
| --------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Spaced repetition**             | spacing effect                       | The decay model (`src/lib/decay`) _is_ the scheduler. Review sessions (Phase 2) put low-vitality items first. Nothing is reviewed on a fixed calendar.             |
| **Retrieval practice**            | testing effect                       | Lessons are mostly questions. Explanations are short and come right before practice.                                                                               |
| **Difficulty ladder**             | desirable difficulties               | Each new item climbs from recognition to recall to production: `match` → `read-greek` → `type-translit` → `translate` grc-en → `order-words` → `translate` en-grc. |
| **Interleaving**                  | interleaved practice                 | 20–30% of each lesson's exercises reuse items from earlier lessons, mixed in rather than grouped at the end.                                                       |
| **Comprehensible input**          | Krashen; Ørberg, _Athenaze_, _Polis_ | Each lesson opens with a short graded text where ≥ 90% of the words are already known. One continuous story runs through the whole course (§5).                    |
| **Frequency first**               | corpus coverage                      | Lemmas come in order of frequency in Attic prose. About 500 lemmas cover roughly 80% of the words in a typical page.                                               |
| **Noticing, then a short rule**   | focus on form                        | One grammar pattern per lesson. The learner meets it in the text first, then sees a pattern card of 3–5 lines and one table.                                       |
| **Generation**                    | generation effect                    | Learners produce: inflect a form, rebuild a sentence, translate into Greek.                                                                                        |
| **Elaboration through etymology** | elaborative encoding                 | Every lemma has 1–2 English and Italian derivatives (ψυχή → psychology / psiche).                                                                                  |
| **Fading scaffolding**            | fading (SPEC §1)                     | Transliteration fades as letters are mastered. Glosses in readings fade as lemmas grow strong. Both come back when vitality drops.                                 |
| **Short sessions**                | distributed practice                 | Lessons take 8–12 minutes. There is no streak and no punishment for gaps (SPEC §2). Fading is information.                                                         |
| **Mastery before moving on**      | mastery learning                     | Lessons stay unlocked. Each reading/check lesson shows which patterns are weak and offers a review of them.                                                        |

## 3. Lesson anatomy

**Size of a standard lesson:** 8–12 new lemmas, 1 pattern, 12–18 exercises,
8–12 minutes.

1. **Reading (input).** 4–8 sentences from the story. New words appear in
   context, with gloss popups.
2. **Pattern card (noticing).** The minimal rule and one table. A pattern
   that builds on an earlier one links to it, which doubles as review.
3. **Recognition.** `match` and `read-greek` on the new lemmas.
4. **Recall.** `type-translit`, then `parse`\* and `fill-ending`\* on the
   pattern.
5. **Production.** `order-words`, `translate` en-grc, `inflect`\*.
6. **Interleaving.** 3–5 exercises on older material, chosen to reuse the
   new pattern where possible.
7. **Closing line.** One authentic motto (a γνώμη, a proverb, a line of
   verse). Where it fits, the motto picks up the course's theme: memory,
   time, mortality.

\* New exercise type, see §7. Until it exists, the step uses `read-greek`
(recognising a form among distractors) and `translate`.

### Lesson types and cadence

| Type                | When                      | Contents                                                                                                                    |
| ------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Standard**        | 4 out of every 5 lessons  | As above.                                                                                                                   |
| **Reading / check** | every 5th lesson          | No new grammar, ≤ 5 new lemmas. A longer story chapter (150–300 words) and cumulative exercises over the last four lessons. |
| **Stage final**     | last lesson of each stage | An authentic fragment with lacunae (`fill-lacuna`, Phase 3), plus a cumulative review.                                      |

### Writing rules for lesson files

- Every exercise has `itemRefs` for every lemma it really practises: results
  are recorded against them and drive decay.
- Distractors are plausible: same part of speech, similar form, or a common
  learner error (wrong case, wrong person), never filler.
- A sentence uses only lemmas already introduced or introduced in the same
  lesson. The single exception is a glossed word in a reading.
- English and Italian answers are meanings. Readings and letter answers are
  never translated (see `content-guide.md`).
- Written Greek is plain, idiomatic Attic prose. Avoid sentences that are
  correct but no Athenian would have said.

## 4. Stage map

Eight stages, about **170 lessons** and **1,500 lemmas**. Lesson numbers and
lemma counts are cumulative and are targets, not limits.

| Stage                    | Lessons | Lemmas | Final reading                                        |
| ------------------------ | ------- | ------ | ---------------------------------------------------- |
| **0. Script and sound**  | 1–8     | 60     | Short inscriptions; names of gods and places         |
| **1. First steps**       | 9–30    | 250    | An Aesop fable, adapted                              |
| **2. The world around**  | 31–52   | 450    | An Aesop fable in the original (short)               |
| **3. People and things** | 53–76   | 700    | Xenophon, _Anabasis_ 1.1, adapted                    |
| **4. Time passing**      | 77–100  | 950    | Heraclitus (selected fragments); Lysias, adapted     |
| **5. Moods and will**    | 101–126 | 1,200  | Xenophon, _Anabasis_, original with glosses          |
| **6. The Attic period**  | 127–150 | 1,400  | Lysias 1, _On the Murder of Eratosthenes_ (excerpts) |
| **7. Authentic reading** | 151–170 | 1,500+ | Plato, _Apology_ and _Crito_ (excerpts); bridges     |

Every 5th lesson inside a stage is a reading/check lesson, so each stage has
4–5 story chapters.

### Stage 0: Script and sound (lessons 1–8)

The existing lessons 001–006 belong here: the alphabet, then five themed
lessons that train reading through high-value words. Two lessons are added.

- **Patterns:** letters and sounds · diphthongs · breathings (rough, smooth;
  initial ρ) · iota subscript and adscript · the three accent marks
  (recognition only: they mark pitch, they are not read as stress in our
  convention) · punctuation (`;` = question mark, `·` = colon/semicolon) ·
  final sigma.
- **New lessons:** 007 _Breathings and diphthongs_, 008 _Accents and
  punctuation_.
- **Lexicon:** the 51 existing lemmas plus about 10 frequent ones that are
  missing: the plural of the article, γάρ, εἰς, ἐκ/ἐξ, τίς, ναί, ἀλλά.
- **Scaffolding:** full transliteration; it starts fading as letter vitality
  grows (Phase 2).

### Stage 1: First steps (lessons 9–30)

- **Patterns, in order:**
  1. Nominative and accusative: subject and object; ὁ, ἡ, τό in the singular.
  2. Second declension, masculine in -ος (λόγος): nominative, accusative.
  3. Present active, 3rd person singular and plural (λύει, λύουσι).
  4. First declension in -η and -α (τιμή, χώρα): nominative, accusative.
  5. Present active, full paradigm (model verb λύω).
  6. εἰμί, present, full paradigm; predicate nominative.
  7. Genitive (possession, separation) and dative (indirect object, means).
  8. Second declension neuter in -ον (δῶρον); neuter plural with a singular
     verb.
  9. The full article, all cases and numbers.
  10. First declension masculine in -ης / -ας (πολίτης, νεανίας).
  11. Negation: οὐ, οὐκ, οὐχ.
  12. Postpositive particles: δέ, γάρ, μὲν… δέ.
  13. Present imperative (2sg, 2pl) and vocative.
  14. Present infinitive as a set phrase with ἐθέλω, δεῖ, ἔξεστι (full
      treatment in stage 3).
- **Lexicon domains:** family and household, the farm and the city, the
  body, common action verbs, the gods, time of day.
- **Reading/check lessons:** 13, 18, 23, 28. **Stage final:** 30.

### Stage 2: The world around (lessons 31–52)

- **Patterns:**
  1. Adjectives in -ος, -η, -ον and -ος, -α, -ον; agreement.
  2. Attributive and predicate position (ὁ ἀγαθὸς ἀνήρ / ὁ ἀνὴρ ἀγαθός).
  3. Two-ending adjectives (ἀθάνατος, -ον).
  4. Prepositions with one case: ἐν, εἰς, ἐκ, ἀπό, σύν, πρό.
  5. Prepositions with two and three cases: διά, κατά, μετά, ὑπέρ; παρά,
     πρός, ἐπί, ὑπό, περί.
  6. Personal pronouns ἐγώ, σύ, ἡμεῖς, ὑμεῖς; possessive adjectives.
  7. αὐτός: "self", "same", and "him/her/it".
  8. Present middle-passive; deponent verbs (βούλομαι, γίγνομαι, ἔρχομαι,
     δέχομαι).
  9. Passive agent with ὑπό + genitive; dative of means.
  10. Imperfect active and middle-passive; syllabic and temporal augment.
  11. Augment in compound verbs; imperfect of εἰμί.
  12. Aspect: imperfect (process) as opposed to the coming aorist (event).
- **Lexicon domains:** places and movement, the agora, trades and goods,
  qualities, sea and travel.
- **Final reading:** a short Aesop fable in the original (19th-century
  edition, e.g. Halm).

### Stage 3: People and things (lessons 53–76)

- **Patterns:**
  1. Third declension, consonant stems: guttural, labial, dental (φύλαξ,
     ἐλπίς), nasal and liquid (δαίμων, ῥήτωρ).
  2. Third declension neuters in -μα (σῶμα, γράμμα, which is already in
     stage 0).
  3. Sigma stems (γένος, Σωκράτης) and vowel stems (πόλις, βασιλεύς, ἄστυ).
  4. Irregular nouns: ἀνήρ, γυνή, πατήρ, μήτηρ, ναῦς, Ζεύς.
  5. Third-declension adjectives: ἀληθής; πᾶς; μέγας and πολύς in full.
  6. Contract verbs in -έω (ποιέω), -άω (τιμάω), -όω (δηλόω).
  7. Future active and middle: sigmatic, liquid, contract; ἔσομαι.
  8. Weak (first) aorist, active and middle.
  9. Aspect in practice: imperfect against aorist in narrative.
  10. Present participle, active and middle: attributive and circumstantial.
  11. Infinitive, present and aorist; the articular infinitive.
- **Lexicon domains:** war and the army, the assembly, justice, emotions,
  travel by land.
- **Final reading:** Xenophon, _Anabasis_ 1.1, adapted (shortened sentences,
  glosses for words beyond the list).

### Stage 4: Time passing (lessons 77–100)

- **Patterns:**
  1. Strong (second) aorist: ἔλαβον, ἦλθον, εἶπον, εἶδον, ἔσχον.
  2. Root aorists: ἔγνων, ἔβην, ἔστην.
  3. Aorist participle; tense in participles is aspect, not time.
  4. The middle voice: what it means beyond "deponent".
  5. Perfect active: κ-perfect, aspirated, strong; reduplication.
  6. Perfect middle-passive; the pluperfect (recognition).
  7. Comparison: -τερος / -τατος; -ίων / -ιστος; irregular comparatives.
  8. Numerals: cardinals 1–1,000, ordinals, the declension of εἷς, δύο,
     τρεῖς, τέτταρες.
  9. Demonstratives: οὗτος, ὅδε, ἐκεῖνος.
  10. Interrogative and indefinite τίς / τις; accent as the signal.
  11. Relative pronoun ὅς, ἥ, ὅ; relative clauses; attraction (recognition).
  12. Reflexive and reciprocal pronouns.
- **Lexicon domains:** time and age, memory and forgetting, nature and
  change (ties to the course theme), numbers and money.
- **Final reading:** Heraclitus, a selection on change and the logos (e.g.
  DK B 12, 30, 49a, 53, 91; Diels' edition), and an adapted passage of Lysias.

### Stage 5: Moods and will (lessons 101–126)

- **Patterns:**
  1. Subjunctive, forms; hortatory and deliberative uses; prohibition with
     μή + aorist subjunctive.
  2. Optative, forms; wishes; the potential optative with ἄν.
  3. Imperative, full system (present and aorist, 3rd person).
  4. Purpose clauses (ἵνα, ὅπως, ὡς); fear clauses (μή).
  5. Conditionals: simple, future more vivid, future less vivid, contrary to
     fact, general.
  6. Temporal clauses: ἐπεί, ὅτε, ἕως, πρίν.
  7. Aorist passive (-θη-, -η-) and future passive.
  8. Genitive absolute.
  9. -μι verbs: δίδωμι, τίθημι, ἵημι, ἵστημι, δείκνυμι.
  10. Irregular verbs: εἶμι, οἶδα, φημί.
- **Lexicon domains:** law courts, oaths and gods, speech and persuasion,
  household economy.
- **Final reading:** Xenophon, _Anabasis_, an episode in the original with
  glosses.

### Stage 6: The Attic period (lessons 127–150)

- **Patterns:**
  1. Indirect statement with ὅτι / ὡς.
  2. Indirect statement with accusative and infinitive.
  3. Indirect statement with a participle (verbs of knowing and perceiving).
  4. Indirect questions; the optative in secondary sequence.
  5. Supplementary participle: τυγχάνω, λανθάνω, φθάνω, φαίνομαι.
  6. Result clauses with ὥστε.
  7. Verbal adjectives in -τέος and -τός.
  8. Principal parts of the 60 most frequent irregular verbs.
  9. Particles: γάρ, οὖν, δή, ἄρα, γε, καίτοι, μέντοι, τοίνυν.
  10. Crasis, elision, movable ν.
  11. Accent rules for production: recessive and persistent accent.
- **Lexicon domains:** politics, ethics, rhetoric, abstract nouns.
- **Final reading:** Lysias 1, _On the Murder of Eratosthenes_, excerpts.

### Stage 7: Authentic reading (lessons 151–170)

No new morphology. Readings get longer and glosses get fewer.

- **Skills:** using a dictionary (LSJ and the Middle Liddell, through
  Logeion), reading a sentence in Greek word order, parsing aloud, case
  syntax in depth (genitive and dative uses), style.
- **Texts:** Plato, _Apology_ (the opening 17a–18a, the oracle 21a–d,
  29d–30b, the closing 40c–42a) and _Crito_ (the speech of the Laws, 50a–54d,
  excerpts); Xenophon, _Memorabilia_ (short passages).
- **Bridges:** Homer (_Iliad_ 1.1–7 with a pattern card on Homeric forms)
  and the Koine (John 1.1–5, with a card on what changed after Attic). They
  open the way to possible later courses; they are not full courses.

## 5. Story and texts

### The continuous story

About **35 chapters** of graded text, one per reading/check lesson, plus the
short opening readings of the standard lessons. Everything is written for
Alphameros (CC BY-SA 4.0).

**Premise (confirmed by the owner, 2026-12-08).** Athens, 4th century BC. A
young copyist (γραμματεύς) copies speeches and books for a living, while the
texts around him are being lost. This mirrors the course's mechanics: the
fading lexicon and the lacunae.

| Character                           | Name      | Reading    | Why this name                                                  |
| ----------------------------------- | --------- | ---------- | -------------------------------------------------------------- |
| The copyist                         | Μνησίθεος | Mnēsitheos | "Mindful of the god": μνήμη and θεός, both known from stage 0. |
| His old teacher, whose memory fails | Θεόδωρος  | Theodōros  | "Gift of the god": θεός and δῶρον (stage 1).                   |
| A merchant from the Piraeus         | Καλλίας   | Kallias    | From καλός; a masculine in -ας, a pattern of stage 1.          |
| A priestess of Mnemosyne            | Μυρρίνη   | Myrrhinē   | Feminine in -η, the simplest pattern; practises ρρ → rrh.      |

The names follow the declensions of stage 1 (two in -ος, one in -ας, one in
-η), so the characters can appear in every case from the start. To check in
the philological review: that each name is attested at Athens, and whether a
priestess of Mnemosyne is plausible there (if not, she serves another god;
the story does not change).

| Stage | Story arc                                                                                   |
| ----- | ------------------------------------------------------------------------------------------- |
| 0–1   | Home and city: the copyist, his family, his first job.                                      |
| 2     | The workshop and the agora: buying papyrus, meeting the merchant.                           |
| 3     | A journey by ship from the Piraeus; soldiers' stories (sets up Xenophon).                   |
| 4     | The teacher begins to forget; the copyist writes down what he still remembers (Heraclitus). |
| 5     | A trial in the law courts; the copyist is hired to copy a speech (sets up Lysias).          |
| 6     | Copying and editing the speech; what a copyist may change.                                  |
| 7     | The teacher's last memory: he was in the court when Socrates spoke (hands over to Plato).   |

### Authentic texts

About **60 fragments**: one per stage final, plus the closing mottos of the
lessons. Sources: maxims (Menander's _Monostichoi_, the Seven Sages),
Aesop, Heraclitus, Xenophon, Lysias, Plato.

- All ancient texts are in the public domain, but **editions** may not be.
  Prefer editions whose editors died more than 70 years ago (e.g. Burnet's
  Oxford Plato, 1900–07; Diels' Heraclitus; Halm's Aesop). Some EU countries
  protect critical editions for 20–30 years, so recent editions need checking.
- Openly licensed digital texts (Perseus, First1KGreek) can be used where the
  license is compatible with CC BY-SA 4.0. **Verify the license of each
  repository before use.**
- Every fragment records author, work, locus, edition, license and a source
  URL (`content-guide.md`). If a license cannot be verified, the text is not
  added.

## 6. Vocabulary policy

- **Frequency source:** the Dickinson College Commentaries _Greek Core
  Vocabulary_ (about 520 lemmas) for stages 1–4, then frequency lists from
  Xenophon, Lysias and Plato to reach 1,500. **Check its license before
  use.** If it is compatible, credit it; otherwise use it only to choose
  lemmas and write every gloss ourselves.
- **Order:** by frequency, adjusted so that each lesson has a coherent theme
  and the story can be told. A frequent lemma may come a little earlier or
  later; a rare one is not introduced just because a story needs it (gloss it
  instead).
- **For each lemma:** gloss (EN, IT); genitive and gender for nouns;
  principal parts for verbs, added over time as the tenses are taught; 1–2
  English and Italian derivatives; frequency rank; stage.
- **Coverage targets:** about 80% of running words in Xenophon by the end of
  stage 4; about 90% by the end of stage 6.
- **Spelling:** our own sentences use the Attic forms of Plato and the
  orators: **ττ, not σσ** (θάλαττα, γλῶττα), and likewise ρρ for ρσ. The σσ
  spelling (Ionic, Thucydides, the Koine) is recorded on the lemma as a
  variant form, so learners recognise it in authentic texts. Lemma ids do not
  change with the spelling (`thalassa`, `glossa`): they key learner progress.

## 7. Proposed schema and exercise extensions

These are proposals; the lemma fields, the `pattern` item type and the
`parse`, `fill-ending` and `inflect` exercises are built (December 2026, see
`docs/content-guide.md`), the rest not yet. Each needs its own change to
`src/lib/content/schemas.ts`, the lesson player and tests, approved
separately.

| Proposal                                                                                                | Why                                                                               | Needed by |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------- |
| **`pattern` item type** and `content/patterns/*.yaml` (id, title, explanation, table, related patterns) | Grammar should decay and come back in review, not only vocabulary.                | Stage 1   |
| **Lemma fields**: `genitive`, `gender`, `principalParts`, `derivatives`, `freqRank`, `stage`            | Full dictionary entries and the etymology hooks.                                  | Stage 1   |
| **`parse` exercise**: choose case, number, tense, mood… with chips                                      | Parsing is the central skill for reading Attic.                                   | Stage 1   |
| **`fill-ending` exercise**: morphological cloze (λόγ[[ου]])                                             | Reuses the lacuna markup of `Fragment.text`.                                      | Stage 1   |
| **`reading` content**: a graded passage with gloss popups and comprehension questions                   | Comprehensible input; reuses the fragment viewer of Phase 3.                      | Stage 1   |
| **`inflect` exercise**: given a lemma and a parse, type the form                                        | Generating forms, not only recognising them.                                      | Stage 2   |
| **`principal-parts` exercise**                                                                          | The irregular verbs.                                                              | Stage 4   |
| **Audio and dictation**                                                                                 | Out of scope for v1 (SPEC §3); depends on the pronunciation decision (SPEC §9.4). | Later     |

Sketch of a pattern file (field names are a proposal):

```yaml
# License: CC BY-SA 4.0 (written for Alphameros).
id: second-declension-masculine
stage: 1
title: Second declension, masculine
explanation: >-
  Nouns like λόγος change their ending to show their role in the sentence.
table:
  columns: [singular, plural]
  rows:
    - [nom., λόγος, λόγοι]
    - [acc., λόγον, λόγους]
related: [nominative-and-accusative]
```

**Stages 0 and 1 can be written now** with the existing exercise types.
`read-greek` (pick the right form among distractors) and `translate` cover
form recognition, less well than `parse` will. Lessons written that way are
upgraded when the new types arrive.

## 8. Volume and timeline

| Content             | Total  |
| ------------------- | ------ |
| Lessons             | ~170   |
| Lemmas              | ~1,500 |
| Pattern cards       | ~60    |
| Exercises           | ~2,500 |
| Story chapters      | ~35    |
| Authentic fragments | ~60    |

All in English and Italian (`content/i18n/it`).

**For the learner**, at 10 minutes a day: Xenophon with glosses (end of stage 5) in about 12 months; Plato with a dictionary (end of stage 7) in 18–20
months.

**For production**, at 2–3 lessons a week: about 2 months of editorial work
per stage. Releases ship a stage at a time, not a lesson at a time, so the
learner always gets a complete arc.

## 9. Production workflow and QA

For each lesson:

1. **Brief** (one paragraph): objectives, pattern, lemmas taken from the
   frequency list, the story beat.
2. **Draft** the lesson YAML following §3, with the license comment at the
   top. New lemmas go in `content/lemmas/`.
3. **Validate**: `npm run validate:content` (normalization,
   transliteration, references, translations).
4. **Translate** into Italian in `content/i18n/it/`.
5. **Philological review** by a Greek scholar before merge: accents,
   grammar, Attic idiom, glosses.
6. **Play** the lesson locally (`npm run dev`) from start to finish.
7. **Merge** as part of the stage branch; release the stage when it is
   complete.

**Definition of done for a lesson:** validation passes; Italian is complete;
the review is signed off; every sentence uses only known or newly introduced
lemmas; the difficulty ladder and interleaving share (§3) are respected.

**After release**, an aggregate look at `review_events` per exercise (no
individual data):

- error rate above 40%: the exercise is too hard or ambiguous; rewrite it;
- error rate below 5%: too easy; harder distractors or move it up the ladder;
- lemmas whose vitality falls much faster than average: add context, a
  derivative, or more reuse in later lessons.

**Pilot first.** Before producing all of stage 1, write lessons 7–10 with
the current exercise types and check that the size and pace of §3 hold.

## 10. Open questions for the owner

1. ~~The story premise and the characters' names~~ Settled, see §5.
2. ~~θάλασσα or θάλαττα~~ Settled: ττ, see §6.
3. The license of the DCC Core Vocabulary and of the digital text
   repositories (§5, §6).
4. Who does the philological review, and how it is credited.
5. The order of the schema extensions (§7). Suggested: lemma fields and
   `pattern` first, then `parse` and `fill-ending`, then `reading`.
