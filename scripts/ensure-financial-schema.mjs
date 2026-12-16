// Somente adições compatíveis com a versão ainda em produção.
const additions = {
  Category: { parentId: 'TEXT' },
  RecurrenceRule: { anchorDate: 'TEXT' },
  Transaction: { paymentInvoiceId: 'TEXT', paymentKey: 'TEXT', forecastId: 'TEXT' },
  ValueForecastItem: { cancelled: 'BOOLEAN NOT NULL DEFAULT false' },
  BalanceTargetCheck: { actualBalanceInCents: 'INTEGER' },
};

export async function ensureFinancialSchema(db) {
  const statements = [];
  for (const [table, columns] of Object.entries(additions)) {
    const info = await db.execute(`PRAGMA table_info("${table}")`);
    if (!info.rows.length) throw new Error(`Tabela ausente no banco de produção: ${table}`);
    const existing = new Set(info.rows.map(row => row.name));
    for (const [name, type] of Object.entries(columns)) {
      if (!existing.has(name)) statements.push(`ALTER TABLE "${table}" ADD COLUMN "${name}" ${type}`);
    }
  }
  statements.push(
    'CREATE INDEX IF NOT EXISTS "Transaction_paymentInvoiceId_idx" ON "Transaction"("paymentInvoiceId")',
    'CREATE INDEX IF NOT EXISTS "Transaction_forecastId_idx" ON "Transaction"("forecastId")',
    'CREATE UNIQUE INDEX IF NOT EXISTS "Transaction_userId_paymentKey_key" ON "Transaction"("userId","paymentKey")',
  );
  await db.batch(statements, 'write');
  for (const [table, columns] of Object.entries(additions)) {
    const names = Object.keys(columns).map(name => `t."${name}"`);
    await db.execute(`SELECT ${names.join(', ')} FROM "${table}" AS t LIMIT 0`);
  }
  const indexes = await db.execute('PRAGMA index_list("Transaction")');
  if (!indexes.rows.some(i => i.name === 'Transaction_userId_paymentKey_key' && Number(i.unique) === 1))
    throw new Error('Índice de pagamentos ausente.');
}
