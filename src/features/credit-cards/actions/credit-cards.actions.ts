'use server';

import { assertInvoiceCoverage } from '@/features/credit-cards/domain/invoice-balance';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/shared/lib/prisma';
import { requireAuthenticatedUser } from '@/features/auth';
import { parseInputToCents } from '@/shared/lib/currency';
import {
  createCreditCardForUser,
  payCreditCardInvoiceForUser,
} from '@/features/accounts/services/account-card-mutations';

export async function createCreditCardAction(data: {
  name: string;
  brand: string;
  limitRaw: string;
  closingDay: number;
  dueDay: number;
  color: string;
}) {
  const user = await requireAuthenticatedUser();
  const result = await createCreditCardForUser(user.id, data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath('/');
  return { ok: true };
}

/**
 * RF-03: Editar Cartão de Crédito existente.
 */
export async function updateCreditCardAction(data: {
  id: string;
  name: string;
  brand: string;
  limitRaw: string;
  closingDay: number;
  dueDay: number;
  color: string;
}) {
  const user = await requireAuthenticatedUser();
  const limitInCents = parseInputToCents(data.limitRaw);

  if (!data.name.trim() || limitInCents <= 0) {
    return { ok: false, error: 'Informe nome e limite válido para o cartão.' };
  }

  await prisma.creditCard.updateMany({
    where: { id: data.id, userId: user.id },
    data: {
      name: data.name.trim(),
      brand: data.brand || 'Mastercard',
      limitInCents,
      closingDay: Math.min(31, Math.max(1, Number(data.closingDay) || 25)),
      dueDay: Math.min(31, Math.max(1, Number(data.dueDay) || 5)),
      color: data.color || '#6366f1',
    },
  });

  revalidatePath('/');
  return { ok: true };
}

export async function deleteCreditCardAction(id: string) {
  const user = await requireAuthenticatedUser();
  if (await prisma.transaction.count({ where: { userId: user.id, creditCardId: id } }))
    return { ok: false, error: 'Cartão com histórico. Preserve as faturas vinculadas.' };
  await prisma.creditCard.deleteMany({
    where: { id, userId: user.id },
  });
  revalidatePath('/');
  return { ok: true };
}

/**
 * RN-02: Pagamento de fatura de cartão de crédito debitando da conta bancária escolhida.
 */
export async function payCreditCardInvoiceAction(data: {
  creditCardId: string;
  month: number;
  year: number;
  sourceAccountId: string;
  amountInCents?: number;
  expectedInCents?: number;
  paymentKey: string;
}) {
  const user = await requireAuthenticatedUser();
  if (!data.paymentKey) return { ok: false, error: 'Reabra a fatura para confirmar o pagamento.' };
  const result = await payCreditCardInvoiceForUser(user.id, data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath('/');
  return { ok: true };
}

export async function adjustInvoice(
  cardId: string,
  month: number,
  year: number,
  mode: 'reverse' | 'credit' | 'advance' | 'charge',
  value: string,
) {
  const { id: userId } = await requireAuthenticatedUser();
  try {
    await prisma.$transaction(async (tx) => {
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
      } else {
        const amount = parseInputToCents(value);
        const credit = mode === 'credit';
        if (
          !Number.isSafeInteger(amount) ||
          amount <= 0 ||
          (credit && amount > total - inv.paidAmountInCents)
        )
          throw Error();
        await tx.transaction.create({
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
      }
    });
    revalidatePath('/');
    return true;
  } catch {
    return false;
  }
}
