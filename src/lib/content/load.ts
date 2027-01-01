/**
 * Load and validate /content from disk. Node-only (build time and API).
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import {
  Fragment,
  LemmasFile,
  Lesson,
  LettersFile,
  Pattern,
  Practice,
  StagesFile,
  Theory,
  type Lemma,
  type Letter,
  type Stage,
} from './schemas.ts';

export interface Content {
  letters: Letter[];
  lemmas: Lemma[];
  lessons: Lesson[];
  /** Optional exercises, in the order of the lessons they come after, then of their files. */
  practices: Practice[];
  patterns: Pattern[];
  /** The longer explanations, for the patterns that have one (same id). */
  theory: Theory[];
  fragments: Fragment[];
  stages: Stage[];
}

function yamlFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
    .sort()
    .map((f) => join(dir, f));
}

function parseFile<S extends z.ZodType>(
  file: string,
  schema: S,
  problems: string[],
): z.infer<S> | undefined {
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

/** Read every content file and validate it against the schemas (no cross-references). */
export function readContent(root: string): { content: Content; problems: string[] } {
  const problems: string[] = [];
  const content: Content = { letters: [], lemmas: [], lessons: [], practices: [], patterns: [], theory: [], fragments: [], stages: [] };

  const lettersFile = join(root, 'alphabet', 'letters.yaml');
  if (existsSync(lettersFile)) {
    content.letters = parseFile(lettersFile, LettersFile, problems)?.letters ?? [];
  } else {
    problems.push(`${lettersFile}: missing`);
  }
  for (const f of yamlFiles(join(root, 'lemmas'))) {
    content.lemmas.push(...(parseFile(f, LemmasFile, problems)?.lemmas ?? []));
  }
  for (const f of yamlFiles(join(root, 'lessons'))) {
    const lesson = parseFile(f, Lesson, problems);
    if (lesson) content.lessons.push(lesson);
  }
  for (const f of yamlFiles(join(root, 'practice'))) {
    const practice = parseFile(f, Practice, problems);
    if (practice) content.practices.push(practice);
  }
  for (const f of yamlFiles(join(root, 'patterns'))) {
    const pattern = parseFile(f, Pattern, problems);
    if (pattern) content.patterns.push(pattern);
  }
  for (const f of yamlFiles(join(root, 'theory'))) {
    const theory = parseFile(f, Theory, problems);
    if (theory) content.theory.push(theory);
  }
  for (const f of yamlFiles(join(root, 'fragments'))) {
    const fragment = parseFile(f, Fragment, problems);
    if (fragment) content.fragments.push(fragment);
  }
  const stagesFile = join(root, 'stages.yaml');
  if (existsSync(stagesFile)) {
    content.stages = parseFile(stagesFile, StagesFile, problems)?.stages ?? [];
  }
  content.stages.sort((a, b) => a.number - b.number);
  content.lessons.sort((a, b) => a.order - b.order);
  const place = new Map(content.lessons.map((l) => [l.id, l.order]));
  content.practices.sort((a, b) => (place.get(a.after) ?? 0) - (place.get(b.after) ?? 0));
  content.letters.sort((a, b) => a.order - b.order);
  return { content, problems };
}
