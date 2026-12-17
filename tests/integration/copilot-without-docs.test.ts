import { it, expect, vi, beforeAll, afterAll } from 'vitest';
import { prisma } from '@/shared/lib/prisma';
import { runAgentPlanningTurn } from '@/features/ai-agent/services/agent-orchestrator';
import type { UiStateSnapshot } from '@/features/ai-agent/domain/agent-types';
import {
  confirmAndExecuteAgentAction,
  rollbackAgentExecutionAction,
} from '@/features/ai-agent/actions/agent.actions';

const userId = crypto.randomUUID();
const apiKey = process.env.FINMIND_LUNA_TEST_KEY;
let live = false;
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth', () => ({ requireAuthenticatedUser: () => ({ id: userId }) }));
vi.mock('@/features/ai-agent/knowledge/system-kb-retriever', () => ({
  retrieveSystemKnowledge: async () => {
    throw Error('Base indisponível');
  },
}));
vi.mock('@/features/ai-copilot/services/ai-credentials-service', async (original) => ({
  ...(await original<typeof import('@/features/ai-copilot/services/ai-credentials-service')>()),
  resolveActiveUserAiSelection: async () => ({
    provider: 'OPENAI',
    modelId: 'gpt-6-luna',
    hasKey: live,
    apiKey: live ? apiKey : '',
  }),
}));
const uiState: UiStateSnapshot = {
  activeTab: 'ai',
  selectedMonth: 12,
  selectedYear: 2026,
  activeModalType: null,
  hideValues: false,
  theme: 'LIGHT',
  density: 'COMFORTABLE',
  viewport: 'DESKTOP',
  activeFilters: { searchQuery: '', filterType: 'ALL', filterNature: 'ALL', filterCategoryId: '' },
  mountedTargets: [],
};
beforeAll(async () => {
  await prisma.user.create({
    data: {
      id: userId,
      name: 'Teste',
      passwordHash: 'fake',
      email: userId + '@finmind.test',
      settings: { create: { theme: 'LIGHT', fiscalMonthStartDay: 5 } },
    },
  });
  await prisma.account.create({
    data: { userId, name: 'Teste', type: 'CHECKING', initialBalanceInCents: 12345 },
  });
});
afterAll(async () => {
  await prisma.user.delete({ where: { id: userId } });
});
const turn = (message: string) => runAgentPlanningTurn({ userId, message, uiState, interactionMode: 'FAST' });
it('usa dados reais mesmo quando a recuperação documental falha', async () => {
  const result = await turn('Qual é o primeiro dia de saldo negativo?');
  expect(result.systemSources).toEqual([]);
  expect(result.narrative).toContain('123,45');
  expect(result.executionTrace?.steps[0].toolName).toBe('query_cash_calendar');
  expect(result.pendingMutation).toBeFalsy();
});
it.skipIf(!apiKey)(
  'Luna em conta sintética sem documentação, consulta, prévia, confirmação e desfazer',
  async () => {
    live = true;
    const analysis = await turn(
      'Consulte a visão geral e informe o saldo consolidado das contas ativas em reais.',
    );
    expect(analysis.executionMode).toBe('LIVE_AGENT_TOOLS');
    expect(analysis.executionTrace?.steps).toContainEqual(
      expect.objectContaining({ toolName: 'query_financial_overview', status: 'OK' }),
    );
    expect(analysis.narrative).toContain('123,45');
    const result = await turn('Altere somente a densidade para compacta. Não mude outras preferências.');
    expect(result.executionMode).toBe('LIVE_AGENT_TOOLS');
    expect(result.pendingMutation?.params).toEqual({ density: 'COMPACT' });
    const log = result.pendingMutation!.auditLogId;
    expect(await confirmAndExecuteAgentAction(log)).toMatchObject({ ok: true, verified: true });
    expect(await prisma.userSettings.findUnique({ where: { userId } })).toMatchObject({
      theme: 'LIGHT',
      density: 'COMPACT',
      fiscalMonthStartDay: 5,
    });
    expect((await rollbackAgentExecutionAction(log)).ok).toBe(true);
    expect((await prisma.userSettings.findUniqueOrThrow({ where: { userId } })).density).toBe('COMFORTABLE');
  },
  120000,
);
