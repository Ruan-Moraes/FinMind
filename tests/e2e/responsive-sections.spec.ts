import { expect, test } from '@playwright/test';

test('as seções se adaptam a telas estreitas e ao tablet', async ({ page }) => {
  await page.goto('/');
  for (const tab of ['overview', 'goals', 'forecast', 'accounts', 'transactions', 'renewals', 'comparison', 'ai', 'import']) {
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
  await expect(page.locator('#limits')).toBeVisible();
  await expect(page.locator('[data-agent-id="goals.section.goals"]')).toHaveCount(0);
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

test('navegação lateral, troca de ano e faixa do tablet', async ({ page }) => {
  await page.goto('/?month=12&year=2026');
  const nav = page.getByRole('navigation', { name: 'Seções do FinMind' });
  await expect(nav.getByRole('button')).toHaveCount(9);
  await page.getByRole('button', { name: 'Ir ao mês seguinte' }).click();
  await expect(page.locator('[data-agent-id="header.period.year"]')).toHaveValue('2027');
  await expect(page.locator('[data-agent-id="header.period.month"]')).toHaveValue('1');
  await page.getByRole('button', { name: 'Ir ao mês anterior' }).click();
  await expect(page.locator('[data-agent-id="header.period.year"]')).toHaveValue('2026');
  await expect(page.locator('[data-agent-id="header.period.month"]')).toHaveValue('12');
  for (const width of [640, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    const bounds = await nav.boundingBox();
    const content = await page.locator('main').boundingBox();
    if (width >= 1280) expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(content!.x);
    else expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(content!.y);
    expect(await nav.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test('valores longos mantêm os centavos na mesma linha no celular', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-agent-id="nav.tab.forecast"]').click();
  const balances = page.locator('.fm-total .fm-number');
  await expect(balances).toHaveCount(2);
  await page.setViewportSize({ width: 320, height: 700 });
  const lines = await balances.evaluateAll(elements => elements.map(element => {
    element.textContent = 'R$ 123.456,78';
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  }));
  expect(lines).toEqual([1, 1]);
});
