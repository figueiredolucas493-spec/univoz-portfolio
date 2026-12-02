import { readdir, readFile } from 'node:fs/promises';
import { database } from '../server/db';

const sql = database();
try {
  const directory = new URL('../db/', import.meta.url);
  const migrations = (await readdir(directory)).filter((name) => /^\d+_.*\.sql$/.test(name)).sort();
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(9925613)`;
    await tx`CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
    for (const name of migrations) {
      if ((await tx`SELECT 1 FROM schema_migration WHERE name=${name}`).length) continue;
      await tx.unsafe(await readFile(new URL(name, directory), 'utf8'));
      await tx`INSERT INTO schema_migration (name) VALUES (${name})`;
      console.log('Migração aplicada', name);
    }
  });
} finally { await sql.end(); }
