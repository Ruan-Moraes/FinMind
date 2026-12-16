import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';

type Action = { id: string; label: string; name: string; onClick: () => void };

export function PlanningActions({ income, expense }: { income: Action; expense: Action }) {
  return (
    <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
      {[income, expense].map(action => (
        <Button key={action.id} data-agent-id={action.id} variant="secondary"
          size="sm" aria-label={action.name} onClick={action.onClick}>
          <Plus aria-hidden className={action === income
            ? 'size-4 text-emerald-700 dark:text-emerald-400'
            : 'size-4 text-rose-700 dark:text-rose-400'} />
          {action.label}
        </Button>
      ))}
    </div>
  );
}
