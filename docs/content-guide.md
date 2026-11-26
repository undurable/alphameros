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
content/fragments/*.yaml        one fragment per file (phase 3)
```
