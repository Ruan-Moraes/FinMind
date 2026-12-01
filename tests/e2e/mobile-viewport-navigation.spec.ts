import { test, expect } from '@playwright/test';

test.describe('E2E: Responsividade Mobile — Bottom Nav, Período Mobile e FAB', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('renderiza navegação inferior mobile, alterna abas e abre Novo Lançamento pelo FAB', async ({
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
    await expect(mobileNav.getByRole('button', { name: 'IA' })).toBeVisible();
    await expect(mobileNav.getByRole('button', { name: 'Comparar' })).toBeVisible();
    await expect(mobileNav.getByRole('button', { name: 'Metas' })).toBeVisible();
    await expect(mobileNav.getByRole('button', { name: 'Previsão' })).toBeVisible();
    await expect(mobileNav.getByRole('button', { name: 'Contas' })).toBeVisible();
    await expect(mobileNav.getByRole('button', { name: 'Extrato' })).toBeVisible();

    // 3. Navegar para Contas e IA pela barra mobile
    await mobileNav.getByRole('button', { name: 'Contas' }).click();
    await expect(page.locator('main')).toContainText(/Contas Bancárias/i);

    await mobileNav.getByRole('button', { name: 'IA' }).click();
    await expect(page.locator('main')).toContainText(/Conciliação Inteligente/i);

    // 4. Abrir modal de Novo Lançamento pelo botão flutuante mobile (+ Lançar)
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

    // Todas as 7 abas da barra inferior cabem sem estourar 360px
    const mobileNav = page.locator('nav');
    for (const tabName of ['Início', 'IA', 'Comparar', 'Metas', 'Previsão', 'Contas', 'Extrato']) {
      const tabBtn = mobileNav.getByRole('button', { name: tabName });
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
