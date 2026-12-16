import { Modal } from '@/shared/ui/modal';
import { useState } from 'react';
import { Input, Select } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { formatCentsToBRL as brl } from '@/shared/lib/currency';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { anchor, label, reserve, simulate, type Asset, type Plan } from './model';

export type Editing = { initial: Asset; previous?: Asset };

export function Editor({ editing, plan, now, apply, cancel }: {
  editing: Editing; plan: Plan; now: number; apply: (p: Plan) => void; cancel: () => void;
}) {
  const { props: { accounts }, wb: { hideValues } } = useWorkbench();
  const { initial, previous } = editing;
  const [a, set] = useState(initial);
  const [paid, setPaid] = useState(0);
  const replan = !initial.baseline || previous || initial.price !== a.price || initial.base !== a.base
    || initial.term !== a.term || initial.yieldRate !== a.yieldRate || initial.resale !== a.resale
    || initial.inflation !== a.inflation;
  const next = { ...plan, assets: [...plan.assets.filter(b => b.id !== a.id), replan ? anchor(a, now, accounts) : a] };
  const preview = simulate(next, now, accounts);
  const row = preview.rows.find(r => r.a.id === a.id)!;
  function field(key: 'life'|'term'|'price'|'resale'|'saved'|'maintenance'|'inflation'|'yieldRate', text: string) {
    const months = key === 'life' || key === 'term';
    const rate = key === 'inflation' || key === 'yieldRate';
    const scale = months || rate ? 1 : 100;
    return <label>{text}
      <Input type="number" min={months ? 1 : key === 'price' ? 0.01 : 0}
        max={months ? 600 : rate ? 20 : 1e9} step={months ? 1 : 0.01}
        required={months || key === 'price'} defaultValue={a[key] / scale || ''}
        inputMode={months ? "numeric" : "decimal"} placeholder="0" onChange={e => set({ ...a, [key]: scale === 100 ?
          Math.round(Number(e.target.value) * scale) : Number(e.target.value),
          base: key === 'price' ? now : a.base })} />
    </label>;
  }
  return <Modal isOpen onClose={cancel} maxWidth="lg"
    title={previous ? 'Substituir ' + previous.name : initial.price ? 'Editar bem' : 'Adicionar bem'}
    footer={<div className="w-full space-y-3">
      <div aria-live="polite" className="flex justify-between items-center flex-wrap gap-1 text-sm">
        <span>Troca em {label(row.due)}</span>
        <strong className="text-indigo-700 dark:text-indigo-300 text-lg">{brl(row.monthly, hideValues)}/mês</strong>
      </div>
      <Button type="submit" form="renewal-editor" className="w-full">
        {previous ? 'Incluir novo ciclo' : 'Aplicar à simulação'}
      </Button>
    </div>}>
    {hideValues && <p className="fm-muted">Os dados que você digitar ficam visíveis neste formulário. Os saldos e as projeções continuam ocultos.</p>}
    <form id="renewal-editor" className="space-y-4 text-sm [&_label]:space-y-1 [&_label:not(.flex)]:block"
      onInvalidCapture={event => {
        const section = (event.target as HTMLElement).closest('details');
        if (section) section.open = true;
      }}
    onSubmit={e => {
      e.preventDefault();
      if (previous) next.history = [...plan.history, { ...previous, closed: now, paid,
        successor: a.name.trim(), saved: reserve(previous, accounts) }];
      apply(next);
    }}>
    <div className="grid gap-4 sm:grid-cols-2">
      <label>{previous ? 'Novo bem' : 'Bem ou componente'}
        <Input required pattern=".*\S.*" maxLength={100} placeholder="Ex. Placa de vídeo"
          value={a.name} onChange={e => set({ ...a, name: e.target.value })} />
      </label>
      {previous && <label>Valor pago na troca (R$)
        <Input type="number" min="0.01" step="0.01" max={1e9} required
          onChange={e => setPaid(Math.round(Number(e.target.value)*100))} />
      </label>}
      {field('price', 'Preço equivalente (R$) · ' + label(a.base))}
      {field('term', 'Prazo para troca (meses)')}
      {field('life', 'Vida útil estimada (meses)')}
    </div>
    <p className="text-xs text-slate-600 dark:text-zinc-400">O prazo começa em {label(a.start)}. A vida útil sugere o prazo do próximo ciclo.</p>
    {a.term > a.life && <p>O prazo supera a vida útil em {a.term - a.life} meses.</p>}
    <details className="border-t border-slate-200 dark:border-zinc-800 pt-3">
      <summary className="cursor-pointer font-medium py-1">Custos e rendimentos</summary>
      <div className="grid gap-4 sm:grid-cols-2 mt-3">
      {field('inflation', 'Alta de preços (% ao ano)')}
      {field('yieldRate', 'Rendimento líquido (% ao ano)')}
      {field('resale', 'Revenda na troca (R$)')}
      {field('maintenance', 'Manutenção por mês (R$)')}
      </div>
      <p className="text-xs mt-3">Taxas anuais de 0 a 20%. Ao editar o preço, a cotação passa para o mês atual.</p>
    </details>
    <details className="border-t border-slate-200 dark:border-zinc-800 pt-3">
      <summary className="cursor-pointer font-medium py-1">Reserva e prioridade</summary>
      <div className="grid gap-4 sm:grid-cols-2 mt-3">
      <div>Origem da reserva
        <Select aria-label="Origem da reserva" value={a.account}
          onChange={e => set({ ...a, account: e.target.value, saved: 0 })}>
          <option value="">Saldo informado</option>
          {accounts.filter(b => !b.isArchived && !plan.assets.some(x => x.id !== a.id && x.account === b.id))
            .map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
      </div>
      {a.account ? <p>Usa todo o saldo positivo da conta dedicada, inclusive transferências efetivadas.
        Registre a compra no extrato para atualizar o saldo.</p> : field('saved','Já reservado (R$)')}
      <label className="flex items-center gap-2"><input type="checkbox" checked={a.priority}
        onChange={e => set({ ...a, priority: e.target.checked })} />Priorizar este bem</label>
    </div>
    </details>
    <details className="border-t border-slate-200 dark:border-zinc-800 pt-3">
      <summary className="cursor-pointer font-medium py-1">Agrupar componentes</summary>
      <p className="my-3">Para trocar um bem por partes, use o mesmo grupo para as peças e desconte o valor delas do restante do bem.</p>
      <label>Grupo opcional
        <Input maxLength={80} placeholder="Ex. Computador" value={a.group}
          onChange={e => set({ ...a, group: e.target.value })} />
      </label>
    </details>
    {!hideValues && a.price > 0 && <div className="rounded-xl bg-slate-50 dark:bg-zinc-800 p-3 space-y-1">
      <p>Preço previsto antes da revenda · {brl(row.gross)}</p>
      <p>Todos os bens · {brl(preview.monthly)}/mês</p>
      {row.short > 0 && <p>Faltarão {brl(row.short)} na troca deste bem.</p>}
    </div>}
  </form>
  </Modal>;
}
