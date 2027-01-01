/**
 * Course content in other languages. The English YAML in /content is the
 * source; /content/i18n/<locale>/ holds only the translatable text, keyed by id:
 *
 *   letters.yaml          { <letter id>: { sound } }
 *   lemmas.yaml           { <lemma id>: { gloss, derivatives? } }
 *   stages.yaml           { <stage id>: { title, topics, reading } }
 *   patterns.yaml         { <pattern id>: { title, explanation, columns, rows } }
 *                           (rows: the row labels, in order)
 *   theory/<pattern id>.yaml { id, sections: [{ title, text, examples: [{
 *                             translation, note? }] }] } (in the source's order)
 *   lessons/NNN-slug.yaml { id, title, objectives, exercises: { <exercise id>: {
 *                             prompt, answers?, distractors? } } }
 *   practice/NNN-slug.yaml the same as a lesson
 *
 * Greek, transliterations and references are never translated. Derivatives
 * are words of the learner's language, so they are not translated but
 * replaced: a lemma with none in that language shows none. Answers are
 * translated only when they are meanings; when an exercise asks for the
 * reading or a letter's sound (Latin letters) they must be left alone.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import type { Locale } from '../i18n/locales.ts';
import type { Content } from './load.ts';
import { Id, type Exercise } from './schemas.ts';
import { asksForReading } from './view.ts';

const Text = z.string().min(1);

export const LettersTranslation = z.record(Id, z.strictObject({ sound: Text }));
export const LemmasTranslation = z.record(
  Id,
  z.strictObject({ gloss: Text, derivatives: z.array(Text).optional() }),
);
export const StagesTranslation = z.record(
  Id,
  z.strictObject({ title: Text, topics: z.array(Text).min(1), reading: Text }),
);
export const PatternsTranslation = z.record(
  Id,
  z.strictObject({
    title: Text,
    explanation: Text,
    columns: z.array(Text).min(1),
    rows: z.array(Text).min(1),
  }),
);
export const TheoryTranslation = z.strictObject({
  id: Id,
  sections: z.array(
    z.strictObject({
      title: Text,
      text: Text,
      /** Notes are free: what is worth noticing depends on the learner's language. */
      examples: z.array(z.strictObject({ translation: Text, note: Text.optional() })),
    }),
  ),
});
export const ExerciseTranslation = z.strictObject({
  prompt: Text,
  answers: z.array(Text).min(1).optional(),
  distractors: z.array(Text).optional(),
  /** The meaning of the sentence (fill-ending, order-words). */
  translation: Text.optional(),
});
export const LessonTranslation = z.strictObject({
  id: Id,
  title: Text,
  objectives: z.array(Text).min(1),
  exercises: z.record(Id, ExerciseTranslation),
});

export interface Translation {
  letters: z.infer<typeof LettersTranslation>;
  lemmas: z.infer<typeof LemmasTranslation>;
  lessons: z.infer<typeof LessonTranslation>[];
  practices: z.infer<typeof LessonTranslation>[];
  stages: z.infer<typeof StagesTranslation>;
  patterns: z.infer<typeof PatternsTranslation>;
  theory: z.infer<typeof TheoryTranslation>[];
}

