/**
 * Checks and translation of the oracle's content. Pure: takes data, returns
 * problems (reading the files is in load.ts).
 */
import type { Content } from '../content/load.ts';
import type { ItemRef } from '../content/schemas.ts';
import type { Locale } from '../i18n/locales.ts';
import { ALPHABET, latinToGreek, toEpigraphic } from './ciphers.ts';
import type { Oracle, OracleTranslation, Tablet } from './schemas.ts';
import { oracleSteps } from './steps.ts';

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

const sortedLetters = (s: string) => Array.from(s.replace(/\s/g, '')).sort().join('');
const isCapital = (s: string) => ALPHABET.includes(s);

/** Cross-checks between the oracle and the course content. */
export function checkOracle(oracle: Oracle, content: Content): string[] {
  const problems: string[] = [];
  const finales = oracle.acts.flatMap((a) => (a.finale ? [a.finale] : []));
  const dupChecks: [string, string[]][] = [
    ['oracle act', oracle.acts.map((a) => a.id)],
    ['oracle act number', oracle.acts.map((a) => String(a.number))],
    ['oracle offering', oracle.offerings.map((o) => o.id)],
    ['oracle tablet order', oracle.tablets.map((t) => String(t.order))],
    // Tablets and finales share one namespace: their ids key the learner's progress.
    ['oracle step', [...oracle.tablets.map((t) => t.id), ...finales.map((f) => f.id)]],
    ['oracle offering given by', oracle.tablets.map((t) => t.reward.offering)],
  ];
  for (const [kind, ids] of dupChecks) {
    for (const id of duplicates(ids)) problems.push(`duplicate ${kind} id: ${id}`);
  }

  const acts = new Set(oracle.acts.map((a) => a.id));
  const offerings = new Set(oracle.offerings.map((o) => o.id));
  const lessons = new Map(content.lessons.map((l) => [l.id, l]));
  const known = {
    letter: new Set(content.letters.map((l) => l.id)),
    lemma: new Set(content.lemmas.map((l) => l.id)),
    pattern: new Set(content.patterns.map((p) => p.id)),
  };

  /** Item keys taught by the lessons up to `order`, included. */
  const taughtBy = (order: number) =>
    new Set(
      content.lessons
        .filter((l) => l.order <= order)
        .flatMap((l) => [
          ...l.letterIds.map((id) => `letter:${id}`),
          ...l.lemmaIds.map((id) => `lemma:${id}`),
          ...l.patternIds.map((id) => `pattern:${id}`),
        ]),
    );

  for (const t of oracle.tablets) {
    const where = `oracle tablet ${t.id}`;
    if (!acts.has(t.act)) problems.push(`${where}: unknown act "${t.act}"`);
    if (!offerings.has(t.reward.offering))
      problems.push(`${where}: unknown offering "${t.reward.offering}"`);
    if (toEpigraphic(t.reward.fragment) !== t.reward.fragment) {
      problems.push(`${where}: fragment must be Greek capitals without accents`);
    }
    const lesson = lessons.get(t.unlockAfter);
    if (!lesson) {
      problems.push(`${where}: unknown lesson "${t.unlockAfter}"`);
    } else {
      // A tablet is solved with what the course has taught: nothing from later lessons.
      const taught = taughtBy(lesson.order);
      const refs: ItemRef[] = [...t.itemRefs, ...(t.interpret?.itemRefs ?? [])];
      for (const r of refs) {
        if (!known[r.itemType].has(r.itemId))
          problems.push(`${where}: unknown ${r.itemType} "${r.itemId}"`);
        else if (!taught.has(`${r.itemType}:${r.itemId}`)) {
          problems.push(
            `${where}: ${r.itemType} "${r.itemId}" is not taught by lesson ${lesson.order}`,
          );
        }
      }
    }
    problems.push(...checkPuzzle(t).map((p) => `${where}: ${p}`));
  }

  // The path opens in lesson order: no tablet opens after an earlier lesson than the tablet before it.
  let last = 0;
  for (const step of oracleSteps(oracle)) {
    if (step.kind !== 'tablet') continue;
    const order = lessons.get(step.tablet.unlockAfter)?.order ?? last;
    if (order < last)
      problems.push(
        `oracle tablet ${step.id}: opens after lesson ${order}, before the tablet before it`,
      );
    last = Math.max(last, order);
  }

  for (const act of oracle.acts) {
    if (!act.finale) continue;
    const where = `oracle act ${act.id} / finale ${act.finale.id}`;
    const fragments = oracle.tablets.filter((t) => t.act === act.id).map((t) => t.reward.fragment);
    const words = act.finale.answer.map(toEpigraphic);
    const byLetter = fragments.every((f) => Array.from(f).length === 1);
    const same = byLetter
      ? sortedLetters(fragments.join('')) === sortedLetters(words.join(''))
      : [...fragments].sort().join(' ') === [...words].sort().join(' ');
    if (!same) {
      problems.push(
        `${where}: the act's fragments (${fragments.join(' ')}) do not make ${words.join(' ')}` +
          (byLetter ? '' : ' (word fragments must be the answer words)'),
      );
    }
  }
  return problems;
}

