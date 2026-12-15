import { randomUUID } from 'node:crypto';
import { prisma } from '@/shared/lib/prisma';
import { emptyPlan, planSchema, type Version } from './model';

export async function loadPlan(userId: string): Promise<Version> {
  const row = await prisma.renewalPlan.findUnique({ where: { userId } });
  return row ? { revision: row.revision, plan: planSchema.parse(JSON.parse(row.payload)) }
    : { revision: '', plan: emptyPlan };
}

export async function persistPlan(userId: string, version: Version) {
  const plan = planSchema.parse(version.plan);
  const accounts = plan.assets.map(a => a.account).filter(Boolean);
  if (accounts.length && await prisma.account.count({
    where: { userId, id: { in: accounts } },
  }) !== accounts.length) return null;
  const revision = randomUUID();
  const data = { revision, payload: JSON.stringify(plan) };
  if (version.revision) {
    const result = await prisma.renewalPlan.updateMany({
      where: { userId, revision: version.revision }, data,
    });
    if (!result.count) return null;
  } else {
    await prisma.renewalPlan.create({ data: { userId, ...data } });
  }
  return { revision, plan };
}
