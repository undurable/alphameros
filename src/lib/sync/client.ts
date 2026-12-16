/**
 * Learner client: records reviews locally, keeps an outbox, and syncs with
 * the server when signed in. The server's state always wins; local state is
 * an optimistic cache (and the only state for guests).
 *
 * Guest → account merge is simply uploading the guest outbox after sign-in.
 */
import { MAX_EVENTS_PER_SYNC, type MeResponse } from '../api-schemas/index.ts';
import type { RecordedItemType as ItemType } from '../content/schemas.ts';
import { applyReview, type ReviewResult } from '../decay/model.ts';
import type { Locale } from '../i18n/locales.ts';
import type { Api } from './api.ts';
import { keyOf, type CachedItem, type OutboxEvent, type StorageAdapter } from './storage.ts';

export type User = MeResponse['user'];

export interface ReviewInput {
  itemType: ItemType;
  itemId: string;
  result: ReviewResult;
}

export interface Snapshot {
  user: User | null;
  /** Current items by "type:id". */
  items: ReadonlyMap<string, CachedItem>;
  /** Best estimate of the server clock, for computing displayed vitality. */
  now: number;
  /** Events waiting to be sent. */
  pending: number;
  /** True when the last attempt to reach the server failed. */
  offline: boolean;
}

export interface ClientDeps {
  storage: StorageAdapter;
  api: Api;
  clock?: () => number;
  uuid?: () => string;
}

export class LearnerClient {
  private readonly storage: StorageAdapter;
  private readonly api: Api;
  private readonly clock: () => number;
  private readonly uuid: () => string;
  private user: User | null = null;
  private offline = false;
  private flushing: Promise<void> | null = null;
  private listeners = new Set<(s: Snapshot) => void>();

  constructor({
    storage,
    api,
    clock = () => Date.now(),
    uuid = () => crypto.randomUUID(),
  }: ClientDeps) {
    this.storage = storage;
    this.api = api;
    this.clock = clock;
    this.uuid = uuid;
  }

  subscribe(fn: (s: Snapshot) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private async emit(): Promise<void> {
    const s = await this.snapshot();
    for (const fn of this.listeners) fn(s);
  }

  async snapshot(): Promise<Snapshot> {
    const [items, outbox, offset] = await Promise.all([
      this.storage.getItems(),
      this.storage.getOutbox(),
      this.storage.getMeta('serverOffset'),
    ]);
    return {
      user: this.user,
      items: new Map(items.map((i) => [keyOf(i), i])),
      now: this.clock() + (this.user ? (offset ?? 0) : 0),
      pending: outbox.length,
      offline: this.offline,
    };
  }

  /** Find out who is signed in, then upload pending events and refresh state. */
  async init(): Promise<Snapshot> {
    try {
      this.user = await this.api.me();
      this.offline = false;
    } catch {
      // Network down: keep working from the cache.
      this.offline = true;
      const cached = await this.storage.getMeta('user');
      this.user = cached ? { ...cached, name: '' } : null;
      await this.emit();
      return this.snapshot();
    }

    const previous = await this.storage.getMeta('user');
    if (this.user && previous && previous.id !== this.user.id) {
      // A different account on this device: drop the other account's cache
      // (its outbox was flushed at sign-out).
      await this.storage.putItems([], true);
    }
    await this.storage.setMeta('user', this.user && { id: this.user.id, email: this.user.email });

    if (this.user) {
      await this.flush();
      if ((await this.storage.getOutbox()).length === 0 && !this.offline) await this.refresh();
    }
    await this.emit();
    return this.snapshot();
  }

  /** Record review results: applied locally at once, sent to the server when signed in. */
  async record(reviews: readonly ReviewInput[]): Promise<void> {
    if (!reviews.length) return;
    const now = this.clock();
    const events: OutboxEvent[] = reviews.map((r) => ({ id: this.uuid(), clientAt: now, ...r }));
    await this.storage.addEvents(events);

    // Optimistic local update (local clock; display only).
    const items = new Map((await this.storage.getItems()).map((i) => [keyOf(i), i]));
    const offset = this.user ? ((await this.storage.getMeta('serverOffset')) ?? 0) : 0;
    for (const r of reviews) {
      const key = keyOf(r);
      const prev = items.get(key) ?? null;
      const next = applyReview(prev, { result: r.result, at: now + offset });
      items.set(key, { itemType: r.itemType, itemId: r.itemId, ...next });
    }
    await this.storage.putItems([...items.values()]);
    await this.emit();

    if (this.user) await this.flush();
  }

  /** Upload the outbox in batches. Safe to call concurrently. */
  flush(): Promise<void> {
    if (!this.user) return Promise.resolve();
    this.flushing ??= this.doFlush().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  private async doFlush(): Promise<void> {
    for (;;) {
      const outbox = await this.storage.getOutbox();
      if (!outbox.length) return;
      const batch = outbox.slice(0, MAX_EVENTS_PER_SYNC);
      try {
        const res = await this.api.sync({
          events: batch.map(({ id, itemType, itemId, result, clientAt }) => ({
            id,
            itemType,
            itemId,
            result,
            clientAt,
          })),
        });
        this.offline = false;
        await this.storage.removeEvents([...res.accepted, ...res.rejected.map((r) => r.id)]);
        await this.storage.putItems(res.items, true);
        await this.storage.setMeta('serverOffset', res.serverNow - this.clock());
        await this.emit();
      } catch {
        this.offline = true;
        await this.emit();
        return; // retry on the next record() or init()
      }
    }
  }

  /** Replace the cache with the server's state. */
  async refresh(): Promise<void> {
    if (!this.user) return;
    try {
      const res = await this.api.state();
      await this.storage.putItems(res.items, true);
      await this.storage.setMeta('serverOffset', res.serverNow - this.clock());
      this.offline = false;
    } catch {
      this.offline = true;
    }
    await this.emit();
  }

  async requestMagicLink(email: string, locale: Locale): Promise<void> {
    await this.api.requestMagicLink(email, locale);
  }

  /** Send what is pending, sign out, and wipe this device's copy. */
  async signOut(): Promise<void> {
    await this.flush();
    await this.api.signOut();
    this.user = null;
    await this.storage.clear();
    await this.emit();
  }

  /** Delete the account on the server, then wipe this device's copy. */
  async deleteAccount(): Promise<void> {
    await this.api.deleteAccount();
    this.user = null;
    await this.storage.clear();
    await this.emit();
  }
}
