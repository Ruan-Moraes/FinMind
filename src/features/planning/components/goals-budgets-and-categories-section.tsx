'use client';

import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';

import { PlanningActions } from './planning-actions';
import { PageHeading } from '@/shared/ui/page-heading';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { Button } from '@/shared/ui/button';

import { Badge } from '@/shared/ui/badge';

import { formatCentsToBRL, formatPercent } from '@/shared/lib/currency';
import { CategoryIconBadge } from '@/shared/ui/entity-icons';
import { deleteBudgetAction } from '@/features/planning/actions/goals-budgets.actions';
import { deleteCategoryAction } from '@/features/planning/actions/recurrence-categories.actions';

import { CategoryCardItem } from '@/features/dashboard/components/workbench-shared-cards';

export function GoalsBudgetsAndCategoriesSection() {
  const { props, wb } = useWorkbench();
  const { categories, budgets } = props;
  const { hideValues, setIsBudgetModalOpen, setPendingDelete, handleOpenEditBudgetModal, handleOpenCreateCategoryModal, handleOpenEditCategoryModal } = wb;
  return (
    wb.activeTab === 'budgets' ? (
            <div id="limits" data-agent-id="goals.section.budgets" className="fm-sections">
              <PageHeading title="Limites por categoria">
                <div className="grid grid-cols-2 w-full sm:w-auto gap-2">
                  <Button data-agent-id="goals.btn.createCategory" variant="secondary" size="sm"
                    aria-label="+ Nova Categoria" onClick={() => handleOpenCreateCategoryModal('EXPENSE')}>
                    Nova categoria
                  </Button>
                  <Button data-agent-id="goals.btn.createBudget" size="sm"
                    aria-label="+ Definir Limite Mensal" onClick={() => setIsBudgetModalOpen(true)}>
                    <Plus className="size-4" /> Definir limite
                  </Button>
                </div>
              </PageHeading>
              <p className="fm-muted">Você recebe alertas ao atingir 70% e 90% do limite.</p>
              {budgets.length === 0 && <p className="fm-muted fm-divider">Você ainda não definiu limites para este mês. Escolha uma categoria e informe quanto pretende gastar.</p>}
              <div className="fm-card-grid grid-cols-1 md:grid-cols-3">
                {budgets.map((b) => {
                  const barColor =
                    b.percent > 90
                      ? 'bg-rose-500'
                      : b.percent > 70
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                  return (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3 tabular-nums min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CategoryIconBadge
                            icon={b.categoryIcon}
                            name={b.categoryName}
                            color={b.categoryColor}
                            size="sm"
                          />
                          <span className="font-semibold text-sm truncate">{b.categoryName}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Badge
                            variant={
                              b.percent > 90 ? 'expense' : b.percent > 70 ? 'warning' : 'income'
                            }
                          >
                            {formatPercent(b.percent)}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEditBudgetModal(b)}
                            className="h-9 w-9 sm:h-7 sm:w-7 text-slate-400 hover:text-indigo-500"
                            title="Editar limite mensal"
                            aria-label={`Editar limite de ${b.categoryName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              setPendingDelete({
                                title: 'Excluir Limite de Orçamento',
                                entityName: `Teto de ${b.categoryName}`,
                                description:
                                  'Tem certeza que deseja remover o limite mensal de gastos definido para esta categoria?',
                                confirmLabel: 'Sim, Excluir Limite',
                                onConfirm: () => deleteBudgetAction(b.id),
                              })
                            }
                            className="h-9 w-9 sm:h-7 sm:w-7 text-slate-400 hover:text-rose-500"
                            title="Excluir limite mensal"
                            aria-label={`Excluir limite de ${b.categoryName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${Math.min(100, b.percent)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap justify-between gap-1 text-xs text-slate-500 dark:text-zinc-400">
                        <span>Gasto: {formatCentsToBRL(b.spentInCents, hideValues)}</span>
                        <span>Teto: {formatCentsToBRL(b.maxAmountInCents, hideValues)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

    ) : (
            <div id="categories" data-agent-id="goals.section.categories" className="fm-sections">
              <PageHeading title="Categorias">
                <PlanningActions
                  income={{ id: 'goals.btn.createIncomeCategory', label: 'Receita', name: 'Receita · Nova Categoria de Ganho', onClick: () => handleOpenCreateCategoryModal('INCOME') }}
                  expense={{ id: 'goals.btn.createExpenseCategory', label: 'Despesa', name: 'Despesa · Nova Categoria de Gasto', onClick: () => handleOpenCreateCategoryModal('EXPENSE') }}
                />
              </PageHeading>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
                {categories.map((cat) => (
                  <CategoryCardItem
                    key={cat.id}
                    cat={cat}
                    onEdit={() => handleOpenEditCategoryModal(cat)}
                    onDelete={() =>
                      setPendingDelete({
                        title: 'Excluir Categoria',
                        entityName: cat.name,
                        description:
                          'Tem certeza que deseja excluir esta categoria? Os lançamentos já cadastrados não serão perdidos, apenas ficarão sem categoria vinculada.',
                        confirmLabel: 'Sim, Excluir Categoria',
                        onConfirm: () => deleteCategoryAction(cat.id),
                      })
                    }
                  />
                ))}
              </div>
            </div>
    )
  );
}
