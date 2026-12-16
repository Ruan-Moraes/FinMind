'use client';
import * as React from 'react';
import { Upload, FileText, Plus, Sparkles, Building2, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input, Select } from '@/shared/ui/input';
import { Badge } from '@/shared/ui/badge';
import { formatCentsToBRL } from '@/shared/lib/currency';
import type { StatementImportReviewPlan } from '@/features/reconciliation/engine';
import type { QueuedFileItem } from '@/features/reconciliation/components/reconciliation-ui-helpers';
export function StatementUploadQueuePanel(props: {
  queuedFiles: QueuedFileItem[];
  reviewPlan: StatementImportReviewPlan | null;
  isAnalyzing: boolean;
  showManualTextPanel: boolean;
  setShowManualTextPanel: React.Dispatch<React.SetStateAction<boolean>>;
  targetType: 'ACCOUNT' | 'CREDIT_CARD';
  setTargetType: (t: 'ACCOUNT' | 'CREDIT_CARD') => void;
  selectedAccountId: string;
  setSelectedAccountId: (id: string) => void;
  selectedCardId: string;
  setSelectedCardId: (id: string) => void;
  accounts: Array<{ id: string; name: string; currentBalanceInCents: number }>;
  creditCards: Array<{ id: string; name: string; closingDay: number }>;
  hideValues: boolean;
  manualSnippetBankName: string;
  setManualSnippetBankName: (v: string) => void;
  manualTextSnippet: string;
  setManualTextSnippet: (v: string) => void;
  reconcileBanner: { type: 'success' | 'error'; text: string } | null;
  handleFilesSelected: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleAddManualSnippetToQueue: () => void;
  handleRemoveQueuedFile: (fileId: string) => void;
  handleRunReconciliation: () => void;
  onClearAll: () => void;
}) {
  const {
    queuedFiles, reviewPlan, isAnalyzing, showManualTextPanel, setShowManualTextPanel,
    targetType, setTargetType, selectedAccountId, setSelectedAccountId, selectedCardId, setSelectedCardId,
    accounts, creditCards, hideValues, manualSnippetBankName, setManualSnippetBankName,
    manualTextSnippet, setManualTextSnippet, reconcileBanner, handleFilesSelected,
    handleAddManualSnippetToQueue, handleRemoveQueuedFile, handleRunReconciliation, onClearAll, } = props;
  const step = isAnalyzing ? 1 : reviewPlan ? 2 : 0;
  const needsCard = targetType === 'CREDIT_CARD' && !selectedCardId;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  return <>
    <ol aria-label="Etapas da importação" className="grid grid-cols-3 gap-2">
      {['Extratos', 'Análise', 'Revisão'].map((name, index) => (
        <li key={name} aria-current={step === index ? 'step' : undefined}
          className={'flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium pb-3 border-b-2 ' +
            (step === index ? 'border-indigo-500 text-indigo-700 dark:text-indigo-300'
              : step > index ? 'border-emerald-500 text-emerald-700 dark:text-emerald-400'
              : 'border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400')}>
          <span className="tabular-nums">{index + 1}.</span>{name}
        </li>
      ))}
    </ol>
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5 lg:gap-8 items-center">
      <div className="min-w-0">
        <div onDragOver={event => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => {
            event.preventDefault();
            setDragging(false);
            const input = inputRef.current;
            if (!input || isAnalyzing || !event.dataTransfer.files.length) return;
            input.files = event.dataTransfer.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }}
          className={'flex flex-col items-center text-center border-2 border-dashed rounded-2xl px-3 py-5 sm:py-8 gap-3 ' +
            (dragging ? 'border-indigo-500 bg-indigo-100 dark:bg-indigo-950' : 'border-indigo-200 dark:border-indigo-400/40 bg-indigo-50/50 dark:bg-indigo-400/5')}>
          <Upload className="size-10 p-2 rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300" />
          <div>
            <h2 className="font-semibold">Adicione um ou mais extratos</h2>
            <p className="fm-muted mt-1">PDF, OFX, QFX, CSV, Excel ou TXT</p>
          </div>
          <div className="grid w-full max-w-xs gap-2 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center">
            <input type="file" ref={inputRef} multiple aria-label="Arquivos de extrato"
              accept=".csv,.ofx,.qfx,.xlsx,.xls,.pdf,.txt" onChange={handleFilesSelected} className="hidden" />
            <Button disabled={isAnalyzing} onClick={() => inputRef.current?.click()}>Selecionar arquivos</Button>
            <Button disabled={isAnalyzing} variant="secondary" aria-expanded={showManualTextPanel}
              onClick={() => setShowManualTextPanel(v => !v)}>
              <FileText className="size-4" />{showManualTextPanel ? 'Ocultar texto' : 'Colar extrato'}
            </Button>
          </div>
          <p className="hidden sm:block fm-muted">Ou arraste os arquivos para cá</p>
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <h2 className="font-semibold">Onde registrar?</h2>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Destino da importação">
          {(['ACCOUNT', 'CREDIT_CARD'] as const).map(kind => (
            <button type="button" key={kind} aria-pressed={targetType === kind}
              className="min-h-11 text-sm font-medium rounded-xl border border-slate-200 dark:border-zinc-700 aria-pressed:border-indigo-500 aria-pressed:text-indigo-700 dark:aria-pressed:text-indigo-300 aria-pressed:bg-indigo-500/10"
              onClick={() => setTargetType(kind)}>{kind === 'ACCOUNT' ? 'Conta' : 'Cartão'}</button>
          ))}
        </div>
        <div>
            {targetType === 'ACCOUNT' ? ( <Select aria-label="Conta de destino" value={selectedAccountId} onChange={(e) => setSelectedAccountId(e.target.value)}
                className="text-sm"
              >
                {accounts.length === 0 ? ( <option value="">Criar conta pelo extrato</option>
                ) : ( accounts.map((acc) => ( <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatCentsToBRL(acc.currentBalanceInCents, hideValues)}) </option>
                  ))
                )}
              </Select>
            ) : ( <Select aria-label="Cartão de destino" value={selectedCardId} onChange={(e) => setSelectedCardId(e.target.value)} className="text-sm"
              >
                {creditCards.length === 0 ? ( <option value="">Sem cartão cadastrado</option>
                ) : ( creditCards.map((c) => ( <option key={c.id} value={c.id}>
                      {c.name} (Fecha dia {c.closingDay}) </option>
                  ))
                )}
              </Select>
            )} </div>
        <p className="fm-muted">{needsCard ? 'Cadastre um cartão em Contas antes de importar a fatura.' :
          'O FinMind compara os lançamentos e sinaliza duplicados. Você revisa antes de confirmar.'}</p>
      </div>
    </div>
      {showManualTextPanel && (
        <div className="min-w-0 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Cole as linhas do extrato </span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <Input aria-label="Nome do banco" value={manualSnippetBankName} onChange={(e) => setManualSnippetBankName(e.target.value)}
                placeholder="Nome do banco (ex: Nubank, Itaú)" className="h-9 sm:h-8 w-full sm:w-48"
              />
              <Button variant="secondary" size="sm" disabled={isAnalyzing || !manualTextSnippet.trim()} onClick={handleAddManualSnippetToQueue} className="w-full sm:w-auto">
                <Plus className="h-3.5 w-3.5 shrink-0" /> Adicionar à fila </Button>
            </div> </div>
          <textarea aria-label="Texto do extrato" rows={5}
            value={manualTextSnippet} onChange={(e) => setManualTextSnippet(e.target.value)}
            placeholder={
              'Exemplo:\n10/11/2026;PIX ENVIADO IMOBILIARIA ABC;-1200,00\n12/11/2026;PAGAMENTO CLARO NET;-120,00\n12/11/2026;DEBITO SMART FIT;-120,00\n05/11/2026;TED RECEBIDA EMPRESA XYZ;+3500,00\n14/11/2026;COMPRA SUPERMERCADO;-250,00'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 p-3 text-base sm:text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          /> </div>
      )}
      {queuedFiles.length > 0 && (
        <div className="min-w-0 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">
                Na fila ({queuedFiles.length}) </span>
              <Badge variant="neutral">
                {queuedFiles.filter((f) => f.progressState === 'DONE').length} processado(s)
              </Badge>
              {queuedFiles.some((f) => f.progressState === 'ERROR') && ( <Badge variant="expense">
                  {queuedFiles.filter((f) => f.progressState === 'ERROR').length} com erro
                </Badge>
              )} </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <Button variant="ghost"
                size="sm" disabled={isAnalyzing} onClick={onClearAll}
              >
                Limpar fila </Button>
              <Button variant="primary"
                size="md" disabled={needsCard} onClick={handleRunReconciliation} isLoading={isAnalyzing} className="flex-1 sm:flex-initial"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                Analisar extratos ({queuedFiles.length}) </Button>
            </div> </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {queuedFiles.map((file) => ( <div key={file.fileId}
                className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                  file.progressState === 'ERROR'
                    ? 'border-rose-300 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20'
                    : file.progressState === 'DONE'
                    ? 'border-emerald-300 dark:border-emerald-900/70 bg-emerald-50/30 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                      {file.fileName} </span>
                    {file.detectedBank && ( <Badge variant="neutral" className="gap-1">
                        <Building2 className="h-2.5 w-2.5" />
                        {file.detectedBank}
                      </Badge>
                    )} </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                    {file.progressState === 'QUEUED' && <span>Pronto para processar</span>}
                    {file.progressState === 'PROCESSING' && ( <span className="text-indigo-500 font-medium">
                        Extraindo e analisando com IA... </span>
                    )}
                    {file.progressState === 'DONE' && ( <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        ✓ {file.extractedCount} movimentação(ões)
                        {file.detectedPeriod ? ` • Período: ${file.detectedPeriod}` : ''}
                      </span>
                    )}
                    {file.progressState === 'ERROR' && ( <span className="text-rose-600 dark:text-rose-400 font-medium">
                        ✕ {file.errorMessage || 'Arquivo inválido'} </span>
                    )} </div> </div>
                <Button variant="ghost"
                  size="icon" disabled={isAnalyzing} onClick={() => handleRemoveQueuedFile(file.fileId)}
                  className="size-10 text-slate-500 hover:text-rose-500 shrink-0" aria-label={`Remover ${file.fileName}`} title="Remover arquivo"
                >
                  <X className="h-4 w-4" /> </Button> </div>
            ))} </div> </div>
      )}
      {queuedFiles.length === 0 && manualTextSnippet.trim().length > 0 && ( <div className="flex justify-end">
          <Button variant="primary"
            size="md" disabled={needsCard} onClick={handleRunReconciliation} isLoading={isAnalyzing}
          >
            <Sparkles className="h-4 w-4" />
            Analisar extrato </Button> </div>
      )}
      {reconcileBanner && ( <div role="status"
          className={`rounded-xl p-4 text-xs font-medium border flex items-start gap-2.5 ${
            reconcileBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          {reconcileBanner.type === 'success' ? ( <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
          ) : ( <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
          )}
          <span>{reconcileBanner.text}</span> </div>
      )}
    </>;
}