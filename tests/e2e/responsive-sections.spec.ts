import { expect, test } from '@playwright/test';

test('as oito abas se adaptam a telas estreitas e ao tablet', async ({ page }) => {
  await page.goto('/');
  for (const tab of ['overview', 'goals', 'forecast', 'accounts', 'transactions', 'renewals', 'comparison', 'ai']) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('[data-agent-id="nav.tab.' + tab + '"]').click();
    await expect(page.locator('main h1').first()).toBeVisible();
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth),
        { message: tab + ' a ' + width + ' px' }).toBe(width);
    }
  }
});

test('os atalhos navegam sem esconder o título e a busca pode ser limpa', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-agent-id="nav.tab.goals"]').click();
  await page.getByRole('button', { name: 'Limites', exact: true }).click();
  await expect(page.locator('#limits')).toBeFocused();
  const header = await page.locator('header').boundingBox();
  const section = await page.locator('#limits').boundingBox();
  expect(section!.y).toBeGreaterThanOrEqual(header!.height - 1);
  await page.locator('[data-agent-id="nav.tab.transactions"]').click();
  const search = page.getByLabel('Buscar descrição ou tag');
  await search.fill('viagem');
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toHaveCount(0);
});
