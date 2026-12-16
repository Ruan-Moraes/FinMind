import type { Prisma } from '@prisma/client';
import { prisma } from '@/shared/lib/prisma';
import { parseInputToCents } from '@/shared/lib/currency';
import {
  computeNetAccountMovementsInCents,
  recalibrateInitialBalanceInCents,
} from '@/features/credit-cards/domain/installment-builder';
import { syncUserFinancialKnowledge } from '@/features/ai-copilot/rag';

export async function createAccountForUser(
  userId: string,
  data: {
    name: string;
    type: 'CHECKING' | 'SAVINGS' | 'CASH';
    initialBalanceRaw: string;
    color: string;
  },
) {
  if (!data.name.trim()) {
    return { ok: false as const, error: 'Informe o nome da conta.' };
  }

  const initialBalanceInCents = parseInputToCents(data.initialBalanceRaw);

  const account = await prisma.account.create({
    data: {
      userId,
      name: data.name.trim(),
      type: data.type,
      initialBalanceInCents,
      color: data.color || '#10b981',
    },
  });

  return { ok: true as const, account };
}

export async function updateAccountForUser(
  userId: string,
  data: {
    id: string;
    name: string;
    type: 'CHECKING' | 'SAVINGS' | 'CASH';
    initialBalanceRaw?: string;
    targetCurrentBalanceRaw?: string;
    color: string;
  },
) {
  if (!data.name.trim()) {
    return { ok: false as const, error: 'Informe o nome da conta.' };
  }

  const existing = await prisma.account.findFirst({
    where: { id: data.id, userId },
  });

  if (!existing) {
    return { ok: false as const, error: 'Conta bancária não encontrada.' };
  }

  let initialBalanceInCents = existing.initialBalanceInCents;

  if (data.targetCurrentBalanceRaw !== undefined && data.targetCurrentBalanceRaw.trim() !== '') {
    const desiredCurrentCents = parseInputToCents(data.targetCurrentBalanceRaw);
    const txs = await prisma.transaction.findMany({
      where: {
        userId,
        status: 'COMPLETED',
        creditCardId: null,
        OR: [{ sourceAccountId: existing.id }, { destinationAccountId: existing.id }],
      },
      select: {
        type: true,
        amountInCents: true,
        sourceAccountId: true,
        destinationAccountId: true,
      },
    });

    const netMovementsInCents = computeNetAccountMovementsInCents(existing.id, txs);
    initialBalanceInCents = recalibrateInitialBalanceInCents({
      desiredCurrentBalanceInCents: desiredCurrentCents,
      netMovementsInCents,
    });
  } else if (data.initialBalanceRaw !== undefined) {
    initialBalanceInCents = parseInputToCents(data.initialBalanceRaw);
  }

  const updated = await prisma.account.update({
    where: { id: existing.id },
    data: {
      name: data.name.trim(),
      type: data.type,
      initialBalanceInCents,
      color: data.color || '#10b981',
    },
  });

  await syncUserFinancialKnowledge(userId).catch(() => {});
  return { ok: true as const, account: updated };
}

export async function archiveOrDeleteAccountForUser(userId: string, accountId: string) {
  const existing = await prisma.account.findFirst({
    where: { id: accountId, userId },
  });
  if (!existing) {
    return { ok: false as const, error: 'Conta bancária não encontrada.' };
  }

  const txCount = await prisma.transaction.count({
    where: {
      userId,
      OR: [{ sourceAccountId: accountId }, { destinationAccountId: accountId }],
    },
  });

  const linked = await prisma.recurrenceRule.count({ where: { userId, accountId } });
  const plan = await prisma.renewalPlan.findUnique({ where: { userId } });
  if (txCount > 0 || linked || plan?.payload.includes(accountId) || existing.initialBalanceInCents) {
    await prisma.$transaction([
      prisma.account.update({ where: { id: existing.id }, data: { isArchived: true } }),
      prisma.userSettings.updateMany({
        where: { userId, defaultAccountId: accountId },
        data: { defaultAccountId: null },
      }),
    ]);
    return {
      ok: true as const,
      mode: 'ARCHIVED' as const,
      message: 'A conta possui transações vinculadas e foi arquivada com segurança (RN-03).',
    };
  }

  await prisma.$transaction([
    prisma.userSettings.updateMany({
      where: { userId, defaultAccountId: accountId },
      data: { defaultAccountId: null },
    }),
    prisma.account.delete({ where: { id: existing.id } }),
  ]);

  return { ok: true as const, mode: 'DELETED' as const };
}

