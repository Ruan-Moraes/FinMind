'use client';
import { useState } from 'react';
import { Input, Select } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import type { CreditCardWithSummary } from '@/features/analytics';
import { formatCentsToBRL } from '@/shared/lib/currency';
import { adjustInvoice } from '../actions/credit-cards.actions';

export function InvoiceStatement({ card }: { card: CreditCardWithSummary }) {
  const { props, wb } = useWorkbench();
  const [choice, pick] = useState('');
  const [amount, set] = useState('');
  const [busy, lock] = useState(false);
  const [message, report] = useState('');
  const money = (n: number) => formatCentsToBRL(n, wb.hideValues);
  const remaining = card.currentInvoiceStatus === 'PAID' ? 0 : card.currentInvoiceInCents;
  const next = card.future?.find((t) => t.id === choice);
  async function run(mode: Parameters<typeof adjustInvoice>[3], value: string) {
    if (
      busy ||
      !confirm('Confirmar alteração da fatura de ' + props.selectedMonth + '/' + props.selectedYear + '?')
    )
      return;
    lock(true);
    try {
      const ok = await adjustInvoice(card.id, props.selectedMonth, props.selectedYear, mode, value);
      report(ok ? 'Fatura atualizada.' : 'Confira o valor e a situação da fatura.');
      if (ok) {
        pick('');
        set('');
      }
    } finally {
      lock(false);
    }
  }
  return (
    <details className="text-sm space-y-3 border-t pt-3">
      <summary className="cursor-pointer font-semibold">
        Extrato e ajustes · {card.dueDate?.split('-').reverse().join('/')}
      </summary>
      <p>
        Pago {money(card.paid ?? 0)} · Em aberto {money(remaining)}
      </p>
      {card.lines?.map((t) => (
        <div key={t.id} className="flex flex-wrap justify-between gap-2 text-xs">
          <span className="break-all">
            {t.date.slice(5).split('-').reverse().join('/')} · {t.description}
          </span>
          <strong>{money(t.value)}</strong>
          {t.kind === 'payment' && (
            <button disabled={busy} className="underline" onClick={() => run('reverse', t.id)}>
              Estornar pagamento
            </button>
          )}
        </div>
      ))}
      <Input
        aria-label="Valor do ajuste"
        inputMode="decimal"
        placeholder="Valor do ajuste"
        value={amount}
        onChange={(e) => set(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {remaining > 0 && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy || !amount}
            onClick={() => run('credit', amount)}
          >
            Aplicar crédito
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !amount}
          onClick={() => run('charge', amount)}
        >
          {card.currentInvoiceStatus === 'PAID' ? 'Reabrir com débito' : 'Adicionar débito'}
        </Button>
      </div>
      {!!card.future?.length && card.currentInvoiceStatus !== 'PAID' && (
        <>
          <Select value={choice} onChange={(e) => pick(e.target.value)}>
            <option value="">Simular antecipação</option>
            {card.future.map((t) => (
              <option key={t.id} value={t.id}>
                {t.period} · {t.description} · {money(t.value)}
              </option>
            ))}
          </Select>
          {next && (
            <>
              <p>Novo saldo da fatura {money(remaining + next.value)}</p>
              <Button disabled={busy} size="sm" onClick={() => run('advance', choice)}>
                Antecipar parcela
              </Button>
            </>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
