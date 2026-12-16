/**
 * Review sync: store events (append-only, idempotent) and recompute
 * derived learner state by replaying each touched item's full history.
 */
import { and, asc, eq } from 'drizzle-orm';
import { replay } from '../src/lib/decay/model.ts';
import type { ItemStateOut, ReviewEventIn, SyncResponse } from '../src/lib/api-schemas/index.ts';
import type { Db } from './db/client.ts';
import type { RecordedItemType as ItemType } from '../src/lib/content/schemas.ts';
import { learnerItems, reviewEvents } from './db/schema.ts';

/** Known item keys, e.g. "letter:alpha", "lemma:logos". */
export type Catalog = ReadonlySet<string>;

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export const itemKey = (itemType: string, itemId: string): string => `${itemType}:${itemId}`;

export function getState(db: Db, userId: string): ItemStateOut[] {
  return db
    .select({
      itemType: learnerItems.itemType,
      itemId: learnerItems.itemId,
      vitality: learnerItems.vitality,
      tau: learnerItems.tau,
      lastSeen: learnerItems.lastSeen,
      reviews: learnerItems.reviews,
      lapses: learnerItems.lapses,
    })
    .from(learnerItems)
    .where(eq(learnerItems.userId, userId))
    .orderBy(asc(learnerItems.itemType), asc(learnerItems.itemId))
    .all();
}

function recompute(db: Db | Tx, userId: string, itemType: ItemType, itemId: string): void {
  const history = db
    .select({ result: reviewEvents.result, at: reviewEvents.at })
    .from(reviewEvents)
    .where(
      and(
        eq(reviewEvents.userId, userId),
        eq(reviewEvents.itemType, itemType),
        eq(reviewEvents.itemId, itemId),
      ),
    )
    .orderBy(asc(reviewEvents.at), asc(reviewEvents.id))
    .all();
  const state = replay(history);
  if (!state) return;
  db.insert(learnerItems)
    .values({ userId, itemType, itemId, ...state })
    .onConflictDoUpdate({
      target: [learnerItems.userId, learnerItems.itemType, learnerItems.itemId],
      set: state,
    })
    .run();
}

/**
 * Store a batch of events for a user. Every event gets the server time `now`
 * (the client clock is never trusted); order inside the batch is kept by the
 * autoincrement id.
 */
export function syncEvents(
  db: Db,
  catalog: Catalog,
  userId: string,
  events: readonly ReviewEventIn[],
  now: number,
): SyncResponse {
  const accepted: string[] = [];
  const rejected: SyncResponse['rejected'] = [];

  db.transaction((tx) => {
    const touched = new Map<string, { itemType: ItemType; itemId: string }>();
    for (const e of events) {
      const key = itemKey(e.itemType, e.itemId);
      if (!catalog.has(key)) {
        rejected.push({ id: e.id, reason: 'unknown_item' });
        continue;
      }
      const inserted = tx
        .insert(reviewEvents)
        .values({
          userId,
          clientEventId: e.id,
          itemType: e.itemType,
          itemId: e.itemId,
          result: e.result,
          at: now,
          clientAt: e.clientAt ?? null,
        })
        .onConflictDoNothing()
        .run();
      accepted.push(e.id);
      if (inserted.changes > 0) touched.set(key, { itemType: e.itemType, itemId: e.itemId });
    }
    for (const { itemType, itemId } of touched.values()) {
      recompute(tx, userId, itemType, itemId);
    }
  });

  return { serverNow: now, items: getState(db, userId), accepted, rejected };
}
