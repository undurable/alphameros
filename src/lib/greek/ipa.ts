/**
 * Ancient Greek → IPA, by rule. Pure, deterministic. Used to drive speech
 * synthesis at build time (docs/roadmap.md §7), so the sounds follow the
 * course's convention rather than a Modern Greek voice.
 *
 * Conventions:
 * - `erasmian-en`: the Erasmian pronunciation of the English school, as in
 *   docs/pronunciation.md (θ thin, χ loch, φ f, ζ zd, η air, ω saw).
 *   The written accent (acute, grave or circumflex) is read as stress.
 *   The Italian school (θ t, χ k) is a later addition: a second table.
 *
 * Vowel length is marked only where the spelling shows it: η, ω, a
 * circumflex, an iota subscript, the diphthong ου. Unmarked α ι υ are short.
 */
import { normalizeGreek } from './normalize.ts';
import { isDiphthong, tokenize, VOWELS, type Glyph } from './transliterate.ts';

export type Convention = 'erasmian-en';

interface Table {
  consonants: Record<string, string>;
  vowels: Record<string, string>;
  /** Long forms of α ι υ (circumflex, iota subscript). */
  long: Record<string, string>;
  diphthongs: Record<string, string>;
  /** γ before γ κ ξ χ. */
  nasalGamma: string;
}

const TABLES: Record<Convention, Table> = {
  'erasmian-en': {
    consonants: {
      β: 'b',
      γ: 'ɡ',
      δ: 'd',
      ζ: 'zd',
      θ: 'θ',
      κ: 'k',
      λ: 'l',
      μ: 'm',
      ν: 'n',
      ξ: 'ks',
      π: 'p',
      ρ: 'r',
      σ: 's',
      ς: 's',
      τ: 't',
      φ: 'f',
      χ: 'x',
      ψ: 'ps',
      ϝ: 'w',
    },
    vowels: { α: 'a', ε: 'e', η: 'ɛː', ι: 'i', ο: 'o', υ: 'y', ω: 'ɔː' },
    long: { α: 'aː', ι: 'iː', υ: 'yː' },
    diphthongs: {
      αι: 'aɪ',
      ει: 'eɪ',
      οι: 'ɔɪ',
      υι: 'yi',
      ου: 'uː',
      αυ: 'aʊ',
      ευ: 'eu',
      ηυ: 'ɛːu',
    },
    nasalGamma: 'ŋ',
  },
};

const NASAL_TRIGGERS = new Set(['γ', 'κ', 'ξ', 'χ']);
const STOPS = new Set(['π', 'β', 'φ', 'κ', 'γ', 'χ', 'τ', 'δ', 'θ']);
const LIQUIDS = new Set(['λ', 'ρ', 'μ', 'ν']);
/** Other pairs that begin Greek words, so they also begin a syllable. */
const OTHER_ONSETS = new Set(['πτ', 'κτ', 'φθ', 'χθ', 'βδ', 'γδ', 'μν', 'τμ', 'θν', 'κμ', 'σμ']);

function validOnset(cluster: string[]): boolean {
  if (cluster.length === 1) return true;
  if (cluster.length === 3) return cluster[0] === 'σ' && validOnset(cluster.slice(1));
  const [a = '', b = ''] = cluster;
  return (STOPS.has(a) && LIQUIDS.has(b)) || (a === 'σ' && STOPS.has(b)) || OTHER_ONSETS.has(a + b);
}

interface Unit {
  vowel: boolean;
  /** Greek base letter(s), for syllable division. */
  base: string;
  ipa: string;
  stressed: boolean;
}

function vowelIpa(g: Glyph, t: Table): string {
  if (g.accent === 'circumflex' || g.iotaSub) return t.long[g.base] ?? t.vowels[g.base] ?? '';
  return t.vowels[g.base] ?? '';
}

function wordUnits(word: Glyph[], t: Table): Unit[] {
  const units: Unit[] = [];
  let i = 0;
  while (i < word.length) {
    const g = word[i] as Glyph;
    const next = word[i + 1];
    if (VOWELS.has(g.base)) {
      const pair = next && VOWELS.has(next.base) && isDiphthong(g, next);
      if (g.rough || (pair && next.rough))
        units.push({ vowel: false, base: 'h', ipa: 'h', stressed: false });
      const ipa = pair ? (t.diphthongs[g.base + next.base] ?? '') : vowelIpa(g, t);
      const stressed = Boolean(g.accent || (pair && next.accent));
      units.push({ vowel: true, base: pair ? g.base + next.base : g.base, ipa, stressed });
      i += pair ? 2 : 1;
    } else {
      const nasal = g.base === 'γ' && next !== undefined && NASAL_TRIGGERS.has(next.base);
      units.push({
        vowel: false,
        base: g.base,
        ipa: nasal ? t.nasalGamma : (t.consonants[g.base] ?? ''),
        stressed: false,
      });
      i += 1;
    }
  }
  return units;
}

/** IPA for one word, with ˈ before the stressed syllable (none for an unaccented word). */
function wordIpa(word: Glyph[], t: Table): string {
  const units = wordUnits(word, t);
  const at = units.findIndex((u) => u.stressed);
  if (at < 0) return units.map((u) => u.ipa).join('');
  // The consonants before the stressed vowel: all of them at the start of the
  // word, otherwise the longest run that could begin a Greek word.
  let start = at;
  while (start > 0 && !units[start - 1]?.vowel) start--;
  if (start > 0) {
    const run = units.slice(start, at).map((u) => u.base);
    let take = Math.min(3, run.length);
    while (take > 1 && !validOnset(run.slice(run.length - take))) take--;
    start = at - take;
  }
  const ipa = units.map((u) => u.ipa);
  ipa.splice(start, 0, 'ˈ');
  return ipa.join('');
}

/** IPA for Greek text: one word per space, punctuation dropped. */
export function toIpa(text: string, convention: Convention = 'erasmian-en'): string {
  const table = TABLES[convention];
  const words: string[] = [];
  let word: Glyph[] = [];
  const flush = (): void => {
    if (word.length) words.push(wordIpa(word, table));
    word = [];
  };
  for (const token of tokenize(normalizeGreek(text))) {
    if (token.kind === 'glyph') word.push(token.glyph);
    else flush();
  }
  flush();
  return words.join(' ');
}
