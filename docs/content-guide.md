# Content guide

Course content is data in `/content`, validated by `npm run validate:content`
(also run in CI and in the test suite). Schemas: `src/lib/content/schemas.ts`.

## Rules

- **Greek is normalized**: NFC, polytonic (accents, breathings, iota subscript),
  final sigma ς at word end. Validation rejects anything else; use
  `normalizeGreek()` from `src/lib/greek/normalize.ts` if in doubt.
- **Transliterations must follow the scheme** in `docs/transliteration.md`;
  validation computes the expected value and reports mismatches.
- **Ids** are kebab-case and unique within their kind (letters, lemmas,
  lessons, exercises, fragments).
- **References** (`letterIds`, `lemmaIds`, exercise `itemRefs`/`pairs`) must
  point to existing items.
- **Licensing**: only public-domain texts and sentences written for
  Alphameros. Every fragment records author, work, locus, edition, license and
  a source URL. If a license cannot be verified, do not add the text; open an
  issue instead.

## Layout

```
content/alphabet/letters.yaml   the 24 letters
content/lemmas/*.yaml           { lemmas: [...] }, one file per group
content/lessons/NNN-slug.yaml   one lesson per file
content/practice/NNN-slug.yaml  an optional practice: like a lesson, with `after`
                                (a lesson id) and no order, letters or lemmas;
                                NNN is that lesson's number, and two for the
                                same lesson (017a, 017b) are shown in file order
content/patterns/<id>.yaml      one grammar pattern per file
content/theory/<id>.yaml        the longer explanation of that pattern; optional
content/finds/<id>.yaml         one ancient find per file (see Finds)
content/fragments/*.yaml        one fragment per file (phase 3)
content/stages.yaml             the stage map (curriculum.md §4); the lesson
                                list shows the stages not written yet
```

## Lemma fields

```yaml
- id: logos # keys learner progress: never changes
  greek: λόγος
  translit: logos # checked against the scheme
  gloss: word, speech, reason
  pos: noun
  genitive: λόγου # nouns: required
  gender: m # nouns: required; m, f, n, or mf (ὁ/ἡ παῖς)
  derivatives: [logic, -logy] # English words from it; optional
  stage: 0 # the stage of the first lesson that lists it in lemmaIds
  freqRank: 12 # optional; rank in the frequency list (curriculum §6)
  principalParts: # verbs only, optional; add parts as the tenses are taught
    present: λέγω # if given, must be the lemma itself
    future: λέξω # also: aorist, perfect, perfectMiddle, aoristPassive
  forms: [] # notable forms and variant spellings
  tags: [lesson-2]
```

Validation rejects a noun without genitive or gender, those fields on other
parts of speech, principal parts on a non-verb, and a `stage` that differs
from the stage of the first lesson introducing the lemma. The lesson intro
shows nouns as a dictionary entry (λόγος, λόγου, ὁ) and the derivatives in
the learner's language. The word list does not, since the genitive would
give away the letters of a fading word.

## Patterns

A pattern is a piece of grammar that is reviewed and fades like a word: a
title, a short explanation and a table of forms.

```yaml
# License: CC BY-SA 4.0 (written for Alphameros).
id: second-declension-masculine # keys learner progress: never changes
stage: 1 # the stage of the first lesson that lists it in patternIds
title: Second declension, masculine
explanation: >-
  Nouns like λόγος. In the plural, -ος becomes -οι (with οἱ) and -ον becomes
  -ους (with τούς).
table:
  columns: [singular, plural]
  columnParse: [{ number: sg }, { number: pl }] # optional, see below
  rows: # one form per column
    - { label: nominative, parse: { case: nom }, forms: [ὁ λόγος, οἱ λόγοι] }
    - { label: accusative, parse: { case: acc }, forms: [τὸν λόγον, τοὺς λόγους] }
related: [nominative-and-accusative]
```

- A lesson introduces patterns with `patternIds`; its intro shows each table.
- Exercises that practise a pattern list it in `itemRefs`
  (`{ itemType: pattern, itemId: … }`), so the answer counts for the pattern
  too. A `match` cannot pair patterns.
- Review asks "which form is this?" about one cell. With **parse codes**
  (`parse` on every row, `columnParse` per column, using the codes of the
  `parse` exercise below) it is a `parse` exercise: it asks only the
  dimensions that vary in the table and offers only the values found there,
  so a stage 1 table of nominative and accusative never offers the dative.
  Without codes, or when two cells would get the same codes, the learner
  picks the cell's label among the others: the row label, plus the column
  heading when there is more than one column ("accusative plural"), so write
  labels that read well that way. Forms that appear in more than one cell are
  never asked.
- New cases or tenses get a pattern of their own (`genitive-and-dative`,
  lesson 015) rather than new rows in an older table: every learner who has
  met a pattern is asked about all its cells in review, so extending
  `second-declension-masculine` would quiz learners of lesson 010 on cases
  they have not been taught. Fix mistakes in a table in place; keep the id.

## Theory

The pattern's `explanation` is a reminder of a few lines. The theory explains
the same thing at length, for those who want it: the lesson intro keeps it
closed under the table, and the **Theory** button opens it over an exercise.

