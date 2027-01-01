/**
 * Checks and translation of the oracle's content. Pure: takes data, returns
 * problems (reading the files is in load.ts).
 */
import type { Content } from '../content/load.ts';
import type { Locale } from '../i18n/locales.ts';
import type { Chapter, Oracle, OracleTranslation, Scene } from './schemas.ts';
import { chaptersInOrder, endingsOf } from './chapters.ts';

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

/** Cross-checks between the oracle and the course content. */
export function checkOracle(oracle: Oracle, content: Content): string[] {
  const problems: string[] = [];
  const endings = oracle.chapters.flatMap(endingsOf);
  const dupChecks: [string, string[]][] = [
    ['oracle chapter', oracle.chapters.map((c) => c.id)],
    ['oracle chapter number', oracle.chapters.map((c) => String(c.number))],
    ['oracle offering', oracle.offerings.map((o) => o.id)],
    ['oracle ending', endings.map((e) => e.id)],
    ['oracle offering given by', endings.map((e) => e.offering)],
  ];
  for (const [kind, ids] of dupChecks) {
    for (const id of duplicates(ids)) problems.push(`duplicate ${kind} id: ${id}`);
  }

  const given = new Set(endings.map((e) => e.offering));
  const offerings = new Set(oracle.offerings.map((o) => o.id));
  for (const id of offerings)
    if (!given.has(id)) problems.push(`oracle offering ${id}: no ending gives it`);
  for (const e of endings)
    if (!offerings.has(e.offering))
      problems.push(`oracle ending ${e.id}: unknown offering "${e.offering}"`);

  const lessons = new Map(content.lessons.map((l) => [l.id, l]));
  const known = new Set(content.lemmas.map((l) => l.id));
  // The path opens in lesson order: no chapter opens after an earlier lesson than the one before.
  let last = 0;
  for (const chapter of chaptersInOrder(oracle)) {
    const where = `oracle chapter ${chapter.id}`;
    const lesson = lessons.get(chapter.unlockAfter);
    if (!lesson) {
      problems.push(`${where}: unknown lesson "${chapter.unlockAfter}"`);
    } else {
      if (lesson.order < last)
        problems.push(`${where}: opens after lesson ${lesson.order}, before the one before it`);
      last = Math.max(last, lesson.order);
      // A chapter is read with what the course has taught: nothing from later lessons.
      const taught = new Set(
        content.lessons.filter((l) => l.order <= lesson.order).flatMap((l) => l.lemmaIds),
      );
      for (const scene of chapter.scenes) {
        const lemmas = [
          ...(scene.words ?? []).map((w) => w.lemma),
          ...(scene.options ?? []).flatMap((o) => (o.lemma ? [o.lemma] : [])),
        ];
        for (const id of new Set(lemmas)) {
          if (!known.has(id)) problems.push(`${where} / ${scene.id}: unknown lemma "${id}"`);
          else if (!taught.has(id))
            problems.push(
              `${where} / ${scene.id}: lemma "${id}" is not taught by lesson ${lesson.order}`,
            );
        }
      }
    }
    problems.push(...checkStory(chapter).map((p) => `${where}${p}`));
  }
  return problems;
}