function parseFile<S extends z.ZodType>(file: string, schema: S, problems: string[]): z.infer<S> | undefined {
  if (!existsSync(file)) {
    problems.push(`${file}: missing`);
    return undefined;
  }
  let raw: unknown;
  try {
    raw = parse(readFileSync(file, 'utf8'));
  } catch (err) {
    problems.push(`${file}: YAML error: ${(err as Error).message}`);
    return undefined;
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error.issues) {
      problems.push(`${file}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
    }
    return undefined;
  }
  return result.data;
}

/** Read /content/i18n/<locale> (schemas only; completeness is checked by localize). */
export function readTranslation(root: string, locale: Locale): { translation: Translation; problems: string[] } {
  const dir = join(root, 'i18n', locale);
  const problems: string[] = [];
  const translation: Translation = {
    letters: parseFile(join(dir, 'letters.yaml'), LettersTranslation, problems) ?? {},
    lemmas: parseFile(join(dir, 'lemmas.yaml'), LemmasTranslation, problems) ?? {},
    lessons: [],
    practices: [],
    stages: {},
    patterns: {},
    theory: [],
  };
  // Optional, like content/stages.yaml: a stage left untranslated is reported by localize.
  const stagesFile = join(dir, 'stages.yaml');
  if (existsSync(stagesFile)) {
    translation.stages = parseFile(stagesFile, StagesTranslation, problems) ?? {};
  }
  // Optional while there are no patterns: a pattern left untranslated is reported by localize.
  const patternsFile = join(dir, 'patterns.yaml');
  if (existsSync(patternsFile)) {
    translation.patterns = parseFile(patternsFile, PatternsTranslation, problems) ?? {};
  }
  for (const [name, list] of [
    ['lessons', translation.lessons],
    ['practice', translation.practices],
  ] as const) {
    const folder = join(dir, name);
    if (!existsSync(folder)) continue;
    for (const f of readdirSync(folder).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      const lesson = parseFile(join(folder, f), LessonTranslation, problems);
      if (lesson) list.push(lesson);
    }
  }
  const theoryFolder = join(dir, 'theory');
  if (existsSync(theoryFolder)) {
    for (const f of readdirSync(theoryFolder).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      const theory = parseFile(join(theoryFolder, f), TheoryTranslation, problems);
      if (theory) translation.theory.push(theory);
    }
  }
  return { translation, problems };
}

function localizeExercise(
  ex: Exercise,
  tr: z.infer<typeof ExerciseTranslation> | undefined,
  where: string,
  problems: string[],
): Exercise {
  if (!tr) {
    problems.push(`${where}: missing`);
    return ex;
  }
  const out = { ...ex, prompt: tr.prompt } as Exercise;
  const source = 'translation' in ex ? ex.translation : undefined;
  if (source !== undefined) {
    if (tr.translation) Object.assign(out, { translation: tr.translation });
    else problems.push(`${where}: missing translation`);
  } else if (tr.translation) {
    problems.push(`${where}: has no translation`);
  }
  const hasAnswers = 'answers' in ex;
  // Readings and letter exercises have Latin-letter answers: the same in every language.
  const neutral =
    asksForReading(ex) || ('itemRefs' in ex && ex.itemRefs.every((r) => r.itemType === 'letter'));
  if (!hasAnswers || neutral) {
    if (tr.answers || tr.distractors) {
      problems.push(
        `${where}: ${hasAnswers ? 'answers are readings or letters and must not be translated' : 'has no answers'}`,
      );
    }
    return out;
  }
  if (!tr.answers) {
    problems.push(`${where}: answers are meanings and must be translated`);
    return out;
  }
  const distractors = 'distractors' in ex ? ex.distractors : [];
  if ((tr.distractors?.length ?? 0) !== distractors.length) {
    problems.push(`${where}: expected ${distractors.length} distractor(s), got ${tr.distractors?.length ?? 0}`);
  }
  const options = [...tr.answers, ...(tr.distractors ?? [])];
  if (new Set(options).size !== options.length) problems.push(`${where}: answers and distractors must differ`);
  return {
    ...out,
    answers: tr.answers,
    ...('distractors' in ex ? { distractors: tr.distractors ?? [] } : {}),
  } as Exercise;
}

function extra(kind: string, known: Set<string>, ids: string[], problems: string[]): void {
  for (const id of ids) if (!known.has(id)) problems.push(`${kind}: unknown id "${id}"`);
}

/** Lessons and practices are translated in the same way. */
function localizeLessons<
  L extends { id: string; title: string; objectives: string[]; exercises: Exercise[] },
>(
  kind: 'lesson' | 'practice',
  lessons: L[],
  translations: z.infer<typeof LessonTranslation>[],
  p: string,
  problems: string[],
): L[] {
  const byId = new Map(translations.map((l) => [l.id, l]));
  const out = lessons.map((lesson) => {
    const t = byId.get(lesson.id);
    const where = `${p} ${kind} ${lesson.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return lesson;
    }
    if (t.objectives.length !== lesson.objectives.length) {
      problems.push(`${where}: expected ${lesson.objectives.length} objective(s), got ${t.objectives.length}`);
    }
    extra(where, new Set(lesson.exercises.map((e) => e.id)), Object.keys(t.exercises), problems);
    return {
      ...lesson,
      title: t.title,
      objectives: t.objectives,
      exercises: lesson.exercises.map((ex) =>
        localizeExercise(ex, t.exercises[ex.id], `${where} / exercise ${ex.id}`, problems),
      ),
    };
  });
  extra(`${p} ${kind}s`, new Set(lessons.map((l) => l.id)), [...byId.keys()], problems);
  return out;
}

