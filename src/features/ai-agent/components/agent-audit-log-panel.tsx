'use client';

import * as React from 'react';
import { History, RefreshCw } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import {
  retryBatchAction,
  rollbackAgentExecutionAction,
  listAgentAuditLogsAction,
} from '@/features/ai-agent/actions/agent.actions';

type AuditRow = Awaited<ReturnType<typeof listAgentAuditLogsAction>>['logs'][number];

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  ARCHIVED: { label: 'Arquivada', tone: 'text-slate-500' },
  SUCCEEDED: { label: 'Executada', tone: 'text-emerald-600 dark:text-emerald-400' },
  FAILED: { label: 'Falhou', tone: 'text-rose-600 dark:text-rose-400' },
  CANCELLED: { label: 'Cancelada', tone: 'text-slate-500 dark:text-zinc-400' },
  ROLLED_BACK: { label: 'Desfeita', tone: 'text-amber-600 dark:text-amber-400' },
  AWAITING_CONFIRMATION: { label: 'Aguardando confirmação', tone: 'text-indigo-600 dark:text-indigo-400' },
  EXECUTING: { label: 'Executando', tone: 'text-indigo-600 dark:text-indigo-400' },
  ROLLING_BACK: { label: 'Desfazendo', tone: 'text-amber-600 dark:text-amber-400' },
  PLANNED: { label: 'Planejada', tone: 'text-slate-500 dark:text-zinc-400' },
};

export function AgentAuditLogPanel() {
  const { wb } = useWorkbench();
  const [logs, setLogs] = React.useState<AuditRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await listAgentAuditLogsAction();
    setLogs(res.logs);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <div data-agent-id="ai.panel.auditLog" className="fm-panel p-4 sm:p-6 space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <History className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5 sm:mt-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              Histórico de ações do Agente IA
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Tudo que o agente planejou, executou ou desfez em seus dados (últimas 20).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1.5 hover:underline min-h-8 py-1 shrink-0 touch-manipulation"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>
      {logs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
          {loading ? 'Carregando…' : 'Nenhuma ação do agente registrada ainda.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-zinc-800 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs">
          {logs.map((l) => {
            const st = STATUS_LABEL[l.status] || { label: l.status, tone: 'text-slate-500' };
            return (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5"
              >
                <div className="min-w-0 max-w-full">
                  <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200 break-all">
                    {l.toolName}
                  </span>
                  <span className="ml-2 text-slate-400">{l.riskLevel}</span>
                  {l.steps.map((r, i) => (
                    <p key={i} className="break-words py-1">
                      {wb.hideValues ? 'Etapa ' + (i + 1) : r.title} ·{' '}
                      {r.reverted
                        ? 'Desfeita'
                        : r.ok
                          ? 'Gravada'
                          : r.retryable
                            ? 'Falhou'
                            : 'Conferir no extrato'}
                    </p>
                  ))}
                  {['FAILED', 'SUCCEEDED'].includes(l.status) &&
                    l.steps.some((r) => r.retryable && !r.ok) &&
                    !l.steps.some((r) => r.reverted) && (
                      <button
                        className="underline min-h-9 mr-4"
                        disabled={loading}
                        onClick={async () => {
                          if (confirm('Repetir somente as etapas com falha confirmada?')) {
                            setLoading(true);
                            await retryBatchAction(l.id);
                            await load();
                          }
                        }}
                      >
                        Repetir etapas com falha
                      </button>
                    )}
                  {l.status === 'SUCCEEDED' && l.steps.some((r) => r.ok && !r.reverted) && (
                    <button
                      disabled={loading}
                      className="underline min-h-9"
                      onClick={async () => {
                        if (confirm('Desfazer as etapas gravadas?')) {
                          setLoading(true);
                          await rollbackAgentExecutionAction(l.id);
                          await load();
                        }
                      }}
                    >
                      Desfazer etapas gravadas
                    </button>
                  )}
                  {!wb.hideValues && l.errorMessage && (
                    <p className="text-rose-600 dark:text-rose-400 truncate max-w-full sm:max-w-md">
                      {l.errorMessage}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span className={`font-semibold ${st.tone}`}>
                    {l.status === 'SUCCEEDED' && l.steps.some((r) => !r.ok || r.reverted)
                      ? 'Parcial'
                      : st.label}
                  </span>
                  <time className="text-slate-400" dateTime={l.createdAt}>
                    {new Date(l.createdAt).toLocaleString('pt-BR')}
                  </time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
