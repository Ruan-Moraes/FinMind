'use client';
import { PageHeading } from '@/shared/ui/page-heading';


import * as React from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Modal } from '@/shared/ui/modal';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { AiProviderConnectorPanel } from '@/features/ai-copilot/components/ai-provider-connector-panel';
import { FinancialHealthReportsPanel } from '@/features/ai-copilot/components/financial-health-reports-panel';
import { AgentAuditLogPanel } from '@/features/ai-agent/components/agent-audit-log-panel';
import { useAiFinancialHub } from '@/features/ai-copilot/hooks/use-ai-financial-hub';



export interface SerializedAiReport {
  id: string;
  provider: string;
  connectionMode: string;
  healthScore: number;
  summary: string;
  strengths: string[];
  risks: string[];
  actionPlan: string[];
  createdAt: string;
}

export interface AiPendingDeleteState {
  title: string;
  entityName: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown> | void;
}

export interface AiFinancialHubProps {
  financialContext: {
    consolidatedBalanceInCents: number;
    staticIncomeInCents: number;
    staticExpenseInCents: number;
    freeIncomeInCents: number;
    monthIncomeInCents: number;
    monthExpenseInCents: number;
    championCategoryName: string;
    championCategoryAmountInCents: number;
    portfolioGoalTitle?: string;
    portfolioGoalTargetInCents?: number;
    portfolioGoalCurrentInCents?: number;
    portfolioGoalRemainingInCents?: number;
    portfolioGoalRecommendedMonthlyInCents?: number;
    momDiffInCents: number;
    momVariationPercent: number;
  };
  savedReports: SerializedAiReport[];

}

export function AiFinancialHub(props: AiFinancialHubProps) {
  const { wb } = useWorkbench();
  const { savedReports } = props;
  const {
    isRunningAnalysis, statusAnalysisError,
    pendingDelete, setPendingDelete, isDeleting, handleConfirmPendingDelete,
    handleGenerateStatusReport,
  } = useAiFinancialHub(props);

  if (wb.activeTab === 'providers') return (
    <div className="fm-sections"><PageHeading title="Conexões de IA" /><AiProviderConnectorPanel /></div>
  );
  if (wb.activeTab === 'audit') return (
    <div className="fm-sections"><PageHeading title="Atividade do Copiloto" /><AgentAuditLogPanel /></div>
  );
  return (
    <div className="fm-sections">
      <PageHeading title="Diagnóstico financeiro" />
      <FinancialHealthReportsPanel
        isRunningAnalysis={isRunningAnalysis}
        statusAnalysisError={statusAnalysisError}
        savedReports={savedReports}
        handleGenerateStatusReport={handleGenerateStatusReport}
        setPendingDelete={setPendingDelete}
      />
      <Modal
        isOpen={Boolean(pendingDelete)}
        onClose={() => { if (!isDeleting) setPendingDelete(null); }}
        title={pendingDelete?.title || 'Confirmar Exclusão'}
        subtitle="Por segurança, confirme antes de remover este item."
        footer={
          <>
            <Button variant="secondary" type="button" disabled={isDeleting} onClick={() => setPendingDelete(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" type="button" isLoading={isDeleting} onClick={handleConfirmPendingDelete}>
              <Trash2 className="h-4 w-4" />
              {pendingDelete?.confirmLabel || 'Confirmar Exclusão'}
            </Button>
          </>
        }
      >
        {pendingDelete && (
          <div className="flex items-start gap-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/35 p-4">
            <div className="h-10 w-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Item selecionado para exclusão
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 break-words">
                {pendingDelete.entityName}
              </p>
              <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed pt-0.5">
                {pendingDelete.description}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
