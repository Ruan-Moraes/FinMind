import { expect, test } from '@playwright/test';

for (const width of [375, 1366]) {
  test('bloqueia a página e preserva a posição em modais empilhados a ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 667 });
    await page.goto('/');
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 260));
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Abrir Configurações' }).click();
    const dialog = page.getByRole('dialog', { name: /Configurações/ });
    const body = dialog.locator('[data-agent-modal-body]');
    await expect(body).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
    await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
    await body.hover();
    await page.mouse.wheel(0, 320);
    await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await dialog.getByRole('button', { name: 'Calendário de Feriados' }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
    await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await body.hover();
    await page.mouse.wheel(0, 750);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'auto');
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await page.mouse.wheel(0, -250);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(y);
  });
}