/** Every scene is reached, and every choice leads on to an ending or back. */
function checkStory(chapter: Chapter): string[] {
  const problems: string[] = [];
  const scenes = new Map(chapter.scenes.map((s) => [s.id, s]));
  for (const id of duplicates(chapter.scenes.map((s) => s.id)))
    problems.push(`: duplicate scene id "${id}"`);
  const links = (s: Scene) => [...(s.options ?? []).map((o) => o.to), ...(s.next ? [s.next] : [])];

  for (const s of chapter.scenes) {
    const at = (p: string) => problems.push(` / ${s.id}: ${p}`);
    const ways = [s.options, s.next, s.detour, s.ending].filter((x) => x !== undefined).length;
    if (ways !== 1) at('needs exactly one of options, next, detour and ending');
    if (!s.ending && !s.picture) at('has no picture');
    if (s.options && !s.ask) at('options need a question (ask)');
    for (const to of links(s)) if (!scenes.has(to)) at(`unknown scene "${to}"`);
    if (s.next && scenes.get(s.next)?.detour) at('next leads to a detour');
    if (s.words) {
      if (!s.means || s.key === undefined) at('a sentence needs means and key');
      if ((s.key ?? 0) >= s.words.length) at('key is not one of the words');
      if (s.options?.filter((o) => o.right).length !== 1)
        at('a sentence needs exactly one right option');
    }
    for (const o of s.options ?? []) {
      const detour = scenes.get(o.to)?.detour ?? false;
      if (s.words && detour === (o.right ?? false))
        at(`option to "${o.to}": a wrong choice leads to a detour, the right one does not`);
      if (!s.words && (!o.greek || !o.lemma || o.right || detour))
        at(`option to "${o.to}": an open question takes answers in Greek, none of them wrong`);
    }
  }

  // Follow the story from the first scene; coming back to a scene on the way is a loop.
  const reached = new Set<string>();
  const visit = (id: string, path: string[]): void => {
    if (path.includes(id)) {
      problems.push(` / ${id}: the story loops`);
      return;
    }
    if (reached.has(id)) return;
    reached.add(id);
    const s = scenes.get(id);
    if (s) for (const to of links(s)) visit(to, [...path, id]);
  };
  visit(chapter.scenes[0]?.id ?? '', []);
  for (const id of scenes.keys())
    if (!reached.has(id)) problems.push(` / ${id}: no scene leads here`);
  return problems;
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

  const chapters = oracle.chapters.map((chapter) => {
    const t = tr.chapters[chapter.id];
    const where = `${p} chapter ${chapter.id}`;
    if (!t) {
      problems.push(`${where}: missing`);
      return chapter;
    }
    extra(
      `${where} scenes`,
      new Set(chapter.scenes.map((s) => s.id)),
      Object.keys(t.scenes),
      problems,
    );
    return {
      ...chapter,
      title: t.title,
      scenes: chapter.scenes.map((s) => localizeScene(s, t.scenes[s.id], where, problems)),
    };
  });
  extra(
    `${p} chapters`,
    new Set(oracle.chapters.map((c) => c.id)),
    Object.keys(tr.chapters),
    problems,
  );
  return { oracle: { offerings, chapters }, problems };
}

function localizeScene(
  scene: Scene,
  t: OracleTranslation['chapters'][string]['scenes'][string] | undefined,
  chapter: string,
  problems: string[],
): Scene {
  const where = `${chapter} / ${scene.id}`;
  if (!t) {
    problems.push(`${where}: missing`);
    return scene;
  }
  const count = (what: string, source: number, got: number) => {
    if (source !== got) problems.push(`${where}: expects ${source} ${what}, got ${got}`);
  };
  count('text(s)', scene.text.length, t.text.length);
  count('gloss(es)', scene.words?.length ?? 0, t.gloss?.length ?? 0);
  count('option(s)', scene.options?.length ?? 0, t.options?.length ?? 0);
  count('alt', scene.picture ? 1 : 0, t.alt ? 1 : 0);
  count('means', scene.means ? 1 : 0, t.means ? 1 : 0);
  count('ask', scene.ask ? 1 : 0, t.ask ? 1 : 0);
  return {
    ...scene,
    title: t.title,
    text: t.text,
    ...(scene.picture ? { picture: { ...scene.picture, alt: t.alt ?? scene.picture.alt } } : {}),
    ...(scene.words
      ? { words: scene.words.map((w, i) => ({ ...w, gloss: t.gloss?.[i] ?? w.gloss })) }
      : {}),
    ...(scene.means ? { means: t.means ?? scene.means } : {}),
    ...(scene.ask ? { ask: t.ask ?? scene.ask } : {}),
    ...(scene.options
      ? { options: scene.options.map((o, i) => ({ ...o, text: t.options?.[i] ?? o.text })) }
      : {}),
  };
}
