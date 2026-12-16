import { expect, test } from '@playwright/test';

test('o menu e o histórico preservam a tela sem misturar tarefas', async ({ page }) => {
  await page.goto('/');
  for (const group of [
    ['accounts', 'cards'], ['transactions', 'categories'], ['goals', 'fixed', 'budgets'],
    ['forecast', 'targets'], ['ai', 'reports', 'providers', 'audit'],
  ]) {
    for (const tab of group) {
      await page.setViewportSize({ width: 1366, height: 850 });
      await page.locator('[data-agent-id="nav.tab.' + tab + '"]').click();
      await expect(page).toHaveURL(new RegExp('tela=' + tab));
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main input[type=file]')).toHaveCount(0);
      for (const width of [320, 390, 768]) {
        await page.setViewportSize({ width, height: 720 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: tab }).toBe(width);
      }
    }
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Atividade do Copiloto' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Conexões de IA' })).toBeVisible();
});

test('o Copiloto mantém o rascunho e Importar funciona no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?tela=ai');
  const input = page.getByLabel('Campo de mensagem do assistente IA');
  await expect(input).toBeVisible();
  await expect(page.locator('nav')).toBeVisible();
  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 667 });
    const footer = await page.locator('nav').boundingBox();
    const composer = await input.boundingBox();
    expect(composer!.y + composer!.height).toBeLessThanOrEqual(footer!.y);
  }
  await input.fill('Quanto gastei?');
  await page.getByRole('button', { name: 'Diagnóstico', exact: true }).click();
  await expect(input).toHaveCount(0);
  await page.getByRole('button', { name: 'Conversa', exact: true }).click();
  await expect(input).toHaveValue('Quanto gastei?');
  await page.getByRole('button', { name: 'Extrato', exact: true }).click();
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Importar extratos' })).toBeVisible();
  await page.getByRole('button', { name: 'Colar extrato' }).click();
  await expect(page.getByLabel('Texto do extrato')).toBeVisible();
  await expect(page.locator('[data-agent-id="ai.panel.providers"]')).toHaveCount(0);
});
