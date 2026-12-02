/**
 * Site languages. English lives at the root (/learn/), every other language
 * under its own prefix (/it/learn/). Pure: shared by pages, islands and the API.
 */
export const LOCALES = ['en', 'it'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Name of each language in itself, for the language switch. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', it: 'Italiano' };

/** Site path for a locale: localePath('it', '/learn/') → '/it/learn/'. */
export function localePath(locale: Locale, path: string): string {
  if (!path.startsWith('/')) throw new Error(`path must be absolute: ${path}`);
  return locale === DEFAULT_LOCALE ? path : `/${locale}${path}`;
}

/** Locale of a site path (or of a full URL's path). */
export function localeFromPath(path: string): Locale {
  const first = path.split('/')[1];
  return LOCALES.find((l) => l !== DEFAULT_LOCALE && l === first) ?? DEFAULT_LOCALE;
}

/** The path without its locale prefix: '/it/learn/' → '/learn/'. */
export function stripLocale(path: string): string {
  const locale = localeFromPath(path);
  if (locale === DEFAULT_LOCALE) return path;
  const rest = path.slice(locale.length + 1);
  return rest.startsWith('/') ? rest : `/${rest}`;
}

/** The same page in another language. */
export function switchLocale(path: string, to: Locale): string {
  return localePath(to, stripLocale(path));
}
