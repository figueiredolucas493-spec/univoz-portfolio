import postgres from 'postgres';

let connection: ReturnType<typeof postgres> | undefined;
export function database() {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
  if (!url) throw new Error('DATABASE_URL ou NETLIFY_DB_URL ausente');
  connection ??= postgres(url, { max: 4, idle_timeout: 15, connect_timeout: 8, prepare: false, onnotice: () => {} });
  return connection;
}

export type Query = ReturnType<typeof database> | postgres.TransactionSql;