export async function createCreditCardForUser(
  userId: string,
  data: {
    name: string;
    brand: string;
    limitRaw: string;
    closingDay: number;
    dueDay: number;
    color: string;
  },
) {
  const limitInCents = parseInputToCents(data.limitRaw);
  if (!data.name.trim() || limitInCents <= 0) {
    return { ok: false as const, error: 'Informe nome e limite válido para o cartão.' };
  }

  const card = await prisma.creditCard.create({
    data: {
      userId,
      name: data.name.trim(),
      brand: data.brand || 'Mastercard',
      limitInCents,
      closingDay: Math.min(31, Math.max(1, Number(data.closingDay) || 25)),
      dueDay: Math.min(31, Math.max(1, Number(data.dueDay) || 5)),
      color: data.color || '#6366f1',
    },
  });

  return { ok: true as const, card };
}

export async function applyPayment(
  tx: Prisma.TransactionClient,
  userId: string,
  where: Prisma.CreditCardInvoiceWhereInput,
  accountId: string,
  amount?: number,
  expected?: number,
  date = new Date(),
) {
  const invoice = await tx.creditCardInvoice.findFirst({
    where: { ...where, creditCard: { userId } },
    include: { transactions: true, creditCard: true },
  });
  if (!invoice || invoice.status === 'PAID') throw new Error('Fatura inexistente ou já paga.');
  if (!accountId || !(await tx.account.count({ where: { id: accountId, userId, isArchived: false } })))
    throw new Error('Escolha uma conta ativa.');
  const total = invoice.transactions.reduce((n, t) => n + t.amountInCents, 0);
  const due = total - invoice.paidAmountInCents;
  const value = amount ?? due;
  if (
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > due ||
    (expected !== undefined && due !== expected)
  )
    throw new Error('Confira o saldo em aberto e o valor do pagamento.');
  const result = await tx.creditCardInvoice.updateMany({
    where: { id: invoice.id, status: invoice.status, paidAmountInCents: invoice.paidAmountInCents },
    data: {
      paidAmountInCents: { increment: value },
      ...(value === due ? { status: 'PAID', paidAt: date } : {}),
    },
  });
  if (!result.count) throw new Error('A fatura mudou. Atualize a página.');
  return { invoice, value };
}

export async function payCreditCardInvoiceForUser(
  userId: string,
  data: {
    creditCardId: string;
    month: number;
    year: number;
    sourceAccountId: string;
    amountInCents?: number;
    expectedInCents?: number;
    paymentKey: string;
  },
) {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const { creditCardId, month, year, sourceAccountId } = data;
      if (!creditCardId || !month || !year) throw new Error('Informe o cartão e o período.');
      const key = data.paymentKey;
      if (!key) throw new Error('Reabra a tela para iniciar um novo pagamento.');
      if (key) {
        if (typeof key !== 'string' || key.length > 128 || !key.trim())
          throw new Error('Identificador de pagamento inválido.');
        const prior = await tx.transaction.findUnique({
          where: { userId_paymentKey: { userId, paymentKey: key } },
        });
        if (prior) {
          if (
            prior.status !== 'COMPLETED' ||
            !prior.paymentInvoiceId ||
            prior.sourceAccountId !== sourceAccountId ||
            (data.amountInCents ?? data.expectedInCents ?? prior.amountInCents) !== prior.amountInCents ||
            !(await tx.creditCardInvoice.count({
              where: { id: prior.paymentInvoiceId, creditCardId, month, year, creditCard: { userId } },
            }))
          )
            throw new Error('Este pedido já foi usado. Confira o extrato antes de iniciar outro pagamento.');
          return {
            ok: true as const,
            paidAmountInCents: prior.amountInCents,
            paymentTransactionId: prior.id,
          };
        }
      }
      const { invoice, value } = await applyPayment(
        tx,
        userId,
        { creditCardId, month, year },
        sourceAccountId,
        data.amountInCents,
        data.expectedInCents,
      );
      const payment = await tx.transaction.create({
        data: {
          userId,
          type: 'EXPENSE',
          nature: 'VARIABLE',
          amountInCents: value,
          date: new Date(),
          description: `Pagamento Fatura ${invoice.creditCard.name} (${String(month).padStart(2, '0')}/${year})`,
          sourceAccountId,
          status: 'COMPLETED',
          tags: 'fatura,cartao',
          purpose: 'CREDIT_CARD_BILL',
          financialAction: 'CREDIT_CARD_BILL_PAYMENT',
          paymentInvoiceId: invoice.id,
          paymentKey: key,
        },
      });
      return { ok: true as const, paidAmountInCents: value, paymentTransactionId: payment.id };
    });
    await syncUserFinancialKnowledge(userId).catch(() => {});
    return result;
  } catch (error) {
    return {
      ok: false as const,
      error:
        error instanceof Error && error.name === 'Error'
          ? error.message
          : 'Não foi possível pagar a fatura. Atualize e confira o extrato.',
    };
  }
}
