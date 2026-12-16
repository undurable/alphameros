import { describe, expect, it } from 'vitest';
import type { Finale, Puzzle } from './schemas.ts';

type Of<T extends Puzzle['type']> = Extract<Puzzle, { type: T }>;
import {
  checkBoard,
  checkCryptogram,
  checkShift,
  checkTranscribe,
  cipherLetters,
  cryptogramTablet,
  finaleBoard,
  readWheel,
  riddleBoard,
  shiftTablet,
  transcribeTablet,
} from './puzzles.ts';

describe('transcribe', () => {
  const p: Of<'transcribe'> = { type: 'transcribe', prompt: 'Read it', text: 'la grotta è aperta' };
  it('shows the message in Greek letters and accepts it back', () => {
    expect(transcribeTablet(p)).toBe('ΛΑ ΓΡΟΤΤΑ Ε ΑΠΕΡΤΑ');
    expect(checkTranscribe(p, 'La grotta e aperta')).toBe(true);
    expect(checkTranscribe(p, 'la grotta è chiusa')).toBe(false);
  });
});

describe('shift', () => {
  const p: Of<'shift'> = { type: 'shift', prompt: 'Turn the wheel', word: 'μνήμη', shift: 3 };
  it('enciphers the word and is solved by turning the wheel back as far', () => {
    const { plain, cipher } = shiftTablet(p);
    expect(plain).toBe('ΜΝΗΜΗ');
    expect(cipher).toBe('ΟΠΚΟΚ');
    expect(readWheel(cipher, 3)).toBe('ΜΝΗΜΗ');
    expect(checkShift(p, 3)).toBe(true);
    expect(checkShift(p, 27)).toBe(true);
    expect(checkShift(p, 2)).toBe(false);
    expect(checkShift(p, 0)).toBe(false);
  });
});

describe('cryptogram', () => {
  const p: Of<'cryptogram'> = {
    type: 'cryptogram',
    prompt: 'Find the letters',
    text: 'ὁ θεὸς καὶ ὁ ἄνθρωπος',
    given: ['Θ'],
  };
  it('enciphers the text with the tablet’s own key', () => {
    const t = cryptogramTablet('tablet-x', p);
    expect(t.plain).toBe('Ο ΘΕΟΣ ΚΑΙ Ο ΑΝΘΡΩΠΟΣ');
    expect(t.cipher).not.toBe(t.plain);
    expect(t.cipher.split(' ').map((w) => w.length)).toEqual([1, 4, 3, 1, 8]);
    expect(cryptogramTablet('tablet-x', p).cipher).toBe(t.cipher);
    expect(cryptogramTablet('tablet-y', p).cipher).not.toBe(t.cipher);
  });

  it('knows the given letters and the solution', () => {
    const t = cryptogramTablet('tablet-x', p);
    expect([...t.given.values()]).toEqual(['Θ']);
    expect(t.solution.size).toBe(new Set(t.plain.replace(/ /g, '')).size);
    expect(cipherLetters(t.cipher)).toHaveLength(t.solution.size);
    expect(checkCryptogram(t.solution, t.solution)).toBe(true);
    const wrong = new Map(t.solution);
    wrong.set([...wrong.keys()][0] as string, 'Ω');
    expect(checkCryptogram(t.solution, wrong)).toBe(false);
    expect(checkCryptogram(t.solution, new Map())).toBe(false);
  });
});

describe('tile boards', () => {
  it('riddle: the answer’s letters and the decoys, shuffled the same way each time', () => {
    const p: Of<'riddle'> = {
      type: 'riddle',
      prompt: 'What am I?',
      answer: 'γράμμα',
      decoys: ['Ο', 'Σ'],
    };
    const board = riddleBoard('riddle-1', p);
    expect([...board.tiles].sort()).toEqual([...'ΓΡΑΜΜΑΟΣ'].sort());
    expect(board.tiles.join('')).not.toBe('ΓΡΑΜΜΑΟΣ');
    expect(riddleBoard('riddle-1', p).tiles).toEqual(board.tiles);
    expect(board.groups).toEqual([6]);
    expect(checkBoard(board, [...'ΓΡΑΜΜΑ'])).toBe(true);
    expect(checkBoard(board, [...'ΓΡΑΜΜΟ'])).toBe(false);
  });

  it('finale: letter fragments fill the words letter by letter', () => {
    const finale: Finale = { id: 'end', prompt: 'p', answer: ['λήθη', 'μνήμη'], story: 's' };
    const tablets = [...'ΛΗΘΗΜΝΗΜΗ'].map((fragment) => ({ reward: { offering: 'x', fragment } }));
    const board = finaleBoard(finale, tablets);
    expect(board.groups).toEqual([4, 5]);
    expect(board.answer).toEqual(['ΛΗΘΗ', 'ΜΝΗΜΗ']);
    expect(checkBoard(board, [...'ΛΗΘΗΜΝΗΜΗ'])).toBe(true);
    expect(checkBoard(board, [...'ΜΝΗΜΗΛΗΘΗ'])).toBe(false);
  });

  it('finale: word fragments fill it word by word', () => {
    const finale: Finale = { id: 'end', prompt: 'p', answer: ['γνῶθι', 'σεαυτόν'], story: 's' };
    const tablets = ['ΣΕΑΥΤΟΝ', 'ΓΝΩΘΙ'].map((fragment) => ({
      reward: { offering: 'x', fragment },
    }));
    const board = finaleBoard(finale, tablets);
    expect(board.groups).toEqual([1, 1]);
    expect(checkBoard(board, ['ΓΝΩΘΙ', 'ΣΕΑΥΤΟΝ'])).toBe(true);
    expect(checkBoard(board, ['ΣΕΑΥΤΟΝ', 'ΓΝΩΘΙ'])).toBe(false);
  });
});
