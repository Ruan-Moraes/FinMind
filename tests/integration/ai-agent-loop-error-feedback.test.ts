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
    await prisma.creditCard.create({ data: { userId, name: 'Visa QA' } });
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

  async function transferBatch(narrative: string) {
    const toolCalls = [
      {
        name: 'create_transaction',
        args: {
          description: 'QA',
          type: 'EXPENSE',
          amountBRL: 90,
          date: '2026-12-17',
          cardName: 'Visa QA',
          installments: 3,
        },
      },
      { name: 'update_user_preferences', args: { density: 'COMPACT' } },
    ];
    scriptedResponses = [
      { text: '', toolCalls },
      { text: narrative, toolCalls: [] },
    ];
    const result = await runLoop('Prepare uma transferência, uma compra e altere a densidade para compacta.');
    expect(result.actionTools).toEqual(toolCalls);
    return [result.finalNarrative, ...result.unrelayedErrors].filter(Boolean).join('\n\n');
  }

  it.each([
    'A compra e a densidade aguardam confirmação. Não preparei a transferência: encontrei apenas uma conta ativa (Nubank), então falta uma segunda conta para definir origem e destino.',
    '**Transferência** bloqueada. Só há **1 conta ativa**.',
    'A transferência exige duas contas ativas diferentes. Cadastre ou reative outra conta.',
  ])('mantém uma única explicação do bloqueio no lote: %s', async (message) => {
    expect(await transferBatch(message)).toBe(message);
  });

  it('não repete a mesma recusa de transferência após nova tentativa do provedor', async () => {
    const transfer = {
      name: 'create_transaction',
      args: { type: 'TRANSFER', description: 'QA', amountBRL: 10, date: '2026-12-17' },
    };
    scriptedResponses = [
      { text: '', toolCalls: [transfer, { name: 'update_user_preferences', args: { density: 'COMPACT' } }] },
      { text: '', toolCalls: [transfer] },
    ];
    const result = await runLoop('Prepare uma transferência e densidade compacta.');
    expect(result.unrelayedErrors).toEqual([expect.stringMatching(/apenas uma conta ativa/)]);
  });

  it('complementa uma recusa genérica sem perder as demais informações', async () => {
    const message = 'A compra aguarda confirmação. A transferência ficou fora do lote.';
    const reply = await transferBatch(message);
    expect(reply).toContain(message);
    expect(reply.match(/apenas uma conta ativa/g)).toHaveLength(1);
  });

  it('diferencia a ausência de contas de uma única conta ativa', async () => {
    const active = await prisma.account.findFirstOrThrow({ where: { userId, isArchived: false } });
    await prisma.account.update({ where: { id: active.id }, data: { isArchived: true } });
    try {
      const message = 'Transferência não preparada porque não há nenhuma conta ativa.';
      expect(await transferBatch(message)).toBe(message);
      expect(await transferBatch('Não preparei a transferência porque só há uma conta ativa.')).toContain(
        'não há nenhuma conta ativa',
      );
    } finally {
      await prisma.account.update({ where: { id: active.id }, data: { isArchived: false } });
    }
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

  const mixed =
    'Prepare em lote apenas prévias para confirmação posterior: uma nova regra semanal QA Feira de R$ 12,50 toda sexta a partir de 18/12/2026 como despesa, uma regra de despesa quinzenal QA Transporte de R$ 25 a partir de 19/12/2026 e uma regra anual QA Anuidade de R$ 50 a partir de 20/12/2026. Não salve.';
  const rules = [
    { description: 'QA Feira', frequency: 'WEEKLY', anchorDate: '2026-12-18', amountBRL: 12.5 },
    { description: 'QA Transporte', frequency: 'BIWEEKLY', anchorDate: '2026-12-19', amountBRL: 25 },
    { description: 'QA Anuidade', frequency: 'YEARLY', anchorDate: '2026-12-20', amountBRL: 50 },
  ].map((args) => ({ name: 'upsert_static_rule', args: { ...args, type: 'EXPENSE' } }));

  it('valida a frequência por regra nas duas fases mesmo quando o provedor muda a ordem', async () => {
    const toolCalls = [rules[2], rules[0], rules[1]];
    scriptedResponses = [{ text: '', toolCalls }];
    const result = await runLoop(mixed);
    expect(result.actionTools).toEqual(toolCalls);
    const payload = await composeAgentTurnFromTools({
      userId,
      userMessage: mixed,
      runId: crypto.randomUUID(),
      interactionMode: 'FAST',
      contentBlocks: [],
      actionTools: result.actionTools,
      llmNarrative: '',
      executionMode: 'LIVE_AGENT_TOOLS',
      providerLabel: 'OpenAI',
      modelLabel: 'Teste',
      systemSources: [],
      apiWarning: null,
    });
    expect(payload.pendingMutation?.batchItems?.map((item) => item.beforePreview[0].value)).toEqual([
      'Nova regra anual',
      'Nova regra semanal',
      'Nova regra quinzenal',
    ]);
    expect(await prisma.recurrenceRule.count({ where: { userId } })).toBe(0);
  });

  it('recusa frequência trocada mesmo quando ela pertence a outra regra do lote', async () => {
    scriptedResponses = [
      { text: '', toolCalls: [{ ...rules[1], args: { ...rules[1].args, frequency: 'WEEKLY' } }] },
    ];
    expect((await runLoop(mixed)).actionTools).toEqual([]);
  });

  it('recupera a densidade omitida e corrige a afirmação de gravação imediata sem alterar preferências', async () => {
    const buy = {
      name: 'create_transaction',
      args: { type: 'EXPENSE', description: 'QA', amountBRL: 90, date: '2026-12-17' },
    };
    scriptedResponses = [
      { text: '', toolCalls: [buy] },
      {
        text: 'Densidade compacta: não foi alterada. Essa ação aplica a preferência imediatamente.',
        toolCalls: [],
      },
    ];
    const before = await prisma.userSettings.findUnique({ where: { userId } });
    const result = await runLoop(
      'Prepare em lote uma transferência de R$ 10, uma compra de R$ 90 e altere a densidade para compacta. Sem salvar.',
    );
    expect(result.actionTools).toEqual([
      buy,
      { name: 'update_user_preferences', args: { density: 'COMPACT' } },
    ]);
    expect(result.finalNarrative).not.toContain('imediatamente');
    expect(result.finalNarrative).toMatch(/confirma/i);
    expect(result.unrelayedErrors.join(' ')).toMatch(/apenas uma conta ativa/);
    expect(result.unrelayedErrors.join(' ')).not.toMatch(/densidade/);
    expect(await prisma.userSettings.findUnique({ where: { userId } })).toEqual(before);
  });

  it.each([
    'Como alterar a densidade para compacta?',
    'Não altere a densidade para compacta.',
    'Altere a densidade para compacta ou confortável.',
    'Prepare uma compra sem mudar a densidade para compacta.',
  ])('não cria uma prévia de densidade para %s', async (message) => {
    scriptedResponses = [{ text: '', toolCalls: [] }];
    expect((await runLoop(message)).actionTools).toEqual([]);
  });

  it('mantém uma única prévia quando o modelo chama a ferramenta e descreve o efeito incorretamente', async () => {
    const tool = { name: 'update_user_preferences', args: { density: 'COMFORTABLE' } };
    scriptedResponses = [{ text: 'A densidade é aplicada imediatamente.', toolCalls: [tool] }];
    const result = await runLoop('Sem salvar, altere a densidade para confortável.');
    expect(result.actionTools).toEqual([tool]);
    expect(result.finalNarrative).toMatch(/confirma/);
    expect(result.finalNarrative).not.toMatch(/imediatamente/);
  });
  it('mantém o bloqueio de uma regra sem data inicial e não assume frequência de outra regra', async () => {
    scriptedResponses = [
      {
        text: '',
        toolCalls: [
          { ...rules[0], args: { ...rules[0].args, anchorDate: undefined } },
          { ...rules[1], args: { ...rules[1].args, description: 'Não solicitada' } },
        ],
      },
    ];
    const result = await runLoop(mixed);
    expect(result.actionTools).toEqual([]);
    expect(result.unrelayedErrors.join(' ')).toMatch(/data inicial/);
  });

  it('preserva nomes compostos e aceita a frequência depois do nome', async () => {
    const bills = { ...rules[0], args: { ...rules[0].args, description: 'Água e luz' } };
    scriptedResponses = [{ text: '', toolCalls: [bills, rules[2]] }];
    const result = await runLoop(
      'Crie Água e luz semanal de R$ 12,50 a partir de 18/12/2026 e QA Anuidade anual de R$ 50 a partir de 20/12/2026.',
    );
    expect(result.actionTools).toEqual([bills, rules[2]]);
  });
});
