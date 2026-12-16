'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDownCircle, ArrowUpCircle, Trash2 } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { PlanningActions } from './planning-actions';
import { Modal } from '@/shared/ui/modal';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input, Select } from '@/shared/ui/input';
import { formatCentsToBRL } from '@/shared/lib/currency';
import {
  formatIsoDatePtBR,
  SerializedValueForecastItem,
} from '@/features/planning/domain/value-forecast-calculator';
import {
  createValueForecastItemAction,
  deleteValueForecastItemAction,
} from '@/features/planning/actions/value-forecast.actions';

interface Props {
  items: SerializedValueForecastItem[];
  hideValues: boolean;
}

export function ValueForecastItemsSection({ items, hideValues }: Props) {
  const router = useRouter();
  const { wb } = useWorkbench();
  const { setPendingDelete } = wb;
  const [type, setType] = React.useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [title, setTitle] = React.useState('');
  const [amountRaw, setAmountRaw] = React.useState('');
  const [expectedDate, setExpectedDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const [open, setOpen] = React.useState(false);
  function resetForm() {
    setOpen(false);
    setError(null);
    setTitle('');
    setNotes('');
    setAmountRaw('');
    setExpectedDate(new Date().toISOString().slice(0, 10));
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    const res = await createValueForecastItemAction({
      type,
      title,
      amountRaw,
      expectedDate,
      notes,
    });
    setIsSaving(false);
    if (!res.ok) {
      setError(res.error || 'Não foi possível salvar a previsão.');
      return;
    }
    resetForm();
    router.refresh();
  };

  const handleRequestDelete = (item: SerializedValueForecastItem) => {
    setPendingDelete({
      title: 'Excluir Previsão de Valor',
      entityName: `${item.title} (${item.type === 'INCOME' ? '+' : '-'}${formatCentsToBRL(
        item.amountInCents,
        hideValues,
      )})`,
      description:
        'Tem certeza que deseja excluir esta previsão? O saldo projetado será recalculado imediatamente.',
      confirmLabel: 'Sim, Excluir Previsão',
      onConfirm: async () => {
        await deleteValueForecastItemAction(item.id);
        router.refresh();
        return { ok: true };
      },
    });
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Movimentações previstas</h2>
        <PlanningActions
          income={{
            id: 'forecast.btn.addIncome',
            label: 'Ganho',
            name: 'Ganho previsto',
            onClick: () => {
              setType('INCOME');
              setOpen(true);
            },
          }}
          expense={{
            id: 'forecast.btn.addExpense',
            label: 'Gasto',
            name: 'Gasto previsto',
            onClick: () => {
              setType('EXPENSE');
              setOpen(true);
            },
          }}
        />
      </div>
      <Modal
        isOpen={open}
        onClose={() => {
          if (!isSaving) resetForm();
        }}
        title="Nova previsão"
        footer={
          <>
            <Button variant="ghost" disabled={isSaving} onClick={resetForm}>
              Cancelar
            </Button>
            <Button type="submit" form="forecast-form" isLoading={isSaving}>
              {type === 'INCOME' ? 'Salvar ganho' : 'Salvar gasto'}
            </Button>
          </>
        }
      >
        <form id="forecast-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-300 block">
              Tipo de previsão
            </span>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <button
                type="button"
                aria-pressed={type === 'INCOME'}
                onClick={() => setType('INCOME')}
                className={`flex items-center justify-center gap-1.5 sm:gap-3 rounded-xl border px-2.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all touch-manipulation ${
                  type === 'INCOME'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500 shadow-sm'
                    : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:border-emerald-300 dark:hover:border-emerald-800'
                }`}
              >
                <ArrowUpCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500 shrink-0" />
                <span>Ganho</span>
              </button>
              <button
                type="button"
                aria-pressed={type === 'EXPENSE'}
                onClick={() => setType('EXPENSE')}
                className={`flex items-center justify-center gap-1.5 sm:gap-3 rounded-xl border px-2.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all touch-manipulation ${
                  type === 'EXPENSE'
                    ? 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-1 ring-rose-500 shadow-sm'
                    : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:border-rose-300 dark:hover:border-rose-800'
                }`}
              >
                <ArrowDownCircle className="h-4 w-4 sm:h-5 sm:w-5 text-rose-500 shrink-0" />
                <span>Gasto</span>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="forecast-title"
                className="text-xs font-medium text-slate-600 dark:text-zinc-300"
              >
                Descrição
              </label>
              <Input
                id="forecast-title"
                placeholder={type === 'INCOME' ? 'Ex: Freela, 13º, Bônus' : 'Ex: IPVA, Viagem, Troca de pneu'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="forecast-amount"
                className="text-xs font-medium text-slate-600 dark:text-zinc-300"
              >
                Valor previsto (R$)
              </label>
              <Input
                id="forecast-amount"
                inputMode="decimal"
                placeholder="Ex: 1.200,00"
                value={amountRaw}
                onChange={(e) => setAmountRaw(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="forecast-date"
                className="text-xs font-medium text-slate-600 dark:text-zinc-300"
              >
                Data prevista
              </label>
              <Input
                id="forecast-date"
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="forecast-notes"
                className="text-xs font-medium text-slate-600 dark:text-zinc-300"
              >
                Observação (opcional)
              </label>
              <Input
                id="forecast-notes"
                placeholder="Detalhes opcionais"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </form>
      </Modal>

      {items.length === 0 ? (
        <div className="fm-divider text-center text-xs text-slate-500 dark:text-zinc-400">
          Nenhuma previsão de ganho ou gasto cadastrada ainda.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-zinc-800">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm tabular-nums"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Badge variant={item.type === 'INCOME' ? 'income' : 'expense'}>
                  {item.type === 'INCOME' ? 'Ganho' : 'Gasto'}
                </Badge>
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-zinc-100 [overflow-wrap:anywhere]">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400 [overflow-wrap:anywhere]">
                    Previsto para {formatIsoDatePtBR(item.expectedDate)}
                    {item.notes ? ` • ${item.notes}` : ''}
                  </div>
                  <ForecastLinks item={item} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 w-full sm:w-auto min-w-0">
                <strong
                  className={
                    item.type === 'INCOME'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {item.type === 'INCOME' ? '+' : '-'}
                  {formatCentsToBRL(item.amountInCents, hideValues)}
                </strong>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRequestDelete(item)}
                  className="text-slate-600 dark:text-zinc-400 hover:text-rose-500"
                  title="Excluir previsão"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { changeForecast } from '../actions/value-forecast.actions';
function ForecastLinks({ item }: { item: SerializedValueForecastItem }) {
  const { props, wb } = useWorkbench();
  const [date, setDate] = React.useState(item.expectedDate.slice(0, 10));
  async function run(mode: Parameters<typeof changeForecast>[1], value = '') {
    if (!(await changeForecast(item.id, mode, value))) window.alert('Confira o saldo pendente e a data.');
  }
  return (
    <details className="mt-2 text-xs space-y-2">
      <summary className="cursor-pointer">
        {item.cancelled ? 'Cancelada' : item.amountInCents ? 'Gerenciar previsão' : 'Realizada'} · Realizado{' '}
        {formatCentsToBRL(item.realized ?? 0, wb.hideValues)}
      </summary>
      {!!item.amountInCents && (
        <>
          <label className="block">
            Vincular lançamento do período
            <Select value="" onChange={(e) => void run('link', e.target.value)}>
              <option value="">Selecione um valor integral ou parcial</option>
              {props.transactions
                .filter(
                  (t) =>
                    !t.forecastId &&
                    !t.creditCardId &&
                    t.type === item.type &&
                    t.status === 'COMPLETED' &&
                    t.amountInCents <= item.amountInCents &&
                    t.financialAction !== 'CREDIT_CARD_BILL_PAYMENT',
                )
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.date.slice(0, 10)} · {t.description} ·{' '}
                    {formatCentsToBRL(t.amountInCents, wb.hideValues)}
                  </option>
                ))}
            </Select>
          </label>
          <input
            className="bg-transparent"
            type="date"
            aria-label="Nova data"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <button className="mx-2 underline" onClick={() => run('postpone', date)}>
            Reagendar
          </button>
        </>
      )}
      {!!item.realized && (
        <button className="mr-2 underline" onClick={() => run('unlink')}>
          Desvincular lançamentos
        </button>
      )}
      <button className="underline" onClick={() => run('cancel')}>
        {item.cancelled ? 'Reabrir' : 'Cancelar previsão'}
      </button>
    </details>
  );
}
