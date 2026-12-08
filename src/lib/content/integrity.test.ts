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
  return { letters: [alpha], lemmas: [], lessons: [], fragments: [], stages: [], ...partial };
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

describe('stages', () => {
  const stage = (id: string, number: number, from: number, to: number) => ({
    id,
    number,
    title: id,
    lessons: { from, to },
    topics: ['topic'],
    reading: 'reading',
  });

  it('accepts ranges that follow each other from lesson 1', () => {
    expect(checkIntegrity(content({ stages: [stage('a', 0, 1, 8), stage('b', 1, 9, 30)] }))).toEqual(
      [],
    );
  });

  it('reports gaps, overlaps and reversed ranges', () => {
    const stages = [stage('a', 0, 2, 8), stage('b', 1, 8, 30), stage('c', 2, 31, 30)];
    expect(checkIntegrity(content({ stages }))).toEqual([
      'stage a: starts at lesson 2, expected 1',
      'stage b: starts at lesson 8, expected 9',
      'stage c: ends at lesson 30, before it starts',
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
