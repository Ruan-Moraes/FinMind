import type { Prisma } from '@prisma/client';
import { assertInvoiceCoverage } from './invoice-balance';
import { parseInputToCents } from '@/shared/lib/currency';
export async function applyInvoiceAdjustment(
  tx: Prisma.TransactionClient,
  userId: string,
  cardId: string,
  month: number,
  year: number,
  mode: 'reverse' | 'advance' | 'charge' | 'credit',
  value: string,
) {
  const card = await tx.creditCard.findFirstOrThrow({ where: { id: cardId, userId } });
  const inv = await tx.creditCardInvoice.upsert({
    where: { creditCardId_month_year: { creditCardId: card.id, month, year } },
    create: { creditCardId: card.id, month, year },
    update: {},
    include: { transactions: true },
  });
  const total = inv.transactions.reduce((n, t) => n + t.amountInCents, 0);
  if (mode === 'reverse') {
    const debit = await tx.transaction.update({
      where: { id: value, userId, paymentInvoiceId: inv.id, status: 'COMPLETED', importBatchId: null },
      data: { status: 'REVERSED' },
    });
    if (debit.amountInCents > inv.paidAmountInCents) throw Error();
    await tx.creditCardInvoice.update({
      where: { id: inv.id },
      data: { paidAmountInCents: { decrement: debit.amountInCents }, status: 'OPEN', paidAt: null },
    });
    return debit.id;
  } else if (mode === 'advance') {
    if (inv.status === 'PAID') throw Error();
    const t = await tx.transaction.findFirstOrThrow({
      where: {
        id: value,
        userId,
        creditCardId: cardId,
        installmentGroupId: { not: null },
        invoice: {
          status: { not: 'PAID' },
          paidAmountInCents: 0,
          OR: [{ year: { gt: year } }, { year, month: { gt: month } }],
        },
      },
    });
    await tx.transaction.update({
      where: { id: t.id },
      data: { invoiceId: inv.id, date: new Date(year, month - 1, 1, 12) },
    });
    await assertInvoiceCoverage(tx, [t.invoiceId]);
    return t.id;
  } else {
    const amount = parseInputToCents(value);
    const credit = mode === 'credit';
    if (!Number.isSafeInteger(amount) || amount <= 0 || (credit && amount > total - inv.paidAmountInCents))
      throw Error();
    const adjustment = await tx.transaction.create({
      data: {
        userId,
        type: 'EXPENSE',
        nature: 'VARIABLE',
        amountInCents: credit ? -amount : amount,
        date: new Date(year, month - 1, 1, 12),
        description: credit ? 'Crédito na fatura' : 'Ajuste de débito na fatura',
        status: 'COMPLETED',
        creditCardId: card.id,
        invoiceId: inv.id,
        financialAction: 'INVOICE_ADJUSTMENT',
      },
    });
    await tx.creditCardInvoice.update({
      where: { id: inv.id },
      data:
        credit && amount === total - inv.paidAmountInCents
          ? { status: 'PAID', paidAt: new Date() }
          : { status: 'OPEN', paidAt: null },
    });
    return adjustment.id;
  }
}