/**
 * Apply a translation to the (English) content. Every translatable text must
 * be present, and nothing may refer to an unknown id.
 */
export function localize(content: Content, tr: Translation, locale: Locale): { content: Content; problems: string[] } {
  const problems: string[] = [];
  const p = `${locale}:`;

  const letters = content.letters.map((l) => {
    const t = tr.letters[l.id];
    if (!t) problems.push(`${p} letter ${l.id}: missing sound`);
    return t ? { ...l, sound: t.sound } : l;
  });
  extra(`${p} letters`, new Set(content.letters.map((l) => l.id)), Object.keys(tr.letters), problems);

  const lemmas = content.lemmas.map((l) => {
    const t = tr.lemmas[l.id];
    if (!t) problems.push(`${p} lemma ${l.id}: missing gloss`);
    return t ? { ...l, gloss: t.gloss, derivatives: t.derivatives ?? [] } : l;
  });
  extra(`${p} lemmas`, new Set(content.lemmas.map((l) => l.id)), Object.keys(tr.lemmas), problems);

  const lessons = localizeLessons('lesson', content.lessons, tr.lessons, p, problems);
  const practices = localizeLessons('practice', content.practices, tr.practices, p, problems);

  const stages = content.stages.map((stage) => {
    const t = tr.stages[stage.id];
    const where = `${p} stage ${stage.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return stage;
    }
    if (t.topics.length !== stage.topics.length) {
      problems.push(`${where}: expected ${stage.topics.length} topic(s), got ${t.topics.length}`);
    }
    return { ...stage, title: t.title, topics: t.topics, reading: t.reading };
  });
  extra(`${p} stages`, new Set(content.stages.map((s) => s.id)), Object.keys(tr.stages), problems);

  const patterns = content.patterns.map((pattern) => {
    const t = tr.patterns[pattern.id];
    const where = `${p} pattern ${pattern.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return pattern;
    }
    const { columns, rows } = pattern.table;
    if (t.columns.length !== columns.length) {
      problems.push(`${where}: expected ${columns.length} column(s), got ${t.columns.length}`);
    }
    if (t.rows.length !== rows.length) {
      problems.push(`${where}: expected ${rows.length} row label(s), got ${t.rows.length}`);
    }
    return {
      ...pattern,
      title: t.title,
      explanation: t.explanation,
      table: {
        ...pattern.table,
        columns: columns.map((c, i) => t.columns[i] ?? c),
        rows: rows.map((r, i) => ({ ...r, label: t.rows[i] ?? r.label })),
      },
    };
  });
  extra(`${p} patterns`, new Set(content.patterns.map((x) => x.id)), Object.keys(tr.patterns), problems);

  const theoryById = new Map(tr.theory.map((t) => [t.id, t]));
  const theory = content.theory.map((source) => {
    const t = theoryById.get(source.id);
    const where = `${p} theory ${source.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return source;
    }
    if (t.sections.length !== source.sections.length) {
      problems.push(`${where}: expected ${source.sections.length} section(s), got ${t.sections.length}`);
    }
    return {
      ...source,
      sections: source.sections.map((s, i) => {
        const ts = t.sections[i];
        if (!ts) return s;
        if (ts.examples.length !== s.examples.length) {
          problems.push(
            `${where} / section ${i + 1}: expected ${s.examples.length} example(s), got ${ts.examples.length}`,
          );
        }
        return {
          title: ts.title,
          text: ts.text,
          // The source's note is never shown in its place: it would be in the wrong language.
          examples: s.examples.map(({ greek, mark, translation }, j) => ({
            greek,
            ...(mark ? { mark } : {}),
            translation,
            ...ts.examples[j],
          })),
        };
      }),
    };
  });
  extra(`${p} theory`, new Set(content.theory.map((x) => x.id)), [...theoryById.keys()], problems);

  return {
    content: { ...content, letters, lemmas, lessons, practices, stages, patterns, theory },
    problems,
  };
}
