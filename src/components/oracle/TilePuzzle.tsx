import { useEffect, useState } from 'react';
import type { Messages } from '../../lib/i18n/messages.ts';
import { checkBoard, type TileBoard } from '../../lib/oracle/puzzles.ts';
import { playCorrect, playWrong } from '../../lib/sound.ts';

interface Props {
  board: TileBoard;
  t: Messages['oracle'];
  onSolved: () => void;
}

/**
 * Tiles into slots: a riddle's answer letter by letter, or an act's answer
 * from its fragments. Tap a tile to place it in the next empty space; tap a
 * placed tile to take it back.
 */
export function TilePuzzle({ board, t, onSolved }: Props) {
  const size = board.groups.reduce((a, b) => a + b, 0);
  /** For each slot, the index of the tile placed there. */
  const [slots, setSlots] = useState<(number | null)[]>(() =>
    Array<number | null>(size).fill(null),
  );
  const placed = new Set(slots.filter((s): s is number => s !== null));
  const complete = slots.every((s) => s !== null);
  const text = slots.map((s) => (s === null ? '' : (board.tiles[s] ?? '')));
  const solved = complete && checkBoard(board, text);

  useEffect(() => {
    if (!complete) return;
    if (solved) playCorrect();
    else playWrong();
  }, [complete, solved]);

  function place(tile: number) {
    const i = slots.indexOf(null);
    if (i < 0) return;
    setSlots(slots.map((s, j) => (j === i ? tile : s)));
  }

  /** Put the first `n` tiles of the answer in place, keeping the learner's other tiles out of the way. */
  function hint() {
    const answer =
      board.groups.length === size ? board.answer : board.answer.flatMap((w) => Array.from(w));
    const right = slots.findIndex((s, i) => s === null || board.tiles[s] !== answer[i]);
    if (right < 0) return;
    const keep = slots.slice(0, right) as number[];
    const tile = board.tiles.findIndex((x, k) => x === answer[right] && !keep.includes(k));
    setSlots([...keep, tile, ...Array<null>(size - right - 1).fill(null)]);
  }

  let at = 0;
  return (
    <div className="oracle-puzzle">
      <div className="tile-answer" role="group" aria-label={t.tiles.answer}>
        {board.groups.map((n, g) => {
          const start = at;
          at += n;
          return (
            <span key={g} className="tile-word">
              {slots.slice(start, start + n).map((s, k) => {
                const i = start + k;
                const tile = s === null ? null : (board.tiles[s] ?? '');
                return (
                  <button
                    key={i}
                    type="button"
                    lang="grc"
                    className={`tile slot${tile ? '' : ' empty'}`}
                    aria-label={tile ? t.tiles.placed(i + 1, tile) : t.tiles.slot(i + 1)}
                    disabled={!tile || solved}
                    onClick={() => setSlots(slots.map((x, j) => (j === i ? null : x)))}
                  >
                    {tile ?? ''}
                  </button>
                );
              })}
            </span>
          );
        })}
      </div>
      <div className="tile-pool" role="group" aria-label={t.tiles.tiles}>
        {board.tiles.map((tile, k) => (
          <button
            key={k}
            type="button"
            lang="grc"
            className="tile"
            disabled={placed.has(k) || complete}
            onClick={() => place(k)}
          >
            {tile}
          </button>
        ))}
      </div>
      <p className="status-line" role="status">
        {complete && !solved ? t.notYet : ''}
      </p>
      <div className="actions">
        {solved ? (
          <button type="button" className="primary" autoFocus onClick={onSolved}>
            {t.continue}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={placed.size === 0}
              onClick={() => setSlots(slots.map(() => null))}
            >
              {t.tiles.reset}
            </button>
            <button type="button" onClick={hint}>
              {t.tiles.hint}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
