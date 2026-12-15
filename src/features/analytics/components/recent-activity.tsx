import { ArrowRight, ReceiptText } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { formatCentsToBRL } from '@/shared/lib/currency';

export function RecentActivity() {
  const { props: { transactions }, wb } = useWorkbench();
  return <section className="border-t border-slate-200 dark:border-zinc-800 pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Últimos lançamentos</h3>
      <button type="button" className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300 text-sm font-medium min-h-9"
        onClick={() => wb.setActiveTab('transactions')}>Ver extrato <ArrowRight className="size-4" /></button>
    </div>
    {!transactions.length ? <div className="text-center py-5">
      <ReceiptText className="mx-auto size-7 text-indigo-500 dark:text-indigo-300" />
      <p className="fm-muted my-3">Nenhum lançamento neste mês.</p>
      <button type="button" onClick={() => wb.handleOpenCreateTxModal()}
        className="rounded-xl py-2.5 px-4 text-sm font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200">
        Registrar movimentação
      </button>
    </div> : <ul className="divide-y divide-slate-200 dark:divide-zinc-800">
      {transactions.slice(0, 4).map(tx => <li key={tx.id} className="py-3 flex gap-3 items-center justify-between text-sm">
        <div className="min-w-0">
          <p className="font-medium break-words">{tx.description}</p>
          <p className="text-xs mt-1 text-slate-600 dark:text-zinc-400">{new Date(tx.date).toLocaleDateString('pt-BR')}
            {' · '}{tx.type === 'TRANSFER' ? 'Transferência' : tx.categoryName || 'Sem categoria'}</p>
        </div>
        <span className={'fm-number text-right ' + (tx.type === 'INCOME' ? 'text-emerald-700 dark:text-emerald-300'
          : tx.type === 'EXPENSE' ? 'text-rose-700 dark:text-rose-300' : '')}>
          {tx.type === 'EXPENSE' ? '−' : tx.type === 'INCOME' ? '+' : ''}{formatCentsToBRL(tx.amountInCents, wb.hideValues)}
        </span>
      </li>)}
    </ul>}
  </section>;
}
