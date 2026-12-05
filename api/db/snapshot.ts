/**
 * Backup helper, run inside the API container by deploy/backup.sh and deploy/restore.sh.
 *
 *   node api/db/snapshot.ts <out.db>       consistent copy of DATABASE_PATH, then checked
 *   node api/db/snapshot.ts --check <db>   check a snapshot (integrity and row counts)
 *
 * Exit code 0 when the snapshot is healthy, 1 otherwise. Prints one JSON line.
 */
import Database from 'better-sqlite3';
import { checkSnapshot, writeSnapshot } from './backup.ts';

const [first, second, ...rest] = process.argv.slice(2);
let target: string | undefined;

if (first === '--check' && second && rest.length === 0) {
  target = second;
} else if (first && !first.startsWith('-') && second === undefined) {
  target = first;
  const source = new Database(process.env.DATABASE_PATH ?? './data/alphameros.db', {
    fileMustExist: true,
  });
  try {
    writeSnapshot(source, target);
  } finally {
    source.close();
  }
} else {
  console.error('usage: node api/db/snapshot.ts <out.db> | --check <db>');
  process.exit(2);
}

const report = checkSnapshot(target);
console.info(JSON.stringify({ file: target, ...report }));
process.exit(report.ok ? 0 : 1);