```yaml
# License: CC BY-SA 4.0 (written for Alphameros).
id: first-declension-feminine # the pattern's id
sections:
  - title: More than one
    text: >-
      In the plural the masculine and the feminine run side by side. ...
    examples: # at least one per section
      - greek: ἡ θεὰ βλέπει τὰς κόρας.
        mark: τὰς κόρας # optional: the part the example is about, highlighted
        translation: The goddess sees the girls.
        note: ... # optional: what to notice here
```

- One idea per section, three or four sections. Start from what the learner
  already knows, and compare with their own language.
- Use only words taught by the lesson that introduces the pattern.
- An example must not be the sentence of an exercise, since the theory can be
  open while the learner answers: validation rejects it.
- The translation may compare with other things than the English does, and
  have notes where the English has none: a note is never shown untranslated.
- The Theory button offers the patterns in the exercise's `itemRefs`, or else
  the lesson's `patternIds`; none for a `match` or "how do you read this?".
  A pattern without theory shows its table and short explanation.

## Finds

An ancient inscription that the words learned bring back, word by word, and
that crumbles as they fade (page `/finds/`, end of lessons and reviews). Schema:
`src/lib/finds/schemas.ts`; Italian in `content/i18n/it/finds.yaml`.

- **Only real texts**, never one written for the course. Record the edition,
  the license and a source; have a philologist check the text against a
  critical edition. The drawing is invented and says so.
- `lines` is the text as it is drawn: up to three lines, one entry per word.
  `lemma` is the course word that brings it back; a word without `lemma`
  appears when all the others have been found, so at least one must have it.
- The `id` seeds the order in which letters fade: it never changes.
- `shape` is the object drawn behind the letters; only `leaf` exists so far
  (`src/components/finds/phosphor.ts`).

## Grammar exercises

**`parse`**: the learner names a form, one row of choices per dimension
(case, number, gender, person, tense, mood, voice), then checks. Values are
codes (`nom gen dat acc voc`, `sg pl`, `m f n`, `1 2 3`,
`pres impf fut aor perf plpf`, `ind subj opt imp inf part`, `act mid pass`);
the UI names them in each language, so only the prompt is translated.

```yaml
- id: merchant-parse-1
  type: parse
  prompt: What form are the marked words?
  greek: ὁ ἔμπορος ἄγει τοὺς ἵππους.
  form: τοὺς ἵππους # optional: the part of `greek` to parse, highlighted
  answer: { case: acc, number: pl } # only the dimensions asked about
  choices: { case: [nom, acc] } # optional: offer only what has been taught
  itemRefs: [...]
```

**`fill-ending`**: one missing ending, chosen among a few. The gap is
`[[ending]]` at the end of a word, after its stem; the distractors are other
endings, written without the hyphen.

```yaml
- id: merchant-fill-1
  type: fill-ending
  prompt: 'Complete the word: more than one slave, and they act.'
  text: οἱ δοῦλ[[οι]] φέρουσι τὸν οἶνον.
  distractors: [ος, ον, ους]
  translation: The slaves carry the wine. # optional, shown once answered
  itemRefs: [...]
```

Validation checks the answer against the choices, that `form` is in the
Greek, that there is exactly one gap and it ends a word, that the filled text
is normalized Greek, and that the distractors differ from the answer and from
each other. List the pattern the exercise practises in `itemRefs`.

**`inflect`**: the learner types a form of a word, on the Greek keys shown on
the screen or on a Greek keyboard. The UI puts the parse codes in words
("accusative plural feminine"), so only the prompt is translated.

```yaml
- id: workshop-inflect-1
  type: inflect
  prompt: 'Write this form of the adjective.'
  greek: δίκαιος # the word, in its dictionary form
  parse: { case: acc, number: sg, gender: f } # the form asked for
  forms: [δικαίαν] # the form; then any other right one: [λύουσιν, λύουσι]
  itemRefs: [...]
```

Accents and breathings are not asked for: the feedback shows the form with
them. The iota subscript is, because it can be all that tells a dative from a
nominative. Ask only for forms the lessons so far have taught, and give enough
of the parse to allow one answer.

Validation checks that the parse is not empty, that each form is one Greek
word, and that the forms differ in more than their accents.

## Translations

The English files above are the source. Each other language has a folder
`content/i18n/<locale>/` with only the translatable text, keyed by id:

```
content/i18n/it/letters.yaml          <letter id>: { sound }
content/i18n/it/lemmas.yaml           <lemma id>: { gloss, derivatives? }
content/i18n/it/stages.yaml           <stage id>: { title, topics, reading }
content/i18n/it/patterns.yaml         <pattern id>: { title, explanation, columns, rows }
                                      (rows: the row labels, in order)
content/i18n/it/theory/<id>.yaml      id, sections: [{ title, text, examples: [{ translation, note? }] }]
                                      (in the order of the source)
content/i18n/it/lessons/NNN-slug.yaml id, title, objectives,
                                      exercises: { <exercise id>: { prompt, answers?, distractors?, translation? } }
content/i18n/it/practice/NNN-slug.yaml the same as a lesson
```

- Greek, transliterations and references are never translated.
- `derivatives` are not translated but written for each language: Italian
  words that come from the lemma. A lemma with none in a language shows none.
- Translate `answers` and `distractors` only when they are meanings (same
  number of distractors as the source). When an exercise asks how to read the
  Greek, or for a letter's sound, its answers are Latin letters: leave them
  out of the translation.
- Every new letter, lemma, lesson or exercise needs its translation, or
  `npm run validate:content` fails. Lemma `forms[].parse` is not shown in the
  UI yet and is not translated.
