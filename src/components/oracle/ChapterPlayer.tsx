import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import { reviewsFor, sentenceOf } from '../../lib/oracle/chapters.ts';
import type { Chapter, Option, Oracle, Scene } from '../../lib/oracle/schemas.ts';
import { playComplete, playCorrect, playWrong } from '../../lib/sound.ts';
import { Icon } from '../Icon.tsx';
import { getLearner } from '../learner.ts';
import { GiftDrawing, Vase } from './drawings.tsx';

interface Props {
  locale: Locale;
  chapter: Chapter;
  oracle: Oracle;
  onClose: () => void;
  /** Read the same chapter again from the start. */
  onReplay: () => void;
}

/** Greek understood on the way into a scene: the oracle's sentence, or the learner's own answer. */
interface Understood {
  greek: string;
  means: string;
}

const bare = (word: string) => word.replace(/[.,;·]$/, '');

/**
 * One chapter of the oracle, scene by scene. After a sentence the learner
 * acts on what it says: the right choice goes on, a wrong one takes a detour
 * and comes back with the deciding word explained. An open question is
 * answered in Greek, and the answer decides the ending and its gift.
 */
export function ChapterPlayer({ locale, chapter, oracle, onClose, onReplay }: Props) {
  const t = messages(locale).oracle;
  const [sceneId, setSceneId] = useState(chapter.scenes[0]?.id ?? '');
  const [understood, setUnderstood] = useState<Understood | null>(null);
  /** The scene a detour came from. */
  const [from, setFrom] = useState<string | null>(null);
  /** Scenes with a choice already made: only the first one counts for review. */
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [lookedUp, setLookedUp] = useState<ReadonlySet<number>>(new Set());
  /** The word whose meaning is shown. */
  const [word, setWord] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const scene = chapter.scenes.find((s) => s.id === sceneId);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    // Tell screen readers and the keyboard about the new scene, but not on arrival.
    if (moved.current) heading.current?.focus({ preventScroll: true });
    moved.current = true;
  }, [sceneId]);

  if (!scene) return null;

  function go(to: string, why: Understood | null = null) {
    const next = chapter.scenes.find((s) => s.id === to);
    if (!next) return;
    setUnderstood(why);
    setLookedUp(new Set());
    setWord(null);
    setSceneId(to);
    if (next.ending) {
      playComplete();
      void getLearner().client.record([
        { itemType: 'oracle', itemId: next.ending.id, result: 'correct' },
      ]);
    }
  }

  function choose(at: Scene, option: Option) {
    if (!at.words) {
      go(option.to, option.greek ? { greek: option.greek, means: option.text } : null);
      return;
    }
    const right = option.right ?? false;
    if (!tried.has(at.id)) {
      void getLearner().client.record(reviewsFor(at, right, lookedUp));
      setTried(new Set([...tried, at.id]));
    }
    if (right) {
      playCorrect();
      go(option.to, { greek: sentenceOf(at.words), means: at.means ?? '' });
    } else {
      playWrong();
      setFrom(at.id);
      go(option.to);
    }
  }

  function goBack() {
    const origin = chapter.scenes.find((s) => s.id === from);
    if (!origin) return;
    go(origin.id);
    // The word that decides is already explained.
    setWord(origin.key ?? null);
  }

  const offering = scene.ending && oracle.offerings.find((o) => o.id === scene.ending?.offering);
  const shown = word === null ? undefined : scene.words?.[word];

  return (
    <section className="lesson oracle-chapter">
      <div className="lesson-top">
        <button type="button" className="icon-link" aria-label={t.back} onClick={onClose}>
          <Icon name="close" />
        </button>
        <p className="eyebrow">{t.chapter(chapter.number, chapter.title)}</p>
      </div>

      {scene.picture && (
        <Vase
          alt={scene.picture.alt}
          figures={scene.picture.figures}
          dark={scene.detour ?? false}
        />
      )}
      {offering && (
        <div className="gift-stage">
          <GiftDrawing name={offering.drawing} />
        </div>
      )}

      <h1 className="oracle-title" ref={heading} tabIndex={-1}>
        {scene.title}
      </h1>
      {understood && (
        <p className="understood">
          <span lang="grc" className="greek">
            {understood.greek}
          </span>
          <span>{t.quote(understood.means)}</span>
        </p>
      )}
      {scene.text.map((p, i) => (
        <p key={i}>{p}</p>
      ))}

      {scene.words && (
        <div className="oracle-stone" data-testid="oracle-sentence">
          <div lang="grc" className="oracle-words">
            {scene.words.map((w, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={word === i}
                onClick={() => {
                  setWord(i);
                  setLookedUp(new Set([...lookedUp, i]));
                }}
              >
                {w.greek}
              </button>
            ))}
          </div>
          <p className="oracle-gloss" role="status">
            {shown ? (
              <>
                <span lang="grc" className="greek">
                  {bare(shown.greek)}
                </span>
                {': '}
                {shown.gloss}
              </>
            ) : (
              t.tapWord
            )}
          </p>
        </div>
      )}

      {scene.options && (
        <div role="group" aria-label={scene.ask}>
          <h2 className="oracle-ask">{scene.ask}</h2>
          <div className="options">
            {scene.options.map((o) => (
              <button key={o.to} type="button" className="option" onClick={() => choose(scene, o)}>
                {o.greek ? (
                  <span lang="grc" className="greek oracle-answer">
                    {o.greek}
                  </span>
                ) : (
                  o.text
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      {scene.next && (
        <button type="button" className="primary block" onClick={() => go(scene.next ?? '')}>
          {t.continue}
        </button>
      )}
      {scene.detour && (
        <button type="button" className="primary block" onClick={goBack}>
          {t.goBack}
        </button>
      )}

      {offering && (
        <>
          <div className="card offering">
            <p className="small muted">{t.gift}</p>
            <p>
              <strong>{offering.name}</strong>
              {' · '}
              <span lang="grc" className="greek">
                {offering.greek}
              </span>
            </p>
            <p className="small">{offering.note}</p>
          </div>
          <button type="button" className="primary block" onClick={onClose}>
            {t.back}
          </button>
          <button type="button" className="block" onClick={onReplay}>
            {t.replay}
          </button>
        </>
      )}
    </section>
  );
}
