/**
 * Ancient Greek → Latin transliteration. Pure, deterministic.
 * The scheme is documented in docs/transliteration.md; keep both in sync.
 */
import { normalizeGreek } from './normalize.ts';

export interface TransliterateOptions {
  /**
   * Carry accents over to the Latin vowel (acute ´, grave `, circumflex ^).
   * Default false: plain transliteration.
   */
  accents?: boolean;
}

const BASE: Record<string, string> = {
  α: 'a',
  β: 'b',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'ē',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'ph',
  χ: 'ch',
  ψ: 'ps',
  ω: 'ō',
  ϝ: 'w', // digamma
};

export const VOWELS = new Set(['α', 'ε', 'η', 'ι', 'ο', 'υ', 'ω']);
/** First + second vowel pairs that form a diphthong. */
const DIPHTHONGS = new Set(['αι', 'ει', 'οι', 'υι', 'αυ', 'ευ', 'ηυ', 'ου']);
/** γ is pronounced as a nasal before these letters. */
const NASAL_TRIGGERS = new Set(['γ', 'κ', 'ξ', 'χ']);

const PSILI = '̓';
const DASIA = '̔';
const ACUTE = '́';
const GRAVE = '̀';
const PERISPOMENI = '͂';
const YPOGEGRAMMENI = 'ͅ';
const DIAERESIS = '̈';
const MACRON = '̄';

const PUNCTUATION: Record<string, string> = {
  ';': '?', // Greek question mark (U+037E normalizes to ';')
  '·': ';', // ano teleia (U+0387 normalizes to U+00B7)
};

export interface Glyph {
  /** Lowercase base letter. */
  base: string;
  upper: boolean;
  rough: boolean;
  smooth: boolean;
  accent: '' | 'acute' | 'grave' | 'circumflex';
  iotaSub: boolean;
  diaeresis: boolean;
  macron: boolean;
}

export type Token = { kind: 'glyph'; glyph: Glyph } | { kind: 'other'; text: string };

/** Split NFD text into Greek letters with their diacritics, and other characters. */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const ch of Array.from(text.normalize('NFD'))) {
    const last = tokens[tokens.length - 1];
    if (/\p{M}/u.test(ch) && last?.kind === 'glyph') {
      const g = last.glyph;
      if (ch === DASIA) g.rough = true;
      else if (ch === PSILI) g.smooth = true;
      else if (ch === ACUTE) g.accent = 'acute';
      else if (ch === GRAVE) g.accent = 'grave';
      else if (ch === PERISPOMENI) g.accent = 'circumflex';
      else if (ch === YPOGEGRAMMENI) g.iotaSub = true;
      else if (ch === DIAERESIS) g.diaeresis = true;
      else if (ch === MACRON) g.macron = true;
      // breve and other marks carry no information for the transliteration
      continue;
    }
    const lower = ch.toLocaleLowerCase('el');
    if (lower in BASE) {
      tokens.push({
        kind: 'glyph',
        glyph: {
          base: lower,
          upper: lower !== ch,
          rough: false,
          smooth: false,
          accent: '',
          iotaSub: false,
          diaeresis: false,
          macron: false,
        },
      });
    } else {
      tokens.push({ kind: 'other', text: ch });
    }
  }
  return tokens;
}

const ACCENT_MARK: Record<Glyph['accent'], string> = {
  '': '',
  acute: ACUTE,
  grave: GRAVE,
  circumflex: '̂',
};

export function isDiphthong(first: Glyph, second: Glyph | undefined): boolean {
  if (!second || second.diaeresis) return false;
  // In accented text, marks sit on the second vowel of a diphthong.
  if (first.rough || first.smooth || first.accent || first.iotaSub) return false;
  return DIPHTHONGS.has(first.base + second.base);
}

/** Latin for one vowel glyph, without breathing. */
function vowelLatin(g: Glyph, inDiphthongSecond: boolean, accents: boolean): string {
  let latin: string;
  if (g.base === 'υ') latin = inDiphthongSecond ? 'u' : 'y';
  else latin = BASE[g.base] ?? g.base;
  if (g.iotaSub && g.base === 'α') latin = 'ā';
  if (g.macron && (g.base === 'α' || g.base === 'ι' || g.base === 'υ')) latin += MACRON;
  if (g.diaeresis && g.base === 'ι') latin += DIAERESIS; // αϊ → aï, distinct from αι → ai
  if (accents) latin += ACCENT_MARK[g.accent];
  if (g.iotaSub) latin += 'i';
  return latin;
}

function capitalize(s: string): string {
  const [first = '', ...rest] = Array.from(s);
  return first.toLocaleUpperCase('en') + rest.join('');
}

/** Transliterate a run of Greek glyphs forming one word. */
function transliterateWord(word: Glyph[], accents: boolean): string {
  const allCaps = word.length > 1 && word.every((g) => g.upper);
  let out = '';
  let i = 0;
  while (i < word.length) {
    const g = word[i] as Glyph;
    const next = word[i + 1];
    let piece: string;

    if (VOWELS.has(g.base)) {
      if (next && VOWELS.has(next.base) && isDiphthong(g, next)) {
        const h = g.rough || next.rough ? 'h' : '';
        piece = h + vowelLatin(g, false, accents) + vowelLatin(next, true, accents);
        i += 2;
      } else {
        piece = (g.rough ? 'h' : '') + vowelLatin(g, false, accents);
        i += 1;
      }
    } else if (g.base === 'ρ') {
      const prevIsRho = i > 0 && word[i - 1]?.base === 'ρ';
      piece = g.rough || i === 0 || prevIsRho ? 'rh' : 'r';
      // ρρ → rrh: the first ρ of a pair is plain r
      if (next?.base === 'ρ') piece = 'r';
      i += 1;
    } else if (g.base === 'γ' && next && NASAL_TRIGGERS.has(next.base)) {
      piece = 'n';
      i += 1;
    } else {
      piece = BASE[g.base] ?? g.base;
      i += 1;
    }

    if (allCaps) piece = piece.toLocaleUpperCase('en');
    else if (g.upper) piece = capitalize(piece);
    out += piece;
  }
  return out;
}

/** Transliterate Greek text into Latin script. Non-Greek characters pass through. */
export function transliterate(text: string, options: TransliterateOptions = {}): string {
  const accents = options.accents ?? false;
  const tokens = tokenize(normalizeGreek(text));
  let out = '';
  let word: Glyph[] = [];
  const flush = (): void => {
    if (word.length) out += transliterateWord(word, accents);
    word = [];
  };
  for (const t of tokens) {
    if (t.kind === 'glyph') {
      word.push(t.glyph);
    } else {
      flush();
      out += PUNCTUATION[t.text] ?? t.text;
    }
  }
  flush();
  return out.normalize('NFC');
}
