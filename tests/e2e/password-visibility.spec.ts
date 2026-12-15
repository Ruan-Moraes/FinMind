import { expect, test } from '@playwright/test';

test('cadastro mantém independentes a senha e sua confirmação', async ({ page }) => {
  test.skip(process.env.REQUIRE_AUTH !== 'true' || !process.env.AUTH_SETUP_TOKEN,
    'Requer banco sem titular e convite de cadastro configurado');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const password = page.locator('#login-password');
  await password.fill('teste-de-visibilidade');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('link', { name: 'Cadastrar com convite' }).click();
  const confirmation = page.locator('#registration-password-confirmation');
  await expect(confirmation).toHaveAttribute('type', 'password');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('');
  await password.fill('teste-de-visibilidade');
  await confirmation.fill('teste-de-visibilidade');
  await page.getByRole('button', { name: 'Mostrar confirmação da senha' }).press('Enter');
  await expect(confirmation).toHaveAttribute('type', 'text');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar confirmação da senha' }).click();
  await expect(confirmation).toHaveAttribute('type', 'password');
  await expect(confirmation).toHaveValue('teste-de-visibilidade');
  await expect(password).toHaveAttribute('type', 'text');
  await expect(page.locator('#registration-invitation')).toHaveAttribute('type', 'password');
  await page.getByRole('link', { name: 'Voltar para o login' }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(password).toHaveAttribute('type', 'password');
});
