/**
 * IPA (from src/lib/greek/ipa.ts) → eSpeak NG phoneme mnemonics, for its
 * Ancient Greek voice (`-v grc`). Fed as `[[…]]`, eSpeak pronounces our
 * phonemes and skips its own reading rules, so the audio follows the
 * course's convention. Pure; build-time only.
 */

/** Longest IPA sequences first, so ɛːu wins over ɛː. */
const TABLE: [string, string][] = (
  [
    ['ɛːu', 'E:U'],
    ['aɪ', 'aI'],
    ['eɪ', 'eI'],
    ['ɔɪ', 'OI'],
    ['aʊ', 'aU'],
    ['eu', 'eU'],
    ['yi', 'yI'],
    ['uː', 'u:'],
    ['aː', 'a:'],
    ['iː', 'i:'],
    ['yː', 'y:'],
    ['ɛː', 'E:'],
    ['ɔː', 'O:'],
    ['a', 'a'],
    ['e', 'e'],
    ['i', 'i'],
    ['o', 'o'],
    ['y', 'y'],
    ['b', 'b'],
    ['d', 'd'],
    ['f', 'f'],
    ['h', 'h'],
    ['k', 'k'],
    ['l', 'l'],
    ['m', 'm'],
    ['n', 'n'],
    ['p', 'p'],
    ['s', 's'],
    ['t', 't'],
    ['w', 'w'],
    ['x', 'x'],
    ['z', 'z'],
    ['ɡ', 'g'],
    ['ŋ', 'N'],
    ['θ', 'T'],
    ['r', 'R'],
    ['ˈ', "'"],
    [' ', ' '],
  ] as [string, string][]
).sort((a, b) => b[0].length - a[0].length);

/** eSpeak mnemonics for IPA made by toIpa; throws on a symbol it does not know. */
export function ipaToEspeak(ipa: string): string {
  let out = '';
  let i = 0;
  while (i < ipa.length) {
    const hit = TABLE.find(([from]) => ipa.startsWith(from, i));
    if (!hit) throw new Error(`no eSpeak phoneme for "${ipa.slice(i, i + 2)}" in /${ipa}/`);
    out += hit[1];
    i += hit[0].length;
  }
  return out;
}
