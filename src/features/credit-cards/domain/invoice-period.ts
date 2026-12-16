export function invoicePeriod(year: number, month: number, closing: number, due: number, now = new Date()) {
  function date(offset: number, day: number) {
    const first = new Date(Date.UTC(year, month - 1 + offset, 1));
    const last = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
    first.setUTCDate(Math.min(day, last));
    return first.toISOString().slice(0, 10);
  }
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const dueDate = date(due <= closing ? 1 : 0, due);
  return { dueDate, status: today > dueDate ? 'OVERDUE' : today >= date(0, closing) ? 'CLOSED' : 'OPEN' };
}
export const invoiceLabels: Record<string, string> = {
  OPEN: 'Aberta',
  CLOSED: 'Fechada',
  OVERDUE: 'Vencida',
  PAID: 'Paga',
};
