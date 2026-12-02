/** Build-time access to /content for Astro pages (validated once per locale). */
import { resolve } from 'node:path';
import { DEFAULT_LOCALE, type Locale } from '../i18n/locales.ts';
import { checkIntegrity } from './integrity.ts';
import { readContent, type Content } from './load.ts';
import { localize, readTranslation } from './localize.ts';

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
