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
content/patterns/<id>.yaml      one grammar pattern per file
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
  rows: # one form per column
    - { label: nominative, forms: [ὁ λόγος, οἱ λόγοι] }
    - { label: accusative, forms: [τὸν λόγον, τοὺς λόγους] }
related: [nominative-and-accusative]
```

- A lesson introduces patterns with `patternIds`; its intro shows each table.
- Exercises that practise a pattern list it in `itemRefs`
  (`{ itemType: pattern, itemId: … }`), so the answer counts for the pattern
  too. A `match` cannot pair patterns.
- Review asks "which form is this?" about one cell, with the other cells as
  options. The answer is the row label, plus the column heading when there is
  more than one column ("accusative plural"), so write labels that read well
  that way. Forms that appear in more than one cell are never asked.
- Rows can be added when a later lesson extends the pattern (the genitive,
  the dative); keep the id.

## Translations

The English files above are the source. Each other language has a folder
`content/i18n/<locale>/` with only the translatable text, keyed by id:

```
content/i18n/it/letters.yaml          <letter id>: { sound }
content/i18n/it/lemmas.yaml           <lemma id>: { gloss, derivatives? }
content/i18n/it/stages.yaml           <stage id>: { title, topics, reading }
content/i18n/it/patterns.yaml         <pattern id>: { title, explanation, columns, rows }
                                      (rows: the row labels, in order)
content/i18n/it/lessons/NNN-slug.yaml id, title, objectives,
                                      exercises: { <exercise id>: { prompt, answers?, distractors? } }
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
