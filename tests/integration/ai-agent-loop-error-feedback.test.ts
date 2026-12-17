import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/shared/lib/prisma';
import type {
  AgentConversationMessage,
  AgentProviderResponse,
} from '@/features/ai-agent/services/agent-tool-provider-client';

const providerCalls: AgentConversationMessage[][] = [];
let scriptedResponses: AgentProviderResponse[] = [];

vi.mock('@/features/ai-agent/services/agent-tool-provider-client', () => ({
  callAgentProviderWithTools: vi.fn(async (params: { messages: AgentConversationMessage[] }) => {
    providerCalls.push(params.messages.map((m) => ({ ...m })));
    return scriptedResponses.shift() ?? { text: '', toolCalls: [] };
  }),
}));

const { runLiveAgentToolLoop } = await import('@/features/ai-agent/services/agent-react-loop');
const { composeAgentTurnFromTools } = await import('@/features/ai-agent/services/agent-tool-plan-builder');
const { loadAnalyticsExecutionContext } = await import('@/features/ai-agent/tools/tool-executors-analytics');

describe('Loop do agente: recusas de preparo chegam ao modelo e ao usuário', () => {
  let userId = '';

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: { email: `agent-loop-${Date.now()}@finmind.test`, name: 'Agent Loop', passwordHash: 'hash' },
    });
    userId = user.id;
    await prisma.account.create({ data: { userId, name: 'Nubank', type: 'CHECKING' } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  beforeEach(() => {
    providerCalls.length = 0;
    scriptedResponses = [];
  });

  const runLoop = async (msg: string) =>
    runLiveAgentToolLoop({
      userId,
      provider: 'OPENAI',
      apiKey: 'test',
      modelId: 'gpt-test',
      systemInstruction: 'sys',
      historyMessages: [],
      cleanMsg: msg,
      analyticsCtx: await loadAnalyticsExecutionContext(userId, 11, 2026),
    });

  it('devolve o erro real como resultado da ferramenta e não enfileira a mutação recusada', async () => {
    scriptedResponses = [
      {
        text: '',
        toolCalls: [
          {
            id: 'c1',
            name: 'create_transaction',
            args: {
              type: 'EXPENSE',
              description: 'Pizza',
              amountBRL: 50,
              date: '2026-11-10',
              accountName: 'Banco Fantasma',
            },
          },
        ],
      },
      { text: 'Não encontrei a conta "Banco Fantasma". Você tem: Nubank.', toolCalls: [] },
    ];
    const result = await runLoop('lance uma pizza de 50 no Banco Fantasma');
    const toolMsg = providerCalls[1].find((m) => m.role === 'tool') as { content: string };
    expect(JSON.parse(toolMsg.content).error).toMatch(/Não encontrei conta "Banco Fantasma"/);
    expect(result.actionTools).toHaveLength(0);
    expect(result.unrelayedErrors).toHaveLength(0); // o modelo comentou o erro
    expect(result.finalNarrative).toMatch(/Nubank/);
    expect(result.executionTrace.retriedForAlignment).toBe(false);
  });

  it('quando o modelo não comenta a recusa, ela é devolvida para exibição', async () => {
    scriptedResponses = [
      {
        text: 'Preparei o lançamento, confirme abaixo.',
        toolCalls: [
          {
            id: 'c1',
            name: 'create_transaction',
            args: {
              type: 'EXPENSE',
              description: 'Pizza',
              amountBRL: 50,
              date: '2026-11-10',
              accountName: 'Banco Fantasma',
            },
          },
        ],
      },
    ];
    const result = await runLoop('lance uma pizza');
    expect(result.unrelayedErrors.join(' ')).toMatch(/Banco Fantasma/);
  });

  it('mutação válida é preparada (sem gravar) e a ferramenta inventada não derruba o turno', async () => {
    scriptedResponses = [
      {
        text: 'Aguardando sua confirmação.',
        toolCalls: [
          {
            id: 'c1',
            name: 'create_transaction',
            args: {
              type: 'EXPENSE',
              description: 'Mercado',
              amountBRL: 80,
              date: '2026-11-10',
              accountName: 'Nubank',
            },
          },
          { id: 'c2', name: 'teleport_money', args: {} },
        ],
      },
    ];
    const result = await runLoop('lance mercado de 80');
    expect(result.actionTools.map((t) => t.name)).toEqual(['create_transaction']);
    expect(await prisma.transaction.count({ where: { userId } })).toBe(0);
    const toolMsgs = providerCalls.flat().filter((m) => m.role === 'tool');
    expect(toolMsgs).toHaveLength(0); // só uma chamada ao provedor: resultados vão para a próxima rodada
  });

  it('o montador do turno sempre mostra recusas, mesmo com narrativa do modelo', async () => {
    const payload = await composeAgentTurnFromTools({
      userId,
      runId: `run-${Date.now()}`,
      interactionMode: 'FAST',
      contentBlocks: [],
      actionTools: [
        { name: 'upsert_budget', args: { categoryName: 'Inexistente', amountBRL: 100 } },
        { name: 'nao_existe', args: {} },
      ],
      llmNarrative: 'Pronto, preparei o orçamento.',
      executionMode: 'LIVE_AGENT_TOOLS',
      providerLabel: 'OpenAI',
      modelLabel: 'GPT',
      systemSources: [],
      apiWarning: null,
    });
    expect(payload.narrative).toMatch(/Pronto, preparei/);
    expect(payload.narrative).toMatch(/Não encontrei categoria "Inexistente"/);
    expect(payload.narrative).toMatch(/nao_existe/);
    expect(payload.providerUsed).not.toBe('FINMIND_SECURITY_GUARD');
    expect(payload.pendingMutation).toBeFalsy();
  });

  it('revisa etapas omitidas sem duplicar a compra e limita a densidade', async () => {
    await prisma.account.create({ data: { userId, name: 'Antiga', type: 'CHECKING', isArchived: true } });
    const buy = {
      name: 'create_transaction',
      args: { description: 'Teste', type: 'EXPENSE', amountBRL: 1, date: '2026-11-12' },
    };
    scriptedResponses = [
      { text: '', toolCalls: [buy] },
      {
        text: '',
        toolCalls: [
          buy,
          {
            name: 'update_user_preferences',
            args: { density: 'COMPACT', theme: 'SYSTEM', fiscalMonthStartDay: 1 },
          },
        ],
      },
    ];
    const result = await runLoop('Prepare uma compra de 1, uma transferência e densidade compacta');
    expect(result.actionTools).toEqual([
      buy,
      { name: 'update_user_preferences', args: { density: 'COMPACT' } },
    ]);
    expect(result.unrelayedErrors.join(' ')).toMatch(/transferência.*apenas uma conta ativa/i);
  });

  it('não atribui uma transferência omitida à falta de contas quando existem duas ativas', async () => {
    const other = await prisma.account.create({ data: { userId, name: 'Outra', type: 'CHECKING' } });
    try {
      scriptedResponses = [
        { text: '', toolCalls: [{ name: 'update_user_preferences', args: { density: 'COMPACT' } }] },
        { text: '', toolCalls: [] },
      ];
      const result = await runLoop('Prepare uma transferência e densidade compacta');
      expect(result.unrelayedErrors.join(' ')).toContain('transferência');
      expect(result.unrelayedErrors.join(' ')).not.toMatch(/apenas uma conta ativa|nenhuma conta ativa/i);
    } finally {
      await prisma.account.delete({ where: { id: other.id } });
    }
  });
  it('recusa valores sem evidência mesmo após a tentativa de correção', async () => {
    scriptedResponses = Array(2).fill({ text: 'Você tem R$ 9999', toolCalls: [] });
    const result = await runLoop('Analise meu saldo');
    expect(result.finalNarrative).not.toContain('9999');
    expect(result.executionTrace.retriedForAlignment).toBe(true);
  });
  it('recupera análise sem documentação com uma consulta e impede pagamento parcial sem valor', async () => {
    scriptedResponses = [
      { text: 'Saldo desconhecido', toolCalls: [] },
      { text: '', toolCalls: [{ name: 'query_financial_overview', args: {} }] },
      { text: 'Conta encontrada', toolCalls: [] },
    ];
    const result = await runLoop('Analise meu saldo');
    expect(result.executionTrace.steps).toContainEqual(
      expect.objectContaining({ toolName: 'query_financial_overview', status: 'OK' }),
    );
    scriptedResponses = [{ text: '', toolCalls: [{ name: 'pay_credit_card_invoice', args: {} }] }];
    expect((await runLoop('Pagamento parcial')).unrelayedErrors.join(' ')).toContain('valor');
  });
  it('não mostra JSON do validador nem aceita uma operação substituta', async () => {
    scriptedResponses = [
      {
        text: '',
        toolCalls: [
          { name: 'update_transaction', args: { amountBRL: -1 } },
          { name: 'upsert_category', args: { name: 'Água' } },
        ],
      },
    ];
    const result = await runLoop('Edite a despesa e crie a subcategoria Água');
    expect(result.actionTools).toEqual([]);
    expect(result.unrelayedErrors.join(' ')).toContain('categoria principal');
    expect(result.unrelayedErrors.join(' ')).not.toMatch(/"code"|ZodError/);
  });
});
