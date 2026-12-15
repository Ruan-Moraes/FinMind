'use client';
import * as React from 'react';
import { TrendingUp, TrendingDown, Lock, ArrowLeftRight, Pencil, Trash2, Clock } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { CategoryIconBadge } from '@/shared/ui/entity-icons';
import { formatCentsToBRL, MONTH_NAMES_PT } from '@/shared/lib/currency';
import type { PortfolioGoalProgress } from '@/features/analytics';

/**
 * Card de Categoria Padronizado com Ícone Dinâmico, Badges com Ícones e Ações Rápidas
 */
export function CategoryCardItem({
  cat,
  onEdit,
  onDelete,
}: {
  cat: {
    id: string;
    name: string;
    type: string;
    defaultNature: string;
    color: string;
    icon?: string;
  };
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative flex items-center justify-between gap-3 py-3 border-b border-slate-200 dark:border-zinc-800">
      <div className="flex items-center gap-3.5 min-w-0">
        <CategoryIconBadge
          icon={cat.icon}
          name={cat.name}
          color={cat.color}
          size="lg"
          showDot
        />
        <div className="min-w-0 space-y-1.5">
          <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100 [overflow-wrap:anywhere] leading-tight">
            {cat.name}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={cat.type === 'INCOME' ? 'income' : 'expense'}
              className="gap-1 px-2 py-0.5"
            >
              {cat.type === 'INCOME' ? (
                <TrendingUp className="h-3 w-3 shrink-0" />
              ) : (
                <TrendingDown className="h-3 w-3 shrink-0" />
              )}
              <span>{cat.type === 'INCOME' ? 'Receita' : 'Despesa'}</span>
            </Badge>
            <Badge
              variant={cat.defaultNature === 'STATIC' ? 'static' : 'variable'}
              className="gap-1 px-2 py-0.5"
            >
              {cat.defaultNature === 'STATIC' ? (
                <Lock className="h-3 w-3 shrink-0" />
              ) : (
                <ArrowLeftRight className="h-3 w-3 shrink-0" />
              )}
              <span>{cat.defaultNature === 'STATIC' ? 'Fixo' : 'Variável'}</span>
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onEdit}
          className="size-10 rounded-xl text-slate-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-800 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 flex items-center justify-center transition-colors"
          title="Editar categoria"
          aria-label={`Editar categoria ${cat.name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="size-10 rounded-xl text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-800 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
          title="Excluir categoria"
          aria-label={`Excluir categoria ${cat.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Componente de Previsão da Meta ("Do jeito que estou indo, quanto tempo vai demorar e se consigo alcançar no prazo")
 */
export function GoalForecastBanner({
  goal,
  hideValues,
}: {
  goal: PortfolioGoalProgress;
  hideValues: boolean;
}) {
  const [variant, label] = ({
    ACHIEVED: ['income', 'Meta alcançada'],
    AHEAD: ['income', 'Antes do prazo'],
    ON_TRACK: ['income', 'No prazo'],
    BEHIND: ['warning', 'Após o prazo'],
    STALLED: ['expense', 'Sem sobra mensal'],
  } as const)[goal.paceStatus];

  return (
    <div className="fm-divider space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Clock className="size-4 text-indigo-500" />
          {goal.estimatedCompletionMonth && goal.estimatedCompletionYear && !goal.isAchieved
            ? `Previsão para ${MONTH_NAMES_PT[goal.estimatedCompletionMonth - 1]}/${goal.estimatedCompletionYear}`
            : 'Ritmo atual'}
        </span>
        <Badge variant={variant}>{label}</Badge>
      </div>
      {!goal.isAchieved && (
        <div className="fm-metrics">
          <div><span>Sobra mensal</span><strong>{formatCentsToBRL(goal.currentMonthlyPaceInCents, hideValues)}</strong></div>
          <div><span>Necessário por mês</span><strong>{formatCentsToBRL(goal.recommendedMonthlyContributionInCents, hideValues)}</strong></div>
          {goal.estimatedMonthsToReach !== null && <div><span>Tempo estimado</span>
            <strong>{goal.estimatedMonthsToReach} {goal.estimatedMonthsToReach === 1 ? 'mês' : 'meses'}</strong>
          </div>}
        </div>
      )}
      {!goal.isAchieved && goal.monthlyPaceGapInCents > 0 && (
        <p className="text-sm text-amber-800 dark:text-amber-300">
          Para chegar no prazo, aumente a sobra mensal em{' '}
          <strong>{formatCentsToBRL(goal.monthlyPaceGapInCents, hideValues)}</strong>.
        </p>
      )}
    </div>
  );
}
