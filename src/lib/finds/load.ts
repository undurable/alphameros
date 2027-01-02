/** Read the finds from disk. Node-only (build time, scripts). Finds are optional content. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import type { Locale } from '../i18n/locales.ts';
import { Find, FindsTranslation } from './schemas.ts';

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

export function readFinds(root: string): { finds: Find[]; problems: string[] } {
  const problems: string[] = [];
  const dir = join(root, 'finds');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)) : [];
  const finds = files.sort().flatMap((f) => parseFile(join(dir, f), Find, problems) ?? []);
  return { finds, problems };
}

/** A missing file is an empty translation: localizeFinds reports each find left out. */
export function readFindsTranslation(
  root: string,
  locale: Locale,
): { translation: FindsTranslation; problems: string[] } {
  const problems: string[] = [];
  const file = join(root, 'i18n', locale, 'finds.yaml');
  const translation = existsSync(file) ? parseFile(file, FindsTranslation, problems) : undefined;
  return { translation: translation ?? {}, problems };
}
