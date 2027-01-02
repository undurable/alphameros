import { useEffect, useRef } from 'react';
import type { PlacedFind } from '../../lib/finds/content.ts';
import { inscribed, type FindLevels } from '../../lib/finds/state.ts';
import { buildLeaf, HEIGHT, LETTER_FONT, PhosphorScreen, WIDTH } from './phosphor.ts';

interface Props {
  find: PlacedFind;
  levels: FindLevels;
  /** Where the animation starts: what was left before the lesson. Default: nothing. */
  from?: FindLevels | undefined;
  /** What the picture shows, in words. */
  label: string;
}

const FRAME = 32;

/** The find on its dark screen. It moves only while it is in view. */
export function FindScreen({ find, levels, from, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const screen = useRef<PhosphorScreen | null>(null);
  const still = useRef(false);
  /** The latest props, for the effect that builds the screen once per find. */
  const latest = useRef({ levels, from });

  useEffect(() => {
    latest.current = { levels, from };
    screen.current?.setLevels(levels);
    if (still.current) screen.current?.still();
  }, [levels, from]);

  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext('2d');
    if (!canvas || !pen) return;
    let alive = true;
    let frame = 0;
    let last = 0;
    let view: IntersectionObserver | undefined;
    const lines = find.lines.map((line) => line.map((w) => inscribed(w.greek)));

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      if (time - last < FRAME) return;
      screen.current?.step(time, Math.min(100, time - last));
      last = time;
    };
    const start = () => {
      const cloud = alive ? buildLeaf(lines) : null;
      if (!cloud) return;
      const { levels: goal, from: first } = latest.current;
      const nothing = { letters: goal.letters.map(() => 0), body: 0 };
      screen.current = new PhosphorScreen(pen, cloud, first ?? nothing);
      screen.current.setLevels(goal);
      still.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (still.current) {
        screen.current.still();
        return;
      }
      view = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(frame);
        if (entry?.isIntersecting) frame = requestAnimationFrame(loop);
      });
      view.observe(canvas);
    };
    // The letters are drawn from the font: wait for it, or go on with the system's.
    document.fonts.load(LETTER_FONT, lines.flat().join('')).then(start, start);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      view?.disconnect();
      screen.current = null;
    };
  }, [find]);

  return <canvas ref={ref} width={WIDTH} height={HEIGHT} role="img" aria-label={label} />;
}
