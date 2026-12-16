import { test, expect } from '@playwright/test';

test.describe('E2E: Responsividade Mobile — Bottom Nav, Período Mobile e ação central', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('renderiza navegação inferior mobile, alterna abas e abre Novo Lançamento pelo botão central', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Verificar seletores de período mobile
    await expect(page.getByLabel('Selecionar Mês Mobile')).toBeVisible();
    await expect(page.getByLabel('Selecionar Ano Mobile')).toBeVisible();

    // 2. Verificar barra de navegação inferior mobile
    const mobileNav = page.locator('nav');
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole('button', { name: 'Início' })).toBeVisible();
    await expect(mobileNav.getByRole('button')).toHaveCount(5);
    await mobileNav.getByRole('button', { name: 'Bens' }).click();
    await expect(page.getByRole('heading', { name: 'Renovação de bens' })).toBeVisible();
    const more = mobileNav.getByRole('button', { name: 'Mais' });
    await more.click();
    const menu = page.getByRole('dialog', { name: 'Mais opções' });
    await menu.getByRole('button', { name: /Contas/ }).click();
    await expect(page.getByRole('heading', { name: 'Contas', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nova conta' })).toBeVisible();
    await more.click();
    await menu.getByRole('button', { name: /Copiloto IA/ }).click();
    await expect(page.locator('main')).toContainText(/O que você quer entender/i);

    // 4. Abrir modal de Novo Lançamento pelo botão central
    await page.getByRole('button', { name: 'Novo Lançamento' }).click();
    await expect(page.getByText('Novo Lançamento Financeiro')).toBeVisible();
  });

  test('garante ausência de overflow horizontal e altura válida em telas estreitas e baixas (360x740 e 375x667)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');

    // Botões utilitários do header devem caber dentro de 360px
    for (const label of ['Alternar Modo Privacidade', 'Alternar Tema', 'Abrir Configurações']) {
      const btn = page.getByRole('button', { name: label });
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    }

    // Todas as abas são acessíveis sem rolagem lateral
    const mobileNav = page.locator('nav');
    for (const tabName of ['Início', 'Importar extratos', 'Copiloto IA', 'Comparar', 'Metas', 'Previsão', 'Contas', 'Bens', 'Extrato']) {
      const direct = ['Início', 'Extrato', 'Bens'].includes(tabName);
      if (!direct) await mobileNav.getByRole('button', { name: 'Mais' }).click();
      const area = direct ? mobileNav : page.getByRole('dialog', { name: 'Mais opções' });
      const tabBtn = area.getByRole('button', { name: new RegExp('^' + tabName) });
      const box = await tabBtn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);
      await tabBtn.click();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    }

    // Verificar altura do Assistente IA Flutuante em tela baixa (iPhone SE 375x667)
    await page.setViewportSize({ width: 375, height: 667 });
    await page.getByRole('button', { name: 'Abrir Assistente IA' }).click();
    const chatPanel = page.locator('[data-agent-chat-panel="true"]');
    await expect(chatPanel).toBeVisible();
    const chatBox = await chatPanel.boundingBox();
    expect(chatBox).not.toBeNull();
    expect(chatBox!.y).toBeGreaterThanOrEqual(0);
    expect(chatBox!.y + chatBox!.height).toBeLessThanOrEqual(667);
  });
});
