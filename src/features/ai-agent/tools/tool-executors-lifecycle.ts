import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/shared/lib/prisma';
import { formatCentsToBRL as money } from '@/shared/lib/currency';
import { applyInvoiceAdjustment } from '@/features/credit-cards/domain/invoice-adjustment';
import { assertInvoiceCoverage } from '@/features/credit-cards/domain/invoice-balance';
import type { AgentToolExecutor } from './tool-executor-types';

type Tx = Prisma.TransactionClient;
const id = z.string().trim().min(1);
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const stale = 'Os dados mudaram. Consulte novamente antes de confirmar.';
function check(value: unknown, message = stale): asserts value {
  if (!value) throw Error(message);
}

// Confirme e desfaça somente se o mesmo conjunto de registros permanecer intacto.
function reversible<A, S>(
  schema: z.ZodType<A>,
  read: (tx: Tx, userId: string, args: A) => Promise<S>,
  plan: (state: S, args: A) => { title: string; before: string; after: string },
  apply: (tx: Tx, userId: string, state: S, args: A) => Promise<A>,
  verify: (state: S, args: A) => boolean,
  undo: (tx: Tx, userId: string, state: S, args: A) => Promise<void>,
): AgentToolExecutor {
  return {
    async preparePreview(userId, raw) {
      const args = schema.parse(raw);
      const state = await read(prisma, userId, args);
      const { title, before, after } = plan(state, args);
      return {
        title,
        summary: title + ' • ' + before + ' → ' + after,
        beforePreview: [{ label: title, value: before }],
        afterPreview: [{ label: title, value: after }],
        normalizedParams: { args, version: digest(state) },
        beforeState: state,
        postConfirmVisualSteps: [],
        reversible: true,
      };
    },
    async executeAndVerify(userId, params) {
      return prisma.$transaction(async (tx) => {
        const args = schema.parse(params.args);
        const state = await read(tx, userId, args);
        check(digest(state) === params.version);
        const { title } = plan(state, args);
        const result = await apply(tx, userId, state, args);
        const current = await read(tx, userId, result);
        check(verify(current, result), 'Falha ao verificar a operação. Alteração revertida.');
        return {
          ok: true,
          verified: true,
          summary: title + ' confirmado.',
          afterState: { args: result, version: digest(current) },
        };
      });
    },
    async rollback(userId, before, after) {
      const result = z.object({ args: schema, version: z.string() }).parse(after);
      return prisma.$transaction(async (tx) => {
        check(digest(await read(tx, userId, result.args)) === result.version);
        await undo(tx, userId, before as S, result.args);
        return { ok: true, summary: 'Alteração desfeita.' };
      });
    },
  };
}

export const archiveExecutor = reversible(
  z.strictObject({ accountId: id, archived: z.boolean() }),
  async (tx, userId, a) => ({
    account: await tx.account.findFirstOrThrow({ where: { id: a.accountId, userId } }),
    isDefault: !!(await tx.userSettings.count({ where: { userId, defaultAccountId: a.accountId } })),
  }),
  (s, a) => {
    check(!s.isDefault, 'Troque a conta padrão antes de arquivar.');
    check(s.account.isArchived !== a.archived, 'Conta já está na situação solicitada.');
    return {
      title: s.account.name,
      before: a.archived ? 'Ativa' : 'Arquivada',
      after: a.archived ? 'Arquivada' : 'Ativa',
    };
  },
  async (tx, userId, s, a) => {
    await tx.account.update({ where: { id: a.accountId, userId }, data: { isArchived: a.archived } });
    return a;
  },
  (s, a) => s.account.isArchived === a.archived,
  async (tx, userId, s, a) => {
    await tx.account.update({
      where: { id: a.accountId, userId },
      data: { isArchived: s.account.isArchived },
    });
  },
);

export const changeForecastExecutor = reversible(
  z.strictObject({
    forecastId: id,
    mode: z.enum(['link', 'unlink', 'cancel', 'reopen']),
    transactionId: id.optional(),
  }),
  async (tx, userId, a) => ({
    item: await tx.valueForecastItem.findFirstOrThrow({ where: { id: a.forecastId, userId } }),
    linked: await tx.transaction.findMany({
      where: { userId, forecastId: a.forecastId },
      select: { id: true, amountInCents: true },
      orderBy: { id: 'asc' },
    }),
    entry: a.transactionId
      ? await tx.transaction.findFirstOrThrow({ where: { id: a.transactionId, userId } })
      : null,
  }),
  ({ item, linked, entry }, a) => {
    const title = item.title;
    if (a.mode === 'cancel' || a.mode === 'reopen') {
      check(
        !entry && item.cancelled !== (a.mode === 'cancel'),
        'Confira a situação da previsão e omita o lançamento.',
      );
      return {
        title,
        before: item.cancelled ? 'Cancelada' : 'Ativa',
        after: item.cancelled ? 'Ativa' : 'Cancelada',
      };
    }
    const add = a.mode === 'link';
    const due = item.amountInCents - linked.reduce((n, t) => n + t.amountInCents, 0);
    check(
      entry &&
        (add
          ? !item.cancelled &&
            !entry.forecastId &&
            entry.type === item.type &&
            entry.status === 'COMPLETED' &&
            !entry.creditCardId &&
            !entry.paymentInvoiceId &&
            entry.amountInCents > 0 &&
            entry.amountInCents <= due
          : entry.forecastId === item.id),
      'Selecione um lançamento realizado, compatível com a previsão e o valor restante.',
    );
    return {
      title: title + ' • ' + entry.description,
      before: money(due),
      after:
        (add ? 'Vincular. Restam ' : 'Desvincular. Restam ') +
        money(due + (add ? -1 : 1) * entry.amountInCents),
    };
  },
  async (tx, userId, s, a) => {
    if (a.transactionId)
      await tx.transaction.update({
        where: { id: a.transactionId, userId },
        data: { forecastId: a.mode === 'link' ? a.forecastId : null },
      });
    else
      await tx.valueForecastItem.update({
        where: { id: a.forecastId, userId },
        data: { cancelled: a.mode === 'cancel' },
      });
    return a;
  },
  (s, a) =>
    a.transactionId
      ? s.entry?.forecastId === (a.mode === 'link' ? a.forecastId : null)
      : s.item.cancelled === (a.mode === 'cancel'),
  async (tx, userId, s, a) => {
    if (a.transactionId)
      await tx.transaction.update({
        where: { id: a.transactionId, userId },
        data: { forecastId: s.entry?.forecastId ?? null },
      });
    else
      await tx.valueForecastItem.update({
        where: { id: a.forecastId, userId },
        data: { cancelled: s.item.cancelled },
      });
  },
);

