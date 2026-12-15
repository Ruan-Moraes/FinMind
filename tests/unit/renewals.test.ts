import { expect, it } from 'vitest';
import { anchor, blank, project, simulate, planSchema } from '@/features/planning/renewals/model';

const now = 2026 * 12 + 11;
const asset = (price: number, term = 60) => ({
  ...blank(now), name: 'Bem', price, term, inflation: 5,
});

it('arredonda cada aporte para cima e mantém a cotação no mês original', () => {
  const assets = [asset(1000000), asset(800000), asset(400000, 48)];
  const result = simulate({ assets, budget: 50000, history: [] }, now, []);
  expect(result.monthly).toBe(48420);
  expect(result.rows.map(r => r.monthly)).toEqual([10130, 21272, 17018]);
  expect(result.rows.every(r => !r.short)).toBe(true);
  expect(project(assets[0], now + 12, []).target).toBe(1276282);
});

it('preserva a prioridade, separa manutenção e destaca vencimentos sem parcelar atrasos', () => {
  const a = { ...asset(12000,12), inflation: 0, maintenance: 500 };
  const b = { ...a, id: crypto.randomUUID(), priority: true, term: 24 };
  const plan = { assets: [a,b], budget: 1200, history: [] };
  const result = simulate(plan, now, []);
  expect(result.rows.map(r => r.assigned)).toEqual([200,1000]);
  expect(result.rows[0].short).toBe(12000);
  expect(simulate(plan, now+12, []).immediate).toBe(12000);
});

it('usa o saldo efetivo uma vez e remunera saldo e aportes no fim de cada mês', () => {
  const a = { ...asset(200000,12), account: 'a', saved: 99999, resale: 10000, yieldRate: 12 };
  const row = project(a, now, [{ id:'a', currentBalanceInCents: 100000 }]);
  expect(row.saved).toBe(100000);
  expect(row.target).toBe(200000);
  expect(row.future).toBeCloseTo(112000);
  expect(row.future + row.factor * row.monthly).toBeGreaterThanOrEqual(row.target);
  expect(row.future + row.factor * (row.monthly-1)).toBeLessThan(row.target);
  expect(planSchema.safeParse({ budget:null, history:[], assets:[a,{...a,id:crypto.randomUUID()}] }).success).toBe(false);
  expect(project({ ...a, resale: 300000 }, now, []).monthly).toBe(0);
});

it('compara o acumulado ao plano inicial mesmo quando o aporte necessário aumenta', () => {
  const a = anchor({ ...asset(12000, 12), inflation: 0 }, now, []);
  const row = project({ ...a, saved: 1000 }, now + 3, []);
  expect(row.expected).toBe(3000);
  expect(row.monthly).toBe(1223);
});
