/**
 * Client-side storage: a cache of learner state plus an outbox of review
 * events not yet accepted by the server. Guests use only this.
 */
import type { ItemStateOut, ReviewEventIn } from '../api-schemas/index.ts';

export type OutboxEvent = ReviewEventIn & { clientAt: number };
export type CachedItem = ItemStateOut;

export interface CachedUser {
  id: string;
  email: string;
}

export interface Meta {
  /** Last signed-in user seen on this device, if any. */
  user?: CachedUser | null;
  /** Estimated server clock minus local clock (ms), for display only. */
  serverOffset?: number;
}

export interface StorageAdapter {
  addEvents(events: OutboxEvent[]): Promise<void>;
  /** Pending events in the order they were added. */
  getOutbox(): Promise<OutboxEvent[]>;
  removeEvents(ids: readonly string[]): Promise<void>;
  getItems(): Promise<CachedItem[]>;
  /** Insert or update items; with replaceAll, drop every item not in the list. */
  putItems(items: readonly CachedItem[], replaceAll?: boolean): Promise<void>;
  getMeta<K extends keyof Meta>(key: K): Promise<Meta[K] | undefined>;
  setMeta<K extends keyof Meta>(key: K, value: Meta[K]): Promise<void>;
  /** Remove everything (sign-out, account deletion). */
  clear(): Promise<void>;
}

export const keyOf = (i: { itemType: string; itemId: string }): string =>
  `${i.itemType}:${i.itemId}`;

/** In-memory adapter: tests and browsers without IndexedDB. */
export class MemoryStorage implements StorageAdapter {
  private outbox: OutboxEvent[] = [];
  private items = new Map<string, CachedItem>();
  private meta: Meta = {};

  async addEvents(events: OutboxEvent[]): Promise<void> {
    this.outbox.push(...events);
  }
  async getOutbox(): Promise<OutboxEvent[]> {
    return [...this.outbox];
  }
  async removeEvents(ids: readonly string[]): Promise<void> {
    const drop = new Set(ids);
    this.outbox = this.outbox.filter((e) => !drop.has(e.id));
  }
  async getItems(): Promise<CachedItem[]> {
    return [...this.items.values()];
  }
  async putItems(items: readonly CachedItem[], replaceAll = false): Promise<void> {
    if (replaceAll) this.items.clear();
    for (const i of items) this.items.set(keyOf(i), i);
  }
  async getMeta<K extends keyof Meta>(key: K): Promise<Meta[K] | undefined> {
    return this.meta[key];
  }
  async setMeta<K extends keyof Meta>(key: K, value: Meta[K]): Promise<void> {
    this.meta[key] = value;
  }
  async clear(): Promise<void> {
    this.outbox = [];
    this.items.clear();
    this.meta = {};
  }
}
