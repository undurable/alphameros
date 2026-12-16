/** API payloads shared by the client and the server. */
import { z } from 'zod';
import { RecordedItemType as ItemType } from '../content/schemas.ts';

export const MAX_EVENTS_PER_SYNC = 500;

export const ReviewEventIn = z.object({
  /** Client-generated UUID; resending the same id is a no-op. */
  id: z.uuid(),
  itemType: ItemType,
  itemId: z.string().min(1).max(64),
  result: z.enum(['correct', 'incorrect']),
  /** Client clock (ms). Informational only. */
  clientAt: z.number().int().nonnegative().optional(),
});
export type ReviewEventIn = z.infer<typeof ReviewEventIn>;

export const SyncRequest = z.object({
  events: z.array(ReviewEventIn).max(MAX_EVENTS_PER_SYNC),
});
export type SyncRequest = z.infer<typeof SyncRequest>;

export const ItemStateOut = z.object({
  itemType: ItemType,
  itemId: z.string(),
  vitality: z.number(),
  tau: z.number(),
  lastSeen: z.number(),
  reviews: z.number().int(),
  lapses: z.number().int(),
});
export type ItemStateOut = z.infer<typeof ItemStateOut>;

export const StateResponse = z.object({
  /** Server clock at response time (ms): compute current vitality against this. */
  serverNow: z.number(),
  items: z.array(ItemStateOut),
});
export type StateResponse = z.infer<typeof StateResponse>;

export const SyncResponse = StateResponse.extend({
  /** Ids of events stored now or already stored earlier. */
  accepted: z.array(z.string()),
  /** Events that refer to unknown items; the client should drop them. */
  rejected: z.array(z.object({ id: z.string(), reason: z.string() })),
});
export type SyncResponse = z.infer<typeof SyncResponse>;

export const MeResponse = z.object({
  user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
});
export type MeResponse = z.infer<typeof MeResponse>;
