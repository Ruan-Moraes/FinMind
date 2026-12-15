'use client';
import { useState } from 'react';
import { RefreshCw, Plus } from 'lucide-react';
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
  return <section aria-label="Renovação patrimonial"
    className="rounded-2xl border border-slate-200 dark:border-zinc-800 p-4 sm:p-6 space-y-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <RefreshCw className="size-5 text-emerald-500" />Renovação patrimonial
        </h2>
        <p className="text-slate-500 dark:text-zinc-400">Planeje manutenção e trocas sem alterar o saldo da carteira.</p>
      </div>
      {!editing && !wb.hideValues && <Button variant="secondary" disabled={pending}
        onClick={() => edit({ initial: blank(now) })}><Plus className="size-4" />Adicionar bem</Button>}
    </div>
    {wb.hideValues && <p>Exiba os valores para editar o plano.</p>}
    {(rows.length > 0 || draft || plan.budget !== null) && <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 tabular-nums">
        {([['Por mês', monthly], ['Já reservado', saved], ['Falta acumular', gap],
          ['Após fixos e reserva', after]] as const).map(([text,value]) =>
          <div key={text} className="rounded-xl bg-slate-50 dark:bg-zinc-900 p-3">
            <span className="text-xs">{text}</span>
            <strong className="block text-base sm:text-lg break-words">{money(value)}</strong>
          </div>)}
      </div>
      <p className="text-xs text-slate-500 dark:text-zinc-400">
        O saldo após fixos usa a renda livre das regras do mês selecionado, antes dos gastos variáveis.
        A reserva continua no patrimônio. Evite comprometer o mesmo saldo com outras metas.
      </p>
      {!wb.hideValues && <div className="flex flex-wrap gap-3 items-center">
        <label>Disponível por mês (R$)
          <Input key={version.revision} type="number" min="0" step="0.01" max={1e9}
            disabled={pending} placeholder="Sem teto" value={budgetText ?? (plan.budget === null ? '' : plan.budget / 100)}
            onChange={e => { setBudgetText(e.target.value); setDraft({ ...plan, budget: e.target.value === '' ? null :
              Math.round(Number(e.target.value)*100) }); }} />
        </label>
        {plan.budget !== null && <p className={diff < 0 ? 'text-amber-600' : 'text-emerald-600'}>
          {diff < 0 ? 'Aumente em ' + money(-diff) + '/mês ou ajuste prazos e prioridades.'
            : 'Sobra mensal de ' + money(diff)}
        </p>}
      </div>}
      {immediate > 0 && <p className="text-amber-600">Além dos aportes, faltam {money(immediate)} para trocas já vencidas ou deste mês.</p>}
      <details className="text-xs">
        <summary className="cursor-pointer font-medium">Como o dinheiro é distribuído?</summary>
        <p className="mt-2">Primeiro os bens prioritários, depois os demais, em ordem de vencimento em cada grupo.
          A manutenção mensal é separada antes de cada aporte. O restante rende a partir do fim de cada mês.
          A projeção usa taxas anuais compostas e revenda no fim do ciclo. A falta atual não desconta rendimentos futuros.
          Cada projeção mantém a distribuição atual até a troca. Revise os preços e os saldos manuais periodicamente.</p>
      </details>
    </>}
    {editing && !wb.hideValues && <Editor editing={editing} plan={plan} now={now}
      cancel={() => edit(undefined)} apply={p => { setDraft(p); edit(undefined); }} />}
    {draft && !editing && !wb.hideValues && <div className="flex flex-wrap items-center gap-2">
      <span className="text-indigo-600 dark:text-indigo-300">Simulação não salva</span>
      <Button onClick={save} isLoading={pending} disabled={(plan.budget ?? 0) < 0}>Salvar plano</Button>
      <Button variant="ghost" disabled={pending} onClick={() => { setDraft(undefined); setBudgetText(undefined); warn(''); }}>Descartar</Button>
    </div>}
    {error && <p role="alert">{error}</p>}
    {rows.map(({ a, due, monthly, target, saved, assigned, short, gap, left, expected }) =>
      <article key={a.id} className="border-t border-slate-200 dark:border-zinc-800 pt-4 space-y-2">
        <div className="flex flex-wrap justify-between gap-2">
          <div className="min-w-0 break-words">
            <h3 className="font-semibold">{a.group && a.group + ' · '}{a.name}{a.priority && ' ★'}</h3>
            <p className="text-xs">{label(due)} · {left ? left + ' meses' : 'Troca pendente'}
              {a.term > a.life && ' · Além da vida útil'}
              {a.account && ' · ' + (accounts.find(b => b.id === a.account)?.name ?? 'Conta indisponível')}</p>
          </div>
          <strong>{money(monthly)}/mês</strong>
        </div>
        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
          <div className="h-full bg-emerald-500" style={{width: wb.hideValues ? 0 :
            Math.min(100, target ? saved / target * 100 : 100) + '%'}} />
        </div>
        <p className="text-xs">Reserva de {money(saved)} para {money(target)} · Faltam {money(gap)}
          {' · '}Manutenção de {money(a.maintenance)}/mês incluída</p>
        {expected !== null && !wb.hideValues && <p className="text-xs">
          Previsto até {label(now)} · {money(expected)} · {saved >= expected ? 'Em dia' : 'Atraso de ' + money(expected - saved)}
        </p>}
        {plan.budget !== null && <p className={assigned < monthly || short ? 'text-amber-600' : 'text-emerald-600'}>
          {money(assigned)}/mês destinados · {short ? 'Faltarão ' + money(short) + ' na troca' : 'Troca coberta'}
          {assigned < a.maintenance && ' · Manutenção descoberta em ' + money(a.maintenance - assigned) + '/mês'}
        </p>}
        {!editing && !wb.hideValues && <fieldset disabled={pending} className="flex flex-wrap gap-1">
          <Button size="sm" variant="secondary" onClick={() => edit({ initial: a })}>Editar / simular</Button>
          <Button size="sm" variant="ghost" onClick={() => edit({ previous: a,
            initial: { ...a, start: now, base: now, baseline: undefined, price: 0, saved: 0, term: a.life } })}>Registrar troca</Button>
          <Button size="sm" variant="ghost" onClick={() => setDraft({ ...plan,
            assets: plan.assets.filter(b => b.id !== a.id) })}>Remover</Button>
        </fieldset>}
      </article>)}
    {plan.history.length > 0 && <details>
      <summary className="cursor-pointer font-medium">Histórico de trocas ({plan.history.length})</summary>
      {plan.history.slice().reverse().map((h,i) => <p key={i} className="mt-2 break-words">
        {label(h.closed)} · {h.group} {h.name} → {h.successor} · Compra {money(h.paid)} · Reserva {money(h.saved)}
      </p>)}
    </details>}
  </section>;
}
