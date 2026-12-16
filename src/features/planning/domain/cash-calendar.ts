import type { WorkbenchProps } from '@/features/dashboard/types/workbench-types';
import { resolveRecurrenceRuleDueDate } from './business-days';
import { isRuleSkippedInMonth, occurrenceDays } from './recurrence-month-skip';
import { resolveCreditCardInvoicePeriod } from '@/features/credit-cards/domain/installment-builder';
import { invoicePeriod } from '@/features/credit-cards/domain/invoice-period';

export function cashCalendar(props: WorkbenchProps, balance: number, today: string) {
  const start = Date.parse(today);
  const days = Array.from({ length: 90 }, (_, i) => ({
    date: new Date(start + i * 86400000).toISOString().slice(0, 10),
    balance: 0,
    entries: [] as { name: string; value: number }[],
  }));
  function add(date: string, name: string, value: number) {
    const row = date < today ? days[0] : days.find((d) => d.date === date);
    if (value && row) row.entries.push({ name: (date < today ? 'Em atraso · ' : '') + name, value });
  }
  const events = props.commitments ?? [];
  for (const e of events) if (e.pending) add(e.date, e.description, e.value);
  for (const i of props.valueForecastItems ?? [])
    add(i.expectedDate.slice(0, 10), i.title, i.amountInCents * (i.type === 'INCOME' ? 1 : -1));
  for (const card of props.creditCards)
    for (const bill of card.outstanding ?? [])
      if (bill.value > 0) add(bill.date, 'Fatura ' + card.name, -bill.value);
  const months = new Set(days.map((d) => d.date.slice(0, 7)));
  for (const key of months) {
    const [year, month] = key.split('-').map(Number);
    for (const rule of props.recurrenceRules) {
      if (isRuleSkippedInMonth(rule, year, month)) continue;
      const dates = rule.anchorDate
        ? occurrenceDays(rule, year, month)
        : [
            resolveRecurrenceRuleDueDate({ ...rule, year, month, holidays: props.holidays ?? [] }).resolution
              .day,
          ];
      for (const e of events.filter((t) => t.ruleId === rule.id && t.date.startsWith(key))) {
        if (!dates.length) break;
        const day = Number(e.date.slice(-2));
        const closest = dates.reduce((a, b) => (Math.abs(day - b) < Math.abs(day - a) ? b : a));
        dates.splice(dates.indexOf(closest), 1);
      }
      for (const day of dates) {
        let date = key + '-' + String(day).padStart(2, '0');
        if (date < today) continue;
        const card = props.creditCards.find((c) => c.id === rule.creditCardId);
        if (card) {
          const period = resolveCreditCardInvoicePeriod(new Date(year, month - 1, day, 12), card.closingDay);
          date = invoicePeriod(period.year, period.month, card.closingDay, card.dueDay).dueDate;
        }
        add(
          date,
          rule.description,
          (rule.monthlyOverrides?.[key] ?? rule.amountInCents) * (rule.type === 'INCOME' ? 1 : -1),
        );
      }
    }
  }
  for (const day of days) {
    balance += day.entries.reduce((n, e) => n + e.value, 0);
    day.balance = balance;
  }
  return days;
}
