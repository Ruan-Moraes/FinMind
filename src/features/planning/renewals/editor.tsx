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
  const { props: { accounts } } = useWorkbench();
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
        placeholder="0" onChange={e => set({ ...a, [key]: scale === 100 ?
          Math.round(Number(e.target.value) * scale) : Number(e.target.value),
          base: key === 'price' ? now : a.base })} />
    </label>;
  }
  return <form className="space-y-4 text-sm p-4 rounded-xl border border-indigo-300 dark:border-indigo-800"
    onSubmit={e => {
      e.preventDefault();
      if (previous) next.history = [...plan.history, { ...previous, closed: now, paid,
        successor: a.name.trim(), saved: reserve(previous, accounts) }];
      apply(next);
    }}>
    <h3 className="font-semibold">{previous ? 'Substituir ' + previous.name : 'Planejar renovação'}</h3>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label>{previous ? 'Novo bem' : 'Bem ou componente'}
        <Input required pattern=".*\S.*" maxLength={100} placeholder="Ex. Placa de vídeo"
          value={a.name} onChange={e => set({ ...a, name: e.target.value })} />
      </label>
      <label>Grupo opcional
        <Input maxLength={80} placeholder="Ex. Computador" value={a.group}
          onChange={e => set({ ...a, group: e.target.value })} />
      </label>
      {previous && <label>Valor pago na troca (R$)
        <Input type="number" min="0.01" step="0.01" max={1e9} required
          onChange={e => setPaid(Math.round(Number(e.target.value)*100))} />
      </label>}
      {field('price', 'Preço equivalente (R$) · ' + label(a.base))}
      {field('life', 'Vida útil estimada (meses)')}
      {field('term', 'Troca em meses desde ' + label(a.start))}
      {field('inflation', 'Alta de preços (% ao ano)')}
      {field('yieldRate', 'Rendimento líquido (% ao ano)')}
      {field('resale', 'Revenda na troca (R$)')}
      {field('maintenance', 'Manutenção por mês (R$)')}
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
    <p className="text-xs text-slate-500 dark:text-zinc-400">
      Para trocar em partes, cadastre cada peça no mesmo grupo e exclua seu custo do restante do bem.
      Alterar o preço atualiza o mês da cotação. Taxas de 0 a 20% ao ano.
    </p>
    <div aria-live="polite" className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 p-3">
      <strong>{brl(row.monthly)}/mês</strong> · Troca em {label(row.due)} por {brl(row.gross)} antes da revenda
      <p>Total do plano {brl(preview.monthly)}/mês · Faltará na troca deste bem {brl(row.short)}</p>
      {a.term > a.life && <p>O prazo supera a vida útil em {a.term - a.life} meses.</p>}
    </div>
    <div className="flex flex-wrap gap-2">
      <Button type="submit">{previous ? 'Incluir novo ciclo' : 'Aplicar à simulação'}</Button>
      <Button variant="ghost" onClick={cancel}>Cancelar</Button>
    </div>
  </form>;
}
