'use client';
import { PageHeading } from '@/shared/ui/page-heading';
import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { Target, Plus, Lock, Trash2, Pencil } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { formatCentsToBRL, formatPercent, MONTH_NAMES_PT } from '@/shared/lib/currency';
import { deletePortfolioGoalAction } from '@/features/planning/actions/goals-budgets.actions';
import { GoalForecastBanner } from '@/features/dashboard/components/workbench-shared-cards';
import { StaticRulesSection } from '@/features/planning/components/static-rules-section';
import { GoalsBudgetsAndCategoriesSection } from '@/features/planning/components/goals-budgets-and-categories-section';
import { CombinedGoalsPlannerCard } from '@/features/planning/components/combined-goals-planner-card';
import { GoalValueForecastCard } from '@/features/planning/components/goal-value-forecast-card';
export function GoalsStaticTab() {
  const { props, wb } = useWorkbench();
  const { portfolioGoals, staticBaseline, valueForecastItems = [] } = props;
  const { hideValues, setActiveTab, setPendingDelete, handleOpenCreateGoalModal, handleOpenEditGoalModal, handleOpenCreateStaticRuleModal } = wb;
  return (
          <div className="space-y-8">
            <PageHeading title="Metas e orçamento" links={[[ 'fixed-rules', 'Fixos' ], ['limits', 'Limites'], ['categories', 'Categorias']]} />
            <div data-agent-id="goals.section.goals" className="space-y-4">
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Target className="h-5 w-5 text-emerald-500 shrink-0" />
                    <span>Metas de carteira</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                    Escolha um valor e um prazo para acompanhar seu patrimônio.
                  </p>
                </div>
                <div className="flex items-center justify-end shrink-0 sm:ml-auto">
                  <Button data-agent-id="goals.btn.create" variant="primary" size="md" onClick={handleOpenCreateGoalModal} className="w-full sm:w-auto">
                    <Plus className="h-4 w-4" />
                    Definir Meta de Carteira
                  </Button>
                </div>
              </div>
              <div className={portfolioGoals.length > 1 ? "grid items-start gap-4 lg:grid-cols-2" : "space-y-4"}>
                {portfolioGoals.map((goal) => (
                  <article
                    key={goal.id}
                    className="fm-panel p-4 sm:p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">{goal.title}</h3>
                          <Badge variant={goal.isAchieved ? 'income' : 'transfer'}>
                            Até {MONTH_NAMES_PT[goal.targetMonth - 1]}/{goal.targetYear}
                          </Badge>
                        </div>
                        {goal.notes && (
                          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 break-words">
                            {goal.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEditGoalModal(goal)}
                          className="h-9 w-9 sm:h-8 sm:w-8 text-slate-400 hover:text-indigo-500"
                          title="Editar meta"
                          aria-label={`Editar meta ${goal.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setPendingDelete({
                              title: 'Excluir Meta de Carteira',
                              entityName: goal.title,
                              description:
                                'Tem certeza que deseja excluir esta meta patrimonial? O acompanhamento de progresso desta meta será removido.',
                              confirmLabel: 'Sim, Excluir Meta',
                              onConfirm: () => deletePortfolioGoalAction(goal.id),
                            })
                          }
                          className="h-9 w-9 sm:h-8 sm:w-8 text-slate-400 hover:text-rose-500"
                          title="Excluir meta"
                          aria-label={`Excluir meta ${goal.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2.5 tabular-nums">
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <span className="fm-muted">
                          <strong className="text-xl font-semibold text-slate-950 dark:text-white">
                            {formatCentsToBRL(goal.currentNetWorthInCents, hideValues)}
                          </strong> de {formatCentsToBRL(goal.targetAmountInCents, hideValues)}
                        </span>
                        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                          {formatPercent(goal.progressPercent)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.min(100, Math.max(0, goal.progressPercent))}%` }} />
                      </div>
                      {!goal.isAchieved && <p className="fm-muted">
                        Falta guardar <strong>{formatCentsToBRL(goal.remainingDistanceInCents, hideValues)}</strong>
                      </p>}
                    </div>
                    {/* Previsão da Meta ("Do jeito que estou indo...") */}
                    <GoalForecastBanner goal={goal} hideValues={hideValues} />
                    {/* Meta Fictícia com base na aba Previsão de Valor (exibida apenas se houver itens) */}
                    <GoalValueForecastCard
                      goal={goal}
                      forecastItems={valueForecastItems}
                      hideValues={hideValues}
                      onOpenForecastTab={() => setActiveTab('forecast')}
                    />
                  </article>
                ))}
              </div>
              <CombinedGoalsPlannerCard />
            </div>
            {/* Seção 2: Custos Estáticos & Ganhos Estáticos (Inflexíveis) */}
            <div id="fixed-rules" data-agent-id="goals.section.staticRules" className="fm-divider space-y-5">
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Lock className="h-5 w-5 text-slate-600 dark:text-zinc-300 shrink-0" />
                    <span>Receitas e gastos fixos</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                    Veja quanto sobra depois de pagar os compromissos mensais.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 sm:shrink-0 w-full sm:w-auto sm:ml-auto">
                  <Button
                    data-agent-id="goals.btn.createIncomeRule"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenCreateStaticRuleModal('INCOME')}
                    className="flex-1 sm:flex-initial"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span className="sm:hidden">Receita fixa</span><span className="hidden sm:inline">Novo Ganho Estático</span>
                  </Button>
                  <Button
                    data-agent-id="goals.btn.createExpenseRule"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenCreateStaticRuleModal('EXPENSE')}
                    className="flex-1 sm:flex-initial"
                  >
                    <Plus className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                    <span className="sm:hidden">Gasto fixo</span><span className="hidden sm:inline">Novo Custo Estático</span>
                  </Button>
                </div>
              </div>
              <div className="fm-metrics">
                <div><span>Receitas fixas</span><strong className="text-emerald-700 dark:text-emerald-400">{formatCentsToBRL(staticBaseline.staticIncomeInCents, hideValues)}</strong></div>
                <div><span>Gastos fixos</span><strong className="text-rose-700 dark:text-rose-400">{formatCentsToBRL(staticBaseline.staticExpenseInCents, hideValues)}</strong></div>
                <div><span>Renda livre</span><strong>{formatCentsToBRL(staticBaseline.freeDiscretionaryIncomeInCents, hideValues)}</strong></div>
              </div>
              <StaticRulesSection />
            </div>
            <GoalsBudgetsAndCategoriesSection />
          </div>
  );
}