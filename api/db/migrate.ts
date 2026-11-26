/** Apply pending migrations: npm run db:migrate */
import { loadEnv } from '../env.ts';
import { openDb, runMigrations } from './client.ts';

const env = loadEnv();
const db = openDb(env.DATABASE_PATH);
runMigrations(db);
db.$client.close();
console.info(`migrations applied to ${env.DATABASE_PATH}`);
