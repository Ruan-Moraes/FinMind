import { ensureFinancialSchema } from './ensure-financial-schema.mjs';
import { createClient } from '@libsql/client';

// Run only after Next builds successfully, before Vercel promotes production.
export async function ensureRenewalTable(db) {
  await db.execute('SELECT "User"."id" FROM "User" LIMIT 0');
  await db.execute(`CREATE TABLE IF NOT EXISTS "RenewalPlan" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "revision" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    CONSTRAINT "RenewalPlan_userId_fkey" FOREIGN KEY ("userId")
      REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`);
  await db.execute('SELECT r.userId, r.revision, r.payload FROM "RenewalPlan" AS r LIMIT 0');
}

if (process.env.VERCEL_ENV === 'production') {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = process.env;
  if (!url || !authToken || !/^(libsql|https):\/\//i.test(url)) {
    throw new Error('Configure o Turso de produção antes de publicar.');
  }
  const db = createClient({ url, authToken });
  try {
    await ensureRenewalTable(db);
    await ensureFinancialSchema(db);
    console.log('Tabela RenewalPlan e esquema financeiro verificados.');
  } finally {
    db.close();
  }
}
