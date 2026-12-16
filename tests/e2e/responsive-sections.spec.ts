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

test('filtros recolhidos indicam a seleção e permitem limpar no celular', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/?tela=transactions');
  const toggle = page.getByRole('button', { name: /^Filtros/ });
  const filters = page.locator('#extrato-filtros');
  await expect(filters).toBeHidden();
  await toggle.click();
  await expect(filters).toBeVisible();
  await filters.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Apenas Receitas' }).click();
  await toggle.click();
  await expect(filters).toBeHidden();
  await expect(toggle).toContainText('1');
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(toggle).toHaveText('Filtros');
  await page.setViewportSize({ width: 1200, height: 820 });
  await expect(filters.getByRole('combobox').first()).toBeVisible();
  await expect(filters.locator('select').first()).toHaveValue('ALL');
});

test('cancelar uma previsão descarta o rascunho e mantém o resumo', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?tela=forecast');
  await page.getByRole('button', { name: 'Gasto previsto', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Gasto', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await dialog.locator('#forecast-title').fill('Rascunho');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Saldo projetado', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ganho previsto', exact: true }).click();
  await expect(dialog.locator('#forecast-title')).toHaveValue('');
  await expect(dialog.getByRole('button', { name: 'Ganho', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('o item ativo continua separado dos vizinhos no menu e nas abas', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 720 });
  await page.goto('/?tela=import');
  const nav = page.getByRole('navigation', { name: 'Seções do FinMind' });
  const extrato = nav.locator('[data-agent-id="nav.tab.transactions"]');
  await extrato.hover();
  await expect(nav.locator('[data-agent-id="nav.tab.import"]')).toHaveAttribute('aria-current', 'page');
  const gaps = await nav.locator('button + button').evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().top - button.previousElementSibling!.getBoundingClientRect().bottom)
  );
  expect(gaps).toHaveLength(6);
  expect(gaps.every(gap => gap >= 4 && gap === gaps[0])).toBe(true);
  await nav.locator('[data-agent-id="nav.tab.ai"]').click();
  const subnav = page.getByRole('navigation', { name: 'Nesta seção' });
  await expect(subnav.getByRole('button')).toHaveCount(4);
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 720 });
    const menus = [subnav];
    if (width < 640) menus.push(page.getByRole('navigation', { name: 'Menu principal' }));
    for (const menu of menus) {
      await expect(menu).toBeVisible();
      expect(await menu.evaluate(el => {
        const items = Array.from(el.querySelectorAll('button'), b => b.getBoundingClientRect());
        return el.scrollWidth <= el.clientWidth && items.length > 1 &&
          items.slice(1).every((item, i) => item.left - items[i].right >= 4);
      }), 'espaço entre botões em ' + width + 'px').toBe(true);
    }
  }
});
