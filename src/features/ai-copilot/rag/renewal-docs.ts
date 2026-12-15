import { getAccountsWithBalances } from '@/features/accounts/services/accounts-cards-repo';
import { loadPlan } from '@/features/planning/renewals/store';
import { currentMonth, label, simulate } from '@/features/planning/renewals/model';
import { formatCentsToBRL as brl } from '@/shared/lib/currency';
import { computeDeterministicHash } from '@/features/reconciliation/parsers';
import { type CandidateKnowledgeDoc, sanitizeRetrievedContentAgainstPromptInjection as clean } from './rag-math-and-security';

export async function renewalDocs(userId: string): Promise<CandidateKnowledgeDoc[]> {
  const { plan } = await loadPlan(userId);
  if (!plan.assets.length) return [];
  const accounts = plan.assets.some(a => a.account) ? await getAccountsWithBalances(userId) : [];
  const result = simulate(plan, currentMonth(), accounts);
  return result.rows.map(r => {
    const title = 'Renovação patrimonial de ' + clean(r.a.group + ' ' + r.a.name);
    const contentText = [
      title, 'Troca em ' + label(r.due), 'Alvo líquido ' + brl(r.target),
      'Reservado ' + brl(r.saved), 'Necessário por mês ' + brl(r.monthly),
      'Manutenção incluída por mês ' + brl(r.a.maintenance),
      'Total mensal de todos os bens ' + brl(result.monthly),
      plan.budget === null ? 'Sem teto definido' : 'Verba mensal total ' + brl(plan.budget),
      'Falta prevista na troca ' + brl(r.short), 'Projeção, sem lançamento contábil',
    ].join(' | ');
    return { title, contentText, sourceType: 'RENEWAL', sourceId: r.a.id, referenceDate: null,
      month: null, year: null, categoryId: null, amountInCents: null, metadataJson: '{}',
      contentHash: computeDeterministicHash(contentText) };
  });
}
