import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { checkIntegrity } from './integrity.ts';
import { readContent, type Content } from './load.ts';
import { Lemma, Lesson } from './schemas.ts';

const alpha = {
  id: 'alpha',
  order: 1,
  upper: 'Α',
  lower: 'α',
  name: { greek: 'ἄλφα', translit: 'alpha' },
  sound: 'a',
  translit: 'a',
};

function content(partial: Partial<Content>): Content {
  return { letters: [alpha], lemmas: [], lessons: [], fragments: [], ...partial };
}

const logos = Lemma.parse({
  id: 'logos',
  greek: 'λόγος',
  translit: 'logos',
  gloss: 'word',
  pos: 'noun',
});

describe('checkIntegrity', () => {
  it('accepts consistent content', () => {
    expect(checkIntegrity(content({ lemmas: [logos] }))).toEqual([]);
  });

  it('reports duplicate ids', () => {
    expect(checkIntegrity(content({ lemmas: [logos, logos] }))).toContain(
      'duplicate lemma id: logos',
    );
  });

  it('reports a translit that does not follow the scheme', () => {
    const bad = { ...logos, translit: 'loghos' };
    expect(checkIntegrity(content({ lemmas: [bad] }))).toEqual([
      'lemma logos: translit "loghos", expected "logos"',
    ]);
  });

  it('reports unknown references in lessons and exercises', () => {
    const lesson = Lesson.parse({
      id: 'l1',
      order: 1,
      title: 'One',
      objectives: ['x'],
      letterIds: ['beta'],
      exercises: [
        {
          id: 'e1',
          type: 'match',
          prompt: 'Match',
          pairs: [
            { itemType: 'letter', itemId: 'alpha' },
            { itemType: 'lemma', itemId: 'anthropos' },
          ],
        },
      ],
    });
    expect(checkIntegrity(content({ lessons: [lesson] }))).toEqual([
      'lesson l1: unknown letter "beta"',
      'lesson l1 / exercise e1: unknown lemma "anthropos"',
    ]);
  });
});

describe('repository content', () => {
  it('is valid', () => {
    const { content: c, problems } = readContent(resolve(import.meta.dirname, '../../../content'));
    expect([...problems, ...checkIntegrity(c)]).toEqual([]);
    expect(c.letters).toHaveLength(24);
  });
});
