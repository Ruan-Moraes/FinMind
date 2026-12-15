'use client';
import { AssetCard, dateText, muted } from './asset-card';
import { useState } from 'react';
import { Boxes, Plus, CalendarClock, Wallet, ChevronRight } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { formatCentsToBRL as brl } from '@/shared/lib/currency';
import { blank, currentMonth, emptyPlan, label, planSchema, simulate, type Plan } from './model';
import { Editor, type Editing } from './editor';
import { saveRenewals } from './actions';

export function RenewalPanel() {
  const { props, wb } = useWorkbench();
  const [version, setVersion] = useState(props.renewals ?? { plan: emptyPlan, revision: '' });
  const [draft, setDraft] = useState<Plan>();
  const [editing, edit] = useState<Editing>();
  const [budgetText, setBudgetText] = useState<string>();
  const [pending, busy] = useState(false);
  const [error, warn] = useState('');
  const plan = draft ?? version.plan;
  const now = currentMonth();
  const { accounts, staticBaseline } = props;
  const result = simulate(plan, now, accounts);
  const { rows, monthly, saved, gap, immediate } = result;
  const diff = (plan.budget ?? monthly) - monthly;
  const after = staticBaseline.freeDiscretionaryIncomeInCents - monthly;
  const money = (n: number) => brl(n, wb.hideValues);
  async function save() {
    warn('');
    if (!planSchema.safeParse(plan).success) {
      warn('Confira os valores, os nomes e o limite de 200 bens.');
      return;
    }
    busy(true);
    try {
      const updated = await saveRenewals({ ...version, plan });
      if (!updated) warn('Plano ou conta alterados. Recarregue a página antes de editar.');
      else { setVersion(updated); setDraft(undefined); setBudgetText(undefined); }
    } catch {
      warn('Não foi possível salvar. Confira a conexão e recarregue se o plano mudou em outra aba.');
    } finally { busy(false); }
  }
  const first = rows[0];
  const add = !wb.hideValues && <Button data-agent-id="renewals.btn.create" aria-label="Adicionar bem" disabled={pending} onClick={() => edit({ initial: blank(now) })}
    className="max-sm:!px-3 !bg-indigo-600 hover:!bg-indigo-500 !text-white">
    <Plus className="size-4" /><span className={first ? "hidden sm:inline" : ""}>Adicionar bem</span>{first && <span className="sm:hidden">Novo</span>}</Button>;
  return <section aria-label="Renovação patrimonial"
    className="max-w-6xl mx-auto space-y-3 sm:space-y-5 text-sm tabular-nums">
    <div className="flex flex-wrap gap-3 items-center justify-between">
      <h2 className="text-xl sm:text-3xl font-semibold tracking-tight">Renovação de bens</h2>
      {first && add}
    </div>
    {wb.hideValues && <p>Exiba os valores para editar o plano.</p>}
    {!first ? <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 p-6 sm:p-12 text-center">
      <div className="mx-auto size-16 rounded-2xl grid place-items-center bg-indigo-100 dark:bg-indigo-400/10">
        <Boxes className="size-8 text-indigo-600 dark:text-indigo-300" /></div>
      <h3 className="mt-5 text-xl font-semibold">Qual bem você quer trocar primeiro?</h3>
      <p className={'max-w-sm mx-auto mt-2 mb-6 leading-relaxed ' + muted}>
        Informe o preço de um bem equivalente e quando quer fazer a troca. Veja quanto guardar por mês antes de decidir.</p>
      {add}
    </div> : <>
      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-3 sm:gap-4">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-indigo-700 text-white p-4 sm:p-7 flex flex-col justify-between gap-3 sm:gap-5">
          <div>
            <p className="text-indigo-100 font-medium">Quanto guardar por mês</p>
            <p className="text-3xl sm:text-4xl mt-1 font-semibold tracking-tight break-words">{money(monthly)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-white/20 pt-3 sm:pt-4">
            <div><p className="text-indigo-100 text-xs">Já reservado</p>
              <p className="font-semibold text-base sm:text-xl break-words">{money(saved)}</p></div>
            <div><p className="text-indigo-100 text-xs">Falta guardar</p>
              <p className="font-semibold text-base sm:text-xl break-words">{money(gap)}</p></div>
          </div>
        </div>
        <div className="rounded-3xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5 flex flex-col justify-center gap-2 sm:gap-3">
          {!wb.hideValues && <>
            <label className="font-medium flex flex-wrap items-center gap-2 text-xs min-[360px]:text-sm">
              <Wallet className="size-4 text-indigo-500" />Disponível por mês (R$)
              <div className="basis-24 sm:basis-36 grow min-w-0">
                <Input key={version.revision} type="number" min="0" step="0.01" max={1e9}
                  disabled={pending} placeholder="Definir valor" value={budgetText ?? (plan.budget === null ? '' : plan.budget / 100)}
                  onChange={e => { setBudgetText(e.target.value); setDraft({ ...plan,
                    budget: e.target.value === '' ? null : Math.round(Number(e.target.value)*100) }); }} />
              </div>
            </label>
            {plan.budget !== null && <p aria-live="polite" className={diff < 0 ?
              'text-amber-800 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}>
              {diff < 0 ? 'Faltam ' + money(-diff) + ' por mês. Ajuste o prazo ou priorize um bem.'
                : diff === 0 ? 'O valor cobre o aporte mensal.' : 'Sobram ' + money(diff) + ' por mês.'}
            </p>}
          </>}
          <div className="flex gap-3 items-center border-t first:border-0 first:pt-0 border-slate-200 dark:border-zinc-800 pt-3">
            <CalendarClock className="size-5 shrink-0 text-indigo-500" />
            <div className="min-w-0"><p className={'text-xs ' + muted}>{first.left ? 'Próxima troca' : 'Troca pendente'}</p>
              <p className="font-semibold break-words">{first.a.name} · {dateText(first.due)}</p></div>
          </div>
        </div>
      </div>
      {immediate > 0 && <p className="text-amber-700 dark:text-amber-300">Além do aporte mensal, faltam {money(immediate)} para trocas já vencidas ou deste mês.</p>}
    </>}
    {editing && !wb.hideValues && <Editor editing={editing} plan={plan} now={now}
      cancel={() => edit(undefined)} apply={p => { setDraft(p); edit(undefined); window.scrollTo(0, 0); }} />}
    {draft && !editing && !wb.hideValues && <div className="flex flex-wrap items-center gap-2 bg-indigo-50 dark:bg-indigo-400/10 p-3 rounded-2xl">
      <span className="text-indigo-700 dark:text-indigo-200 mr-auto">Simulação não salva</span>
      <Button onClick={save} isLoading={pending} disabled={(plan.budget ?? 0) < 0}>Salvar plano</Button>
      <Button variant="ghost" disabled={pending} onClick={() => { setDraft(undefined); setBudgetText(undefined); warn(''); }}>Descartar</Button>
    </div>}
    {error && <p role="alert">{error}</p>}
    {first && <>
      <div>
        <h3 className="text-lg font-semibold">Meus bens <span className={'text-sm font-normal ' + muted}>({rows.length})</span></h3>
        <p className={'text-xs mt-1 ' + muted}>Selecione um bem para ver detalhes ou simular.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 items-start gap-3 sm:gap-4">
        {rows.map(row => <AssetCard key={row.a.id} row={row} budget={plan.budget} edit={edit} now={now}
          pending={pending} remove={() => { setDraft({ ...plan, assets: plan.assets.filter(b => b.id !== row.a.id) }); window.scrollTo(0, 0); }} />)}
      </div>
      <details className="group">
        <summary className="flex items-center gap-2 font-medium cursor-pointer py-2">
          <ChevronRight className="size-4 group-open:rotate-90" />Como a reserva afeta meu orçamento?</summary>
        <div className={'space-y-2 leading-relaxed max-w-2xl pl-6 ' + muted}>
          <p>Após gastos fixos e reserva, restam {money(after)} no mês selecionado, antes das despesas variáveis. A reserva continua na carteira. Evite contar o mesmo saldo em outras metas.</p>
          <p>O plano atende primeiro os bens prioritários e depois os demais, por data de troca. A manutenção sai da verba de cada bem antes do aporte.</p>
          <p>Os preços e rendimentos usam taxas anuais compostas. Os aportes entram no fim do mês. A projeção mantém a distribuição atual até a troca e desconta a revenda prevista.</p>
        </div>
      </details>
    </>}
    {plan.history.length > 0 && <details>
      <summary className="cursor-pointer font-medium py-2">Histórico de trocas ({plan.history.length})</summary>
      {plan.history.slice().reverse().map((h,i) => <div key={i} className="mt-3 break-words">
        <p>{label(h.closed)} · {h.group} {h.name} → {h.successor}</p>
        <p className={muted}>Compra {money(h.paid)} · Reserva {money(h.saved)}</p>
      </div>)}
    </details>}
  </section>;
}
