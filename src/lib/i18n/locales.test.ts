import { describe, expect, it } from 'vitest';
import { localeFromPath, localePath, stripLocale, switchLocale } from './locales.ts';

describe('locale paths', () => {
  it('keeps English at the root and prefixes the others', () => {
    expect(localePath('en', '/learn/')).toBe('/learn/');
    expect(localePath('it', '/learn/')).toBe('/it/learn/');
    expect(localePath('it', '/')).toBe('/it/');
  });

  it('reads the locale from a path', () => {
    expect(localeFromPath('/')).toBe('en');
    expect(localeFromPath('/learn/alphabet/')).toBe('en');
    expect(localeFromPath('/it/')).toBe('it');
    expect(localeFromPath('/it/learn/')).toBe('it');
    expect(localeFromPath('/italy/')).toBe('en');
  });

  it('switches a page to the other language', () => {
    expect(stripLocale('/it/words/')).toBe('/words/');
    expect(stripLocale('/it')).toBe('/');
    expect(switchLocale('/learn/memory/', 'it')).toBe('/it/learn/memory/');
    expect(switchLocale('/it/learn/memory/', 'en')).toBe('/learn/memory/');
    expect(switchLocale('/it/', 'it')).toBe('/it/');
  });
});
