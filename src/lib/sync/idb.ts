/** IndexedDB implementation of StorageAdapter (via `idb`). */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  keyOf,
  type CachedItem,
  type Meta,
  type OutboxEvent,
  type StorageAdapter,
} from './storage.ts';

interface Schema extends DBSchema {
  outbox: { key: number; value: OutboxEvent; indexes: { byId: string } };
  items: { key: string; value: CachedItem };
  meta: { key: string; value: unknown };
}

export class IdbStorage implements StorageAdapter {
  private readonly db: Promise<IDBPDatabase<Schema>>;

  constructor(name = 'alphameros') {
    this.db = openDB<Schema>(name, 1, {
      upgrade(db) {
        const outbox = db.createObjectStore('outbox', { autoIncrement: true });
        outbox.createIndex('byId', 'id', { unique: true });
        db.createObjectStore('items');
        db.createObjectStore('meta');
      },
    });
  }

  async addEvents(events: OutboxEvent[]): Promise<void> {
    const tx = (await this.db).transaction('outbox', 'readwrite');
    await Promise.all([...events.map((e) => tx.store.add(e)), tx.done]);
  }

  async getOutbox(): Promise<OutboxEvent[]> {
    return (await this.db).getAll('outbox'); // keys are autoincrement: insertion order
  }

  async removeEvents(ids: readonly string[]): Promise<void> {
    const tx = (await this.db).transaction('outbox', 'readwrite');
    const index = tx.store.index('byId');
    for (const id of ids) {
      const key = await index.getKey(id);
      if (key !== undefined) await tx.store.delete(key);
    }
    await tx.done;
  }

  async getItems(): Promise<CachedItem[]> {
    return (await this.db).getAll('items');
  }

  async putItems(items: readonly CachedItem[], replaceAll = false): Promise<void> {
    const tx = (await this.db).transaction('items', 'readwrite');
    if (replaceAll) await tx.store.clear();
    for (const i of items) await tx.store.put(i, keyOf(i));
    await tx.done;
  }

  async getMeta<K extends keyof Meta>(key: K): Promise<Meta[K] | undefined> {
    return (await (await this.db).get('meta', key)) as Meta[K] | undefined;
  }

  async setMeta<K extends keyof Meta>(key: K, value: Meta[K]): Promise<void> {
    await (await this.db).put('meta', value, key);
  }

  async clear(): Promise<void> {
    const tx = (await this.db).transaction(['outbox', 'items', 'meta'], 'readwrite');
    await Promise.all([
      tx.objectStore('outbox').clear(),
      tx.objectStore('items').clear(),
      tx.objectStore('meta').clear(),
      tx.done,
    ]);
  }
}
