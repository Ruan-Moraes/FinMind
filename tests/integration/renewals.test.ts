import { it, expect } from 'vitest';
import { prisma } from '@/shared/lib/prisma';
import { blank, currentMonth } from '@/features/planning/renewals/model';
import { persistPlan, loadPlan } from '@/features/planning/renewals/store';
import { exportUserSnapshot } from '@/features/dashboard/services/snapshot-export';
import { importUserSnapshot } from '@/features/dashboard/services/snapshot-import';
import { renewalDocs } from '@/features/ai-copilot/rag/renewal-docs';

it('isola reservas, protege contra gravação obsoleta e restaura a conta e o histórico', async () => {
  const create = () => prisma.user.create({ data: { name: 'Teste', email: crypto.randomUUID()+'@finmind.test', passwordHash:'x' } });
  const { id: userId } = await create();
  const other = await create();
  try {
    const account = await prisma.account.create({data:{ userId, name:'Reserva', initialBalanceInCents: 12345 }});
    const item = { ...blank(currentMonth()), name:'PC', price:500000, account:account.id };
    const plan = { assets:[item], budget:50000, history:[{...item, closed:currentMonth(), paid:500000, successor:'PC novo'}] };
    const version = { plan, revision:'' };
    expect(await persistPlan(other.id, version)).toBeNull();
    const first = await persistPlan(userId, version);
    expect(first).toBeTruthy();
    await persistPlan(userId, first!);
    expect(await persistPlan(userId, first!)).toBeNull();
    const { snapshot } = await exportUserSnapshot(userId);
    expect((await importUserSnapshot(userId, snapshot)).ok).toBe(true);
    const restored = (await loadPlan(userId)).plan;
    expect(restored.assets[0].account).not.toBe(account.id);
    expect(restored.history[0].account).toBe(restored.assets[0].account);
    expect((await renewalDocs(userId))[0].contentText).toContain('123,45');
    expect(await renewalDocs(other.id)).toEqual([]);
  } finally {
    await prisma.user.deleteMany({ where:{ id:{in:[userId,other.id]} } });
  }
});
