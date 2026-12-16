'use client';

import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';

import { Paperclip, Trash2, Pencil } from 'lucide-react';
import { Button } from '@/shared/ui/button';

import { TransactionCategoryCell } from '@/features/transactions/components/transaction-category-cell';

import { formatCentsToBRL } from '@/shared/lib/currency';
import { CategoryIconBadge } from '@/shared/ui/entity-icons';
import { deleteTransactionAction } from '@/features/transactions/actions/transactions-manage.actions';



export function TransactionsMobileCards() {
  const { wb } = useWorkbench();
  const { hideValues, setPreviewAttachment, setPendingDelete, handleOpenEditTxModal, filteredTransactions } = wb;
  return (
            <div className="lg:hidden fm-panel px-4 divide-y divide-slate-200 dark:divide-zinc-800 tabular-nums">
              {filteredTransactions.length === 0 ? (
                <div className="py-8 text-center fm-muted">
                  {wb.searchQuery || wb.filterType !== 'ALL' || wb.filterNature !== 'ALL' || wb.filterCategoryId !== 'ALL'
                    ? 'Nenhum lançamento encontrado para os filtros selecionados.'
                    : 'Nenhum lançamento neste mês. Use Lançar para registrar uma movimentação.'}
                </div>
              ) : (
                filteredTransactions.map((tx) => (
                  <div
                    key={`mob-tx-${tx.id}`}
                    className="py-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-1 basis-36 items-start gap-2 min-w-0">
                        <CategoryIconBadge
                          icon={tx.categoryIcon}
                          name={tx.categoryName || tx.description}
                          color={
                            tx.categoryColor ||
                            (tx.type === 'INCOME'
                              ? '#10b981'
                              : tx.type === 'EXPENSE'
                              ? '#f43f5e'
                              : '#6366f1')
                          }
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100 [overflow-wrap:anywhere]">
                            {tx.description}
                            {tx.status!=='COMPLETED'&&<small className="block">{tx.status==='REVERSED'?'Estornado':'Pendente'}</small>}
                          </div>
                          <div className="mt-1 text-xs text-slate-600 dark:text-zinc-400 [overflow-wrap:anywhere]">
                            {new Date(tx.date).toLocaleDateString('pt-BR')} •{' '}
                            {tx.creditCardName
                              ? `Cartão ${tx.creditCardName}`
                              : tx.sourceAccountName || 'Conta'}
                            {tx.paymentMethod ? ` (${tx.paymentMethod})` : ''}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`text-sm font-semibold ml-auto max-w-full [overflow-wrap:anywhere] ${
                          tx.type === 'INCOME' || (tx.type === 'EXPENSE' && tx.amountInCents < 0)
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tx.type === 'EXPENSE'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-indigo-500'
                        }`}
                      >
                        {tx.type === 'INCOME' || (tx.type === 'EXPENSE' && tx.amountInCents < 0) ? '+' : tx.type === 'EXPENSE' ? '-' : ''}
                        {formatCentsToBRL(Math.abs(tx.amountInCents), hideValues)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <TransactionCategoryCell
                        categoryName={tx.categoryName}
                        categoryColor={tx.categoryColor}
                        nature={tx.nature}
                        isUserConfirmed={tx.isUserConfirmed}
                        isAiClassified={tx.isAiClassified}
                        layout="inline"
                      />

                      <div className="flex shrink-0 items-center gap-1">
                        {tx.attachments.length > 0 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setPreviewAttachment(tx.attachments[0])}
                            className="size-10 text-indigo-500"
                            aria-label="Ver comprovante"
                            title="Ver comprovante"
                          >
                            <Paperclip className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEditTxModal(tx)}
                          className="size-10 text-slate-400 hover:text-indigo-500"
                          aria-label="Editar lançamento"
                          title="Editar lançamento"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setPendingDelete({
                              title: 'Excluir Lançamento Financeiro',
                              entityName: `${tx.description} (${formatCentsToBRL(
                                tx.amountInCents,
                                hideValues
                              )})`,
                              description: tx.installmentGroupId
                                ? 'Este lançamento faz parte de um parcelamento. Ao confirmar, todas as parcelas vinculadas também serão excluídas.'
                                : 'Tem certeza que deseja excluir este lançamento?',
                              confirmLabel: 'Sim, Excluir Lançamento',
                              onConfirm: () =>
                                deleteTransactionAction(tx.id, Boolean(tx.installmentGroupId)),
                            })
                          }
                          className="size-10 text-slate-400 hover:text-rose-500"
                          aria-label="Excluir lançamento"
                          title="Excluir lançamento"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
  );
}