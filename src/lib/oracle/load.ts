/**
 * Read the oracle's content from disk. Node-only (build time, API, scripts).
 * The game is optional content: without content/oracle/oracle.yaml there is
 * simply no game.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import type { Locale } from '../i18n/locales.ts';
import { EMPTY_ORACLE, OracleFile, OracleTranslation, type Oracle } from './schemas.ts';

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

export function readOracle(root: string): { oracle: Oracle; problems: string[] } {
  const problems: string[] = [];
  const file = join(root, 'oracle', 'oracle.yaml');
  if (!existsSync(file)) return { oracle: EMPTY_ORACLE, problems };
  return { oracle: parseFile(file, OracleFile, problems) ?? EMPTY_ORACLE, problems };
}

/** The translation is required as soon as the game exists. */
export function readOracleTranslation(
  root: string,
  locale: Locale,
  oracle: Oracle,
): { translation: OracleTranslation; problems: string[] } {
  const problems: string[] = [];
  const empty: OracleTranslation = { acts: {}, offerings: {}, tablets: {} };
  const file = join(root, 'i18n', locale, 'oracle.yaml');
  if (!existsSync(file)) {
    if (oracle.acts.length) problems.push(`${file}: missing`);
    return { translation: empty, problems };
  }
  return { translation: parseFile(file, OracleTranslation, problems) ?? empty, problems };
}
