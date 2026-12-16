import { prisma } from '@/shared/lib/prisma';
import type { AccountWithBalance } from '@/features/analytics';
import { computeNetAccountMovementsInCents } from '@/features/credit-cards/domain/installment-builder';
import type { BalanceTargetCheck } from '@prisma/client';

export async function remainingForecasts(userId: string) {
  const [items, totals] = await Promise.all([
    prisma.valueForecastItem.findMany({ where: { userId }, orderBy: { expectedDate: 'asc' } }),
    prisma.transaction.groupBy({
      by: ['forecastId'],
      where: { userId, forecastId: { not: null }, status: 'COMPLETED' },
      _sum: { amountInCents: true },
    }),
  ]);
  const sums = new Map(totals.map((t) => [t.forecastId, t._sum.amountInCents ?? 0]));
  return items.map((i) => {
    const realized = sums.get(i.id) ?? 0;
    return { ...i, realized, amountInCents: i.cancelled ? 0 : Math.max(0, i.amountInCents - realized) };
  });
}

export async function closeTargets(
  userId: string,
  targets: BalanceTargetCheck[],
  accounts: AccountWithBalance[],
) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const due = targets.filter(
    (t) => t.actualBalanceInCents === null && t.targetDate.toISOString().slice(0, 10) <= today,
  );
  if (!due.length) return;
  const active = accounts.filter((a) => !a.isArchived);
  const later = await prisma.transaction.findMany({
    where: { userId, status: 'COMPLETED', creditCardId: null, date: { gt: due[0].targetDate } },
    select: {
      type: true,
      sourceAccountId: true,
      destinationAccountId: true,
      amountInCents: true,
      date: true,
    },
  });
  for (const t of due) {
    const day = t.targetDate.toISOString().slice(0, 10);
    const after = later.filter(
      (x) => x.date.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) > day,
    );
    const value = active.reduce(
      (n, a) => n + a.currentBalanceInCents - computeNetAccountMovementsInCents(a.id, after),
      0,
    );
    t.actualBalanceInCents = value;
    if (day < today)
      await prisma.balanceTargetCheck.updateMany({
        where: { id: t.id, userId, actualBalanceInCents: null },
        data: { actualBalanceInCents: value },
      });
  }
}