export const adjustInvoiceExecutor = reversible(
  z.strictObject({
    invoiceId: id,
    mode: z.enum(['credit', 'charge', 'reverse', 'advance']),
    amountBRL: z.number().positive().multipleOf(0.01).optional(),
    transactionId: id.optional(),
  }),
  async (tx, userId, a) => ({
    invoice: await tx.creditCardInvoice.findFirstOrThrow({
      where: { id: a.invoiceId, creditCard: { userId } },
      include: {
        creditCard: { select: { name: true } },
        transactions: { select: { id: true, amountInCents: true }, orderBy: { id: 'asc' } },
      },
    }),
    entry: a.transactionId
      ? await tx.transaction.findFirstOrThrow({
          where: { id: a.transactionId, userId },
          include: { invoice: true },
        })
      : null,
  }),
  ({ invoice: i, entry: t }, a) => {
    const due = i.transactions.reduce((n, t) => n + t.amountInCents, 0) - i.paidAmountInCents;
    const mode = a.mode;
    const monetary = mode === 'credit' || mode === 'charge';
    check(
      monetary ? !!a.amountBRL && !t : !!t && !a.amountBRL,
      'Use só o valor para crédito ou débito, ou só o ID para estorno ou antecipação.',
    );
    const amount = t?.amountInCents ?? Math.round(a.amountBRL! * 100);
    check(Number.isSafeInteger(amount) && amount > 0 && amount <= 2147483647, 'Confira o valor.');
    if (mode === 'credit') check(amount <= due, 'Crédito superior ao saldo da fatura.');
    if (mode === 'reverse')
      check(
        t?.paymentInvoiceId === i.id &&
          t.status === 'COMPLETED' &&
          !t.importBatchId &&
          amount <= i.paidAmountInCents,
        'Escolha um pagamento ativo desta fatura fora de um lote importado.',
      );
    if (mode === 'advance')
      check(
        i.status !== 'PAID' &&
          t?.creditCardId === i.creditCardId &&
          t.installmentGroupId &&
          t.invoice &&
          t.invoice.status !== 'PAID' &&
          !t.invoice.paidAmountInCents &&
          t.invoice.year * 12 + t.invoice.month > i.year * 12 + i.month,
        'Escolha parcela futura de fatura sem pagamentos do mesmo cartão.',
      );
    const label = { credit: 'Crédito', charge: 'Débito', reverse: 'Estorno', advance: 'Antecipação' }[mode];
    return {
      title:
        label +
        ' de ' +
        money(amount) +
        ' • ' +
        i.creditCard.name +
        ' ' +
        i.month +
        '/' +
        i.year +
        (t ? ' • ' + t.description : ''),
      before: money(due),
      after: money(due + (mode === 'credit' ? -amount : amount)),
    };
  },
  async (tx, userId, { invoice: i }, a) => {
    const transactionId = await applyInvoiceAdjustment(
      tx,
      userId,
      i.creditCardId,
      i.month,
      i.year,
      a.mode,
      a.transactionId ?? String(a.amountBRL),
    );
    await assertInvoiceCoverage(tx, [i.id]);
    return { ...a, transactionId };
  },
  (s, a) => (a.mode === 'reverse' ? s.entry?.status === 'REVERSED' : s.entry?.invoiceId === a.invoiceId),
  async (tx, userId, { entry: t, invoice: i }, a) => {
    check(a.transactionId);
    if (a.mode === 'reverse')
      await tx.transaction.update({
        where: { id: a.transactionId, userId, status: 'REVERSED' },
        data: { status: 'COMPLETED' },
      });
    else if (a.mode === 'advance') {
      check(
        t?.invoiceId &&
          (await tx.creditCardInvoice.count({
            where: { id: t.invoiceId, creditCard: { userId }, paidAmountInCents: 0, status: { not: 'PAID' } },
          })),
      );
      await tx.transaction.update({
        where: { id: a.transactionId, userId },
        data: { invoiceId: t.invoiceId, date: new Date(t.date) },
      });
    } else
      await tx.transaction.delete({
        where: { id: a.transactionId, userId, invoiceId: i.id, financialAction: 'INVOICE_ADJUSTMENT' },
      });
    await tx.creditCardInvoice.update({
      where: { id: i.id, creditCard: { userId } },
      data: {
        status: i.status,
        paidAt: i.paidAt ? new Date(i.paidAt) : null,
        paidAmountInCents: i.paidAmountInCents,
      },
    });
    await assertInvoiceCoverage(tx, [i.id, t?.invoiceId ?? null]);
  },
);
