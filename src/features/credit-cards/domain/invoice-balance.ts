import type { Prisma } from '@prisma/client';

// Verificar dentro da mesma transação que move, altera ou exclui os itens.
export async function assertInvoiceCoverage(tx: Prisma.TransactionClient, ids: (string | null)[]) {
  const invoices = [...new Set(ids.filter((id): id is string => !!id))];
  if (!invoices.length) return;
  const rows = await tx.creditCardInvoice.findMany({
    where: { id: { in: invoices } },
    include: { transactions: { select: { amountInCents: true } } },
  });
  for (const row of rows) {
    const total = row.transactions.reduce((sum, line) => sum + line.amountInCents, 0);
    if (total < row.paidAmountInCents || (row.status === 'PAID' && total !== row.paidAmountInCents))
      throw new Error('A alteração deixaria a fatura incompatível com seus créditos ou pagamentos.');
  }
}
