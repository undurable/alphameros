import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { IdbStorage } from './idb.ts';
import { MemoryStorage, type OutboxEvent, type StorageAdapter } from './storage.ts';

const event = (id: string): OutboxEvent => ({
  id,
  itemType: 'letter',
  itemId: 'alpha',
  result: 'correct',
  clientAt: 1,
});
const item = (itemId: string, vitality = 1) => ({
  itemType: 'letter' as const,
  itemId,
  vitality,
  tau: 1,
  lastSeen: 1,
  reviews: 1,
  lapses: 0,
});

let n = 0;
const adapters: [string, () => StorageAdapter][] = [
  ['MemoryStorage', () => new MemoryStorage()],
  ['IdbStorage', () => new IdbStorage(`test-${n++}`)],
];

describe.each(adapters)('%s', (_name, make) => {
  it('keeps the outbox in insertion order and removes by id', async () => {
    const s = make();
    await s.addEvents([event('c'), event('a')]);
    await s.addEvents([event('b')]);
    expect((await s.getOutbox()).map((e) => e.id)).toEqual(['c', 'a', 'b']);
    await s.removeEvents(['a', 'missing']);
    expect((await s.getOutbox()).map((e) => e.id)).toEqual(['c', 'b']);
  });

  it('upserts items, or replaces them all', async () => {
    const s = make();
    await s.putItems([item('alpha'), item('beta')]);
    await s.putItems([item('alpha', 0.5)]);
    expect((await s.getItems()).map((i) => [i.itemId, i.vitality]).sort()).toEqual([
      ['alpha', 0.5],
      ['beta', 1],
    ]);
    await s.putItems([item('gamma')], true);
    expect((await s.getItems()).map((i) => i.itemId)).toEqual(['gamma']);
  });

  it('stores meta and clears everything', async () => {
    const s = make();
    await s.setMeta('user', { id: 'u', email: 'e@example.com' });
    await s.setMeta('serverOffset', 5);
    await s.addEvents([event('a')]);
    await s.putItems([item('alpha')]);
    expect(await s.getMeta('user')).toEqual({ id: 'u', email: 'e@example.com' });
    await s.clear();
    expect(await s.getMeta('user')).toBeUndefined();
    expect(await s.getOutbox()).toEqual([]);
    expect(await s.getItems()).toEqual([]);
  });
});
