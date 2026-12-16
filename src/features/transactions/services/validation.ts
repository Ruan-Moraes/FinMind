import type { Prisma } from '@prisma/client';
export function mutationError(e: unknown) {
  return {
    ok: false as const,
    error:
      e instanceof Error && e.name === 'Error'
        ? e.message
        : 'Não foi possível gravar. Confira os dados e tente novamente.',
  };
}
export async function validateTargets(
  db: Prisma.TransactionClient,
  userId: string,
  p: {
    paymentTarget: string;
    type: string;
    sourceAccountId?: string;
    destinationAccountId?: string;
    creditCardId?: string;
    categoryId?: string;
  },
) {
  if (
    p.categoryId &&
    p.type !== 'TRANSFER' &&
    !(await db.category.count({ where: { id: p.categoryId, userId } }))
  )
    throw new Error('Categoria inválida.');
  if (p.type === 'EXPENSE' && p.paymentTarget === 'CREDIT_CARD') {
    if (!p.creditCardId) throw new Error('Selecione o cartão.');
    return;
  }
  const ids = p.type === 'TRANSFER' ? [p.sourceAccountId, p.destinationAccountId] : [p.sourceAccountId];
  if (
    ids.some((id) => !id) ||
    (await db.account.count({ where: { id: { in: ids as string[] }, userId, isArchived: false } })) !==
      ids.length
  )
    throw new Error(
      p.type === 'TRANSFER' ? 'Escolha duas contas ativas diferentes.' : 'Selecione uma conta ativa.',
    );
}
