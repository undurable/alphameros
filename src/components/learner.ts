/** One LearnerClient per page, shared by all islands, plus a React hook. */
import { useEffect, useState } from 'react';
import { httpApi } from '../lib/sync/api.ts';
import { LearnerClient, type Snapshot } from '../lib/sync/client.ts';
import { IdbStorage } from '../lib/sync/idb.ts';
import { MemoryStorage } from '../lib/sync/storage.ts';

let client: LearnerClient | null = null;
let ready: Promise<Snapshot> | null = null;

export function getLearner(): { client: LearnerClient; ready: Promise<Snapshot> } {
  if (!client) {
    const storage = typeof indexedDB === 'undefined' ? new MemoryStorage() : new IdbStorage();
    client = new LearnerClient({ storage, api: httpApi });
    ready = client.init();
    // Try again to send pending events when the connection comes back.
    window.addEventListener('online', () => void client?.flush());
  }
  return { client, ready: ready as Promise<Snapshot> };
}

/** Current learner snapshot (null while loading). */
export function useLearner(): { client: LearnerClient; snapshot: Snapshot | null } {
  const { client: c, ready: r } = getLearner();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    let alive = true;
    void r.then((s) => alive && setSnapshot(s));
    const off = c.subscribe((s) => alive && setSnapshot(s));
    return () => {
      alive = false;
      off();
    };
  }, [c, r]);
  return { client: c, snapshot };
}
