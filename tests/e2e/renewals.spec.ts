import { test, expect } from '@playwright/test';
import { ensureValuesVisible } from '../helpers/e2e-ui';
import { prisma } from '@/shared/lib/prisma';

test('simula, salva e reinicia o ciclo preservando a troca no celular', async ({ page }) => {
  const name = 'PC E2E ' + crypto.randomUUID();
  const open = async () => {
    await page.goto('/');
    await ensureValuesVisible(page);
    await page.getByRole('button', { name: /Renovação patrimonial/i }).click();
  };
  const panel = page.getByRole('region', { name: 'Renovação patrimonial' });
  const click = (name: string) => page.getByRole('button', { name, exact:true }).click();
  await open();
  test.skip(await panel.locator('article, details').count() > 0, 'Preserva plano existente');
  try {
    await click('Adicionar bem');
    await page.getByLabel('Bem ou componente').fill(name);
    await page.getByLabel(/Preço equivalente/).fill('10000');
    await page.getByText('Custos e rendimentos').click();
    await page.getByLabel(/Alta de preços/).fill('5');
    await click('Aplicar à simulação');
    await expect(panel).toContainText('212,72');
    await page.getByLabel(/Disponível por mês/).fill('100');
    await expect(panel).toContainText('112,72');
    await click('Salvar plano');
    await expect(panel.getByText('Simulação não salva')).toHaveCount(0);
    await open();
    await page.setViewportSize({ width: 390, height: 844 });
    await panel.locator('article summary').click();
    await click('Registrar troca');
    await page.getByLabel(/Novo bem/).fill('Sucessor');
    await page.getByLabel(/Preço equivalente/).fill('8500');
    await page.getByLabel(/Valor pago/).fill('8200');
    await click('Incluir novo ciclo');
    await click('Salvar plano');
    await expect(panel.getByText('Simulação não salva')).toHaveCount(0);
    await panel.getByText(/Histórico de trocas/).click();
    await expect(panel.getByText(/Compra.*8.200/)).toBeVisible();
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  } finally {
    await prisma.renewalPlan.deleteMany({ where:{ payload:{ contains:name } } });
  }
});