function checkPuzzle(t: Tablet): string[] {
  const p = t.puzzle;
  switch (p.type) {
    case 'transcribe':
      return latinToGreek(p.text) ? [] : ['transcribe text has characters with no Greek letter'];
    case 'shift':
      return toEpigraphic(p.word) ? [] : ['shift word has no letters'];
    case 'cryptogram': {
      const plain = toEpigraphic(p.text);
      return p.given.flatMap((l) =>
        !isCapital(l)
          ? [`given letter "${l}" is not a Greek capital`]
          : plain.includes(l)
            ? []
            : [`given letter "${l}" is not in the text`],
      );
    }
    case 'riddle':
      return p.decoys.flatMap((l) => (isCapital(l) ? [] : [`decoy "${l}" is not a Greek capital`]));
  }
}

function extra(kind: string, known: Set<string>, ids: string[], problems: string[]): void {
  for (const id of ids) if (!known.has(id)) problems.push(`${kind}: unknown id "${id}"`);
}

/** Apply a translation; every translatable text must be there. */
export function localizeOracle(
  oracle: Oracle,
  tr: OracleTranslation,
  locale: Locale,
): { oracle: Oracle; problems: string[] } {
  const problems: string[] = [];
  const p = `${locale}: oracle`;

  const acts = oracle.acts.map((act) => {
    const t = tr.acts[act.id];
    const where = `${p} act ${act.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return act;
    }
    if (act.finale && !t.finale) problems.push(`${where}: missing finale`);
    if (!act.finale && t.finale) problems.push(`${where}: has no finale`);
    return {
      ...act,
      title: t.title,
      intro: t.intro,
      ...(act.finale && t.finale ? { finale: { ...act.finale, ...t.finale } } : {}),
    };
  });
  extra(`${p} acts`, new Set(oracle.acts.map((a) => a.id)), Object.keys(tr.acts), problems);

  const offerings = oracle.offerings.map((o) => {
    const t = tr.offerings[o.id];
    if (!t) problems.push(`${p} offering ${o.id}: missing`);
    return t ? { ...o, ...t } : o;
  });
  extra(
    `${p} offerings`,
    new Set(oracle.offerings.map((o) => o.id)),
    Object.keys(tr.offerings),
    problems,
  );

  const tablets = oracle.tablets.map((tablet) => {
    const t = tr.tablets[tablet.id];
    const where = `${p} tablet ${tablet.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return tablet;
    }
    const puzzle = { ...tablet.puzzle, prompt: t.prompt };
    if (puzzle.type === 'transcribe') {
      // The message is in the learner's language: it is written anew, not translated word for word.
      if (!t.text) problems.push(`${where}: missing text`);
      else if (!latinToGreek(t.text))
        problems.push(`${where}: text has characters with no Greek letter`);
      else puzzle.text = t.text;
    } else if (t.text) {
      problems.push(`${where}: only transcribe tablets have a text`);
    }
    let interpret = tablet.interpret;
    if (interpret) {
      const ti = t.interpret;
      if (!ti?.answers) {
        problems.push(`${where}: interpret needs a prompt and answers`);
      } else {
        if ((ti.distractors?.length ?? 0) !== interpret.distractors.length) {
          problems.push(
            `${where}: interpret expects ${interpret.distractors.length} distractor(s), got ${ti.distractors?.length ?? 0}`,
          );
        }
        interpret = {
          ...interpret,
          prompt: ti.prompt,
          answers: ti.answers,
          distractors: ti.distractors ?? [],
        };
      }
    } else if (t.interpret) {
      problems.push(`${where}: has no interpret`);
    }
    return {
      ...tablet,
      title: t.title,
      story: t.story,
      puzzle,
      ...(interpret ? { interpret } : {}),
    };
  });
  extra(
    `${p} tablets`,
    new Set(oracle.tablets.map((t) => t.id)),
    Object.keys(tr.tablets),
    problems,
  );

  return { oracle: { acts, offerings, tablets }, problems };
}
