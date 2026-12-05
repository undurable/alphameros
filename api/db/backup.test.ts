import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkSnapshot, writeSnapshot } from './backup.ts';
import { openDb, runMigrations, type Db } from './client.ts';

let dir: string;
let db: Db;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'alphameros-backup-'));
  db = openDb(join(dir, 'live.db'));
  runMigrations(db);
});

afterEach(() => {
  db.$client.close();
  rmSync(dir, { recursive: true, force: true });
});

function addUser(id: string): void {
  db.$client
    .prepare(
      `INSERT INTO users (id, email, email_verified, created_at, updated_at)
       VALUES (?, ?, 1, 0, 0)`,
    )
    .run(id, `${id}@example.com`);
}

describe('writeSnapshot', () => {
  it('copies data still in the WAL, without a checkpoint', () => {
    db.$client.pragma('wal_autocheckpoint = 0');
    addUser('u1');
    addUser('u2');
    const out = join(dir, 'snap.db');

    writeSnapshot(db.$client, out);

    const report = checkSnapshot(out);
    expect(report).toEqual({
      ok: true,
      integrity: 'ok',
      counts: { users: 2, review_events: 0, learner_items: 0 },
    });
  });

  it('replaces an existing file and leaves the live database usable', () => {
    const out = join(dir, 'snap.db');
    writeFileSync(out, 'old');
    addUser('u1');

    writeSnapshot(db.$client, out);
    addUser('u2');

    expect(checkSnapshot(out).counts.users).toBe(1);
    expect(db.$client.prepare('SELECT count(*) AS n FROM users').get()).toEqual({ n: 2 });
  });
});

describe('checkSnapshot', () => {
  it('rejects a missing file', () => {
    expect(checkSnapshot(join(dir, 'nope.db')).ok).toBe(false);
  });

  it('rejects a file that is not a database', () => {
    const path = join(dir, 'junk.db');
    writeFileSync(path, 'this is not sqlite '.repeat(100));
    expect(checkSnapshot(path).ok).toBe(false);
  });

  it('rejects a database without the Alphameros tables', () => {
    const other = openDb(join(dir, 'other.db'));
    other.$client.exec('CREATE TABLE t (x)');
    other.$client.close();
    const report = checkSnapshot(join(dir, 'other.db'));
    expect(report.ok).toBe(false);
    expect(report.integrity).toContain('missing tables');
  });
});
