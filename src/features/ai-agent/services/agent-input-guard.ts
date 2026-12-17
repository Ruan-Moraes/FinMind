import { ZodError } from 'zod';
import type { ProviderToolCallResult } from './agent-tool-provider-client';

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const preferences: Record<string, RegExp> = {
  theme: /\b(tema|escuro|claro|dark|light|theme)\b/,
  density: /\b(densidade|compact[ao]|confortavel|density)\b/,
  hideValuesByDefault: /privacidade|(?:ocult|escond|exib|mostr|escond|mascar)\w* (?:os )?(?:valores|saldos)/,
  fiscalMonthStartDay: /ciclo|mes fiscal|inicio do mes|mes comec/,
  holidayState: /\b(uf|estado)\b/,
  holidayCity: /cidade|municipio/,
};
export function guardInput(call: ProviderToolCallResult, message: string) {
  const text = normalize(message);
  const args = Object.fromEntries(
    Object.entries(call.args).filter(([key, value]) => {
      if (call.name === 'update_user_preferences') {
        if (!Object.hasOwn(preferences, key)) return false;
        const match = preferences[key]?.exec(text);
        if (!match || /(?:sem|nao|exceto|mantenha|preserve)\b[^,.;]{0,30}$/.test(text.slice(0, match.index)))
          return false;
      }
      if (
        call.name === 'update_transaction' &&
        call.args.transactionId &&
        key === 'matchAmountBRL' &&
        value === 0
      )
        return false;
      if (['amountBRL', 'parentName', 'anchorDate', 'frequency', 'holidayCity', 'holidayState'].includes(key))
        return true;
      return value != null && !(typeof value === 'string' && !value.trim());
    }),
  );
  if (call.name === 'update_user_preferences' && !Object.keys(args).length)
    throw Error('Qual preferência e qual valor deseja alterar?');
  if (call.name === 'update_user_preferences') {
    if (
      args.density &&
      ((/compact[ao]/.test(text) && args.density !== 'COMPACT') ||
        (/confortavel/.test(text) && args.density !== 'COMFORTABLE'))
    )
      throw Error('Confirme a densidade desejada.');
    if (
      args.fiscalMonthStartDay !== undefined &&
      !text.match(/\d+/g)?.includes(String(args.fiscalMonthStartDay))
    )
      throw Error('Qual é o dia de início do ciclo?');
  }
  if (call.name === 'pay_credit_card_invoice' && args.amountBRL !== undefined) {
    const values = [...text.matchAll(/(?:r\$\s*)?(\d+(?:\.\d{3})*(?:[.,]\d{1,2})?)(?=\s*reais\b|\b)/g)].map(
      (m) => Number(m[1].replace(/\.(?=\d{3})/g, '').replace(',', '.')),
    );
    if (!values.includes(Number(args.amountBRL)))
      throw Error('O valor não confere com o pedido. Confirme o pagamento em reais.');
  }
  if (
    call.name === 'categorize_transactions' &&
    Array.isArray(args.transactionIds) &&
    args.transactionIds.length
  ) {
    if (args.month === 0 && args.year === 0) {
      delete args.month;
      delete args.year;
    }
    if (!/futur|memorize|aprenda|proximas importacoes/.test(text)) args.rememberForFuture = false;
  }
  if (call.name === 'upsert_category' && /subcategoria/.test(text) && !args.parentName)
    throw Error('Informe a categoria principal da subcategoria.');
  if (call.name === 'upsert_static_rule') {
    const requested = /semanal|toda semana/.test(text)
      ? 'WEEKLY'
      : /quinzenal|cada 15 dias/.test(text)
        ? 'BIWEEKLY'
        : /anual|todo ano/.test(text)
          ? 'YEARLY'
          : null;
    if (requested && requested !== args.frequency)
      throw Error('Confirme a frequência solicitada e a data inicial.');
  }
  if (
    call.name === 'pay_credit_card_invoice' &&
    args.amountBRL === undefined &&
    /parcial|parte da|r\$|\breais\b/.test(text)
  )
    throw Error('Informe o valor do pagamento parcial em reais.');
  return args;
}
export function toolError(err: unknown) {
  if (err instanceof ZodError) {
    const fields = err.issues.flatMap((i) => (i.code === 'unrecognized_keys' ? i.keys : i.path.map(String)));
    return (
      'Confira os campos da solicitação' +
      (fields.length ? ' (' + [...new Set(fields)].join(', ') + ')' : '') +
      '. Informe apenas valores válidos e omita campos opcionais não solicitados.'
    );
  }
  if (err instanceof Error && !/prisma|invocation|sql_error|database|stack trace/i.test(err.message))
    return err.message;
  return 'Não consegui validar os dados. Consulte os registros e tente novamente.';
}

export function missingSteps(message: string, calls: ProviderToolCallResult[]) {
  const text = normalize(message);
  const tasks: [RegExp, string, (c: ProviderToolCallResult) => boolean][] = [
    [
      /transferencia|transfir|transferir/,
      'transferência',
      (c) => c.name === 'create_transaction' && c.args.type === 'TRANSFER',
    ],
    [
      /compra|parcelad|\d+ parcelas/,
      'compra',
      (c) => c.name === 'create_transaction' && c.args.type === 'EXPENSE',
    ],
    [preferences.density, 'densidade', (c) => c.name === 'update_user_preferences' && !!c.args.density],
    [/orcamento/, 'orçamento', (c) => c.name.endsWith('_budget')],
    [/regra fixa|recorrencia/, 'recorrência', (c) => c.name.includes('static_rule')],
    [/pague|pagar a fatura|pagamento parcial/, 'pagamento', (c) => c.name === 'pay_credit_card_invoice'],
    [/subcategoria/, 'subcategoria', (c) => c.name === 'upsert_category' && !!c.args.parentName],
  ];
  const requested = tasks.filter(([pattern]) => pattern.test(text));
  return requested.length < 2
    ? []
    : requested.filter(([, , done]) => !calls.some(done)).map(([, name]) => name);
}
