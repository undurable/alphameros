/**
 * Audio prototype (docs/roadmap.md §7, step 2): eSpeak NG's Ancient Greek
 * voice speaks the IPA of src/lib/greek/ipa.ts for the letter names, the
 * stage 0 lemmas and a few lines, so the pipeline and the convention can be
 * heard. Writes Opus files and an index.html to listen to them.
 *
 * Needs espeak-ng and ffmpeg (build-time tools, not shipped).
 * Usage: node scripts/audio-prototype.ts [-- <out-dir>]   (default: audio-prototype/)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ipaToEspeak } from '../src/lib/audio/espeak.ts';
import { readContent } from '../src/lib/content/load.ts';
import { toIpa } from '../src/lib/greek/ipa.ts';
import { transliterate } from '../src/lib/greek/transliterate.ts';

const out = resolve(process.argv[2] ?? 'audio-prototype');
const { content } = readContent(resolve('content'));

interface Entry {
  id: string;
  group: string;
  greek: string;
  gloss: string;
}

const lines = [
  ['motto-arche', 'ἀρχὴ ἥμισυ παντός.', 'The beginning is half of everything.'],
  ['motto-bios', 'ὁ βίος βραχύς, ἡ δὲ τέχνη μακρή.', 'Life is short, and art is long.'],
  ['sentence-1', 'ὁ Θεόδωρος διδάσκει τὸν Μνησίθεον.', 'Theodoros teaches Mnesitheos.'],
  ['sentence-2', 'οἱ δοῦλοι φέρουσι τὸν οἶνον.', 'The slaves carry the wine.'],
];
const entries: Entry[] = [
  ...content.letters.map((l) => ({
    id: `letter-${l.id}`,
    group: 'Letter names',
    greek: l.name.greek,
    gloss: `${l.upper} ${l.lower}`,
  })),
  ...content.lemmas
    .filter((l) => l.stage === 0)
    .map((l) => ({ id: `lemma-${l.id}`, group: 'Stage 0 words', greek: l.greek, gloss: l.gloss })),
  ...lines.map(([id = '', greek = '', gloss = '']) => ({ id, group: 'Lines', greek, gloss })),
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const rows: string[] = [];
let group = '';
for (const e of entries) {
  const ipa = toIpa(e.greek);
  const phonemes = `[[${ipaToEspeak(ipa)}]]`;
  const wav = join(out, `${e.id}.wav`);
  execFileSync('espeak-ng', ['-v', 'grc', '-s', '120', '-w', wav, phonemes]);
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    wav,
    '-c:a',
    'libopus',
    '-b:a',
    '24k',
    join(out, `${e.id}.opus`),
  ]);
  rmSync(wav);
  // What eSpeak made of the phonemes, to compare with our IPA.
  const heard = execFileSync('espeak-ng', ['-v', 'grc', '-q', '--ipa', phonemes], {
    encoding: 'utf8',
  }).trim();
  if (e.group !== group) {
    group = e.group;
    rows.push(`<tr><th colspan="6">${esc(group)}</th></tr>`);
  }
  rows.push(
    `<tr><td lang="grc">${esc(e.greek)}</td><td>${esc(transliterate(e.greek))}</td><td>${esc(e.gloss)}</td>` +
      `<td>/${esc(ipa)}/</td><td>/${esc(heard)}/</td>` +
      `<td><audio controls preload="none" src="${e.id}.opus"></audio></td></tr>`,
  );
}

writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><meta charset="utf-8"><title>Alphameros audio prototype</title>
<style>body{font:15px system-ui;margin:2rem}td,th{padding:.3rem .6rem;text-align:left;border-bottom:1px solid #ddd}
th{background:#f4efe4}td[lang]{font-size:1.25rem}audio{height:2rem}</style>
<h1>Audio prototype: eSpeak NG, English Erasmian</h1>
<p>IPA from <code>src/lib/greek/ipa.ts</code>, spoken by eSpeak NG's Ancient Greek voice from phonemes.
The last IPA column is eSpeak's own reading of those phonemes (ˌ is its secondary stress).</p>
<table><tr><th>Greek</th><th>Transliteration</th><th>Meaning</th><th>Our IPA</th><th>eSpeak</th><th>Audio</th></tr>
${rows.join('\n')}</table>`,
);
console.log(`✓ ${entries.length} files in ${out}; open ${join(out, 'index.html')}`);
