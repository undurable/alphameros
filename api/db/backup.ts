/**
 * Consistent SQLite snapshots for backups (deploy/backup.sh, deploy/restore.sh).
 */
import { existsSync, rmSync } from 'node:fs';
import Database from 'better-sqlite3';

/**
 * Write a consistent, compacted copy of `source` to `outPath` with VACUUM INTO.
 * Safe while the API is writing: it reads one transaction, WAL included.
 * An existing file at `outPath` is replaced.
 */
export function writeSnapshot(source: Database.Database, outPath: string): void {
  if (existsSync(outPath)) rmSync(outPath);
  source.prepare('VACUUM INTO ?').run(outPath);
}

export interface SnapshotReport {
  ok: boolean;
  /** Result of PRAGMA integrity_check ("ok" when healthy). */
  integrity: string;
  /** Row counts of a few tables, for a quick sanity check after a restore. */
  counts: Record<string, number>;
}

const COUNTED_TABLES = ['users', 'review_events', 'learner_items'] as const;

/** Open a snapshot read-only and check it is a healthy Alphameros database. */
export function checkSnapshot(path: string): SnapshotReport {
  let db: Database.Database;
  try {
    db = new Database(path, { readonly: true, fileMustExist: true });
  } catch (error) {
    return { ok: false, integrity: (error as Error).message, counts: {} };
  }
  try {
    const rows = db.pragma('integrity_check') as { integrity_check: string }[];
    const integrity = rows.map((r) => r.integrity_check).join('; ');
    const tables = new Set(
      (
        db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
          name: string;
        }[]
      ).map((r) => r.name),
    );
    const counts: Record<string, number> = {};
    for (const table of COUNTED_TABLES) {
      if (!tables.has(table)) continue;
      counts[table] = (db.prepare(`SELECT count(*) AS n FROM "${table}"`).get() as { n: number }).n;
    }
    const complete = COUNTED_TABLES.every((t) => t in counts);
    return {
      ok: integrity === 'ok' && complete,
      integrity: complete ? integrity : `${integrity}; missing tables`,
      counts,
    };
  } catch (error) {
    return { ok: false, integrity: (error as Error).message, counts: {} };
  } finally {
    db.close();
  }
}
