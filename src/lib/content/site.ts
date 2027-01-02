/** Build-time access to /content for Astro pages (validated once per locale). */
import { resolve } from 'node:path';
import { DEFAULT_LOCALE, type Locale } from '../i18n/locales.ts';
import { checkIntegrity } from './integrity.ts';
import { readContent, type Content } from './load.ts';
import { localize, readTranslation } from './localize.ts';
import { checkOracle, localizeOracle } from '../oracle/content.ts';
import { readOracle, readOracleTranslation } from '../oracle/load.ts';
import type { Oracle } from '../oracle/schemas.ts';
import { checkFinds, localizeFinds, placeFind, type PlacedFind } from '../finds/content.ts';
import { readFinds, readFindsTranslation } from '../finds/load.ts';

const cached = new Map<Locale, Content>();

export function siteContent(locale: Locale = DEFAULT_LOCALE): Content {
  const hit = cached.get(locale);
  if (hit) return hit;
  const root = resolve(process.cwd(), 'content');
  const { content: source, problems } = readContent(root);
  problems.push(...checkIntegrity(source));
  let content = source;
  if (locale !== DEFAULT_LOCALE) {
    const { translation, problems: trProblems } = readTranslation(root, locale);
    const localized = localize(source, translation, locale);
    problems.push(...trProblems, ...localized.problems);
    content = localized.content;
  }
  if (problems.length) throw new Error(`Invalid content:\n- ${problems.join('\n- ')}`);
  cached.set(locale, content);
  return content;
}

const cachedOracle = new Map<Locale, Oracle>();

/** The oracle game's content for a locale, validated against the course. */
export function siteOracle(locale: Locale = DEFAULT_LOCALE): Oracle {
  const hit = cachedOracle.get(locale);
  if (hit) return hit;
  const root = resolve(process.cwd(), 'content');
  const { oracle: source, problems } = readOracle(root);
  problems.push(...checkOracle(source, siteContent(DEFAULT_LOCALE)));
  let oracle = source;
  if (locale !== DEFAULT_LOCALE) {
    const { translation, problems: trProblems } = readOracleTranslation(root, locale, source);
    const localized = localizeOracle(source, translation, locale);
    problems.push(...trProblems, ...localized.problems);
    oracle = localized.oracle;
  }
  if (problems.length) throw new Error(`Invalid oracle content:\n- ${problems.join('\n- ')}`);
  cachedOracle.set(locale, oracle);
  return oracle;
}

const cachedFinds = new Map<Locale, PlacedFind[]>();

/** The ancient finds for a locale, in the order of the lessons that start them. */
export function siteFinds(locale: Locale = DEFAULT_LOCALE): PlacedFind[] {
  const hit = cachedFinds.get(locale);
  if (hit) return hit;
  const root = resolve(process.cwd(), 'content');
  const { finds: source, problems } = readFinds(root);
  problems.push(...checkFinds(source, siteContent(DEFAULT_LOCALE)));
  let finds = source;
  if (locale !== DEFAULT_LOCALE) {
    const { translation, problems: trProblems } = readFindsTranslation(root, locale);
    const localized = localizeFinds(source, translation, locale);
    problems.push(...trProblems, ...localized.problems);
    finds = localized.finds;
  }
  if (problems.length) throw new Error(`Invalid finds:\n- ${problems.join('\n- ')}`);
  const first = (f: PlacedFind) => Math.min(...f.lines.flat().map((w) => w.lesson?.order ?? Infinity));
  const placed = finds
    .map((f) => placeFind(f, siteContent(locale).lessons))
    .sort((a, b) => first(a) - first(b));
  cachedFinds.set(locale, placed);
  return placed;
}
