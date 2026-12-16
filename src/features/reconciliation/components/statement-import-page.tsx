'use client';

import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { useAiProviders } from '@/features/ai-copilot/context/ai-providers-context';
import { PageHeading } from '@/shared/ui/page-heading';
import { Button } from '@/shared/ui/button';
import { StatementReconciliationWorkbench } from './statement-reconciliation-workbench';

export function StatementImportPage() {
  const { props, wb } = useWorkbench();
  const { state } = useAiProviders();
  return (
    <section data-agent-id="ai.panel.reconciliation" className="fm-sections">
      <PageHeading title="Importar extratos">
        <Button size="sm" variant="secondary" onClick={() => wb.setActiveTab('transactions')}>Ver extrato</Button>
      </PageHeading>
      <StatementReconciliationWorkbench provider={state.activeProvider}
        categories={props.categories} accounts={wb.activeAccounts} creditCards={props.creditCards}
        recurrenceRules={props.recurrenceRules} existingTransactions={props.transactions}
        importBatches={props.importBatches ?? []} hideValues={wb.hideValues} />
    </section>
  );
}
