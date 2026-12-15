import { z } from 'zod';

const money = z.number().int().min(0).max(100_000_000_000);
const months = z.number().int().min(1).max(600);
const rate = z.number().min(0).max(20);
const month = z.number().int().min(2000 * 12).max(2200 * 12);
const asset = z.object({
  id: z.uuid(), name: z.string().trim().min(1).max(100),
  group: z.string().trim().max(80), price: money.positive(),
  life: months, term: months, base: month, start: month,
  inflation: rate, yieldRate: rate, resale: money, maintenance: money,
  baseline: z.object({ month, saved: z.number().int().nonnegative(), deposit: z.number().int().nonnegative() }).optional(),
  saved: money, account: z.string().max(128), priority: z.boolean(),
});
export const planSchema = z.object({
  budget: money.nullable(), assets: z.array(asset).max(200),
  history: z.array(asset.extend({ closed: month, paid: money.positive(), successor: z.string().min(1).max(100) })),
}).refine(({ assets }) => {
  const ids = assets.map(a => a.id);
  const accounts = assets.map(a => a.account).filter(Boolean);
  return new Set(ids).size === ids.length && new Set(accounts).size === accounts.length;
});
export type Asset = z.infer<typeof asset>;
export type Plan = z.infer<typeof planSchema>;
export type Version = { plan: Plan; revision: string };
export type Balance = { id: string; currentBalanceInCents: number };
export const emptyPlan: Plan = { budget: null, assets: [], history: [] };

export function currentMonth(date = new Date()) {
  const br = new Date(date.getTime() - 3 * 3600000);
  return br.getUTCFullYear() * 12 + br.getUTCMonth();
}
export function label(m: number) {
  return String(m % 12 + 1).padStart(2, '0') + '/' + Math.floor(m / 12);
}
export function blank(now: number): Asset {
  return { id: crypto.randomUUID(), name: '', group: '', price: 0, life: 60, term: 60,
    start: now, base: now, inflation: 0, yieldRate: 0, resale: 0, maintenance: 0,
    saved: 0, priority: false, account: '' };
}

export function reserve(a: Asset, accounts: Balance[]) {
  if (!a.account) return a.saved;
  return Math.max(0, accounts.find(b => b.id === a.account)?.currentBalanceInCents ?? 0);
}

// End-of-month deposits. Keep the price anchored to its quote month as time passes.
export function project(a: Asset, now: number, accounts: Balance[]) {
  const due = a.start + a.term;
  const left = Math.max(0, due - now);
  const gross = Math.round(a.price * (1 + a.inflation / 100) ** ((Math.max(now, due) - a.base) / 12));
  const target = Math.max(0, gross - a.resale);
  const saved = reserve(a, accounts);
  const gap = Math.max(0, target - saved);
  const rateLog = Math.log1p(a.yieldRate / 100) / 12;
  const growth = Math.expm1(rateLog * left);
  const factor = rateLog && left ? growth / Math.expm1(rateLog) : left;
  const future = saved * (1 + growth);
  const deposit = left ? Math.max(0, Math.ceil((target - future) / factor - 1e-8)) : 0;
  const reference = a.baseline;
  const elapsed = reference ? Math.max(0, Math.min(now, due) - reference.month) : 0;
  const accrued = Math.expm1(rateLog * elapsed);
  const expected = reference ? Math.min(target, Math.round(reference.saved * (1 + accrued)
    + reference.deposit * (rateLog ? accrued / Math.expm1(rateLog) : elapsed))) : null;
  return { a, due, left, gross, target, saved, gap, future, factor, expected,
    immediate: left ? 0 : gap, monthly: deposit + a.maintenance };
}

export function simulate(plan: Plan, now: number, accounts: Balance[]) {
  const items = plan.assets.map(a => project(a, now, accounts))
    .sort((x,y) => Number(y.a.priority) - Number(x.a.priority) || x.due - y.due);
  let available = plan.budget ?? Infinity;
  const rows = items.map(item => {
    const assigned = Math.min(item.monthly, available);
    available -= assigned;
    const deposit = Math.max(0, assigned - item.a.maintenance);
    const short = Math.max(0, item.target - Math.round(item.future + deposit * item.factor));
    return { ...item, assigned, short };
  }).sort((x,y) => x.due - y.due);
  const sum = (key: 'saved'|'gap'|'monthly'|'immediate'|'target') =>
    rows.reduce((n,r) => n + r[key], 0);
  return { rows, monthly: sum('monthly'), saved: sum('saved'), gap: sum('gap'),
    immediate: sum('immediate'), target: sum('target') };
}

// A balance update measures progress. Only a new target resets the reference.
export function anchor(a: Asset, now: number, accounts: Balance[]): Asset {
  const { saved, monthly } = project(a, now, accounts);
  return { ...a, baseline: { month: now, saved, deposit: monthly - a.maintenance } };
}
