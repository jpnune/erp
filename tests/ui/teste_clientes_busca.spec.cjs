const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Clientes: Busca e Ordenação', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  if (await page.isVisible('text=Acessar Sistema')) {
    await page.fill('#login-input', 'admin');
    await page.fill('#senha-input', 'admin123');
    await page.click('#login-btn');
  }

  await page.click('nav >> text=Clientes');

  // 1. Testar Busca por Termo Inexistente
  await page.fill('input[placeholder*="Buscar"]', 'CLIENTE-FANTASMA-NAO-EXISTE');
  await page.waitForTimeout(1000);
  await expect(page.locator('text=Nenhum cliente')).toBeVisible();

  // 2. Testar Busca por Termo Existente (usando o prefixo dos testes)
  await page.fill('input[placeholder*="Buscar"]', 'CLIENTE-TESTE');
  await page.waitForTimeout(1000);
  const rows = await page.locator('tbody tr').count();
  expect(rows).toBeGreaterThan(0);

  // 3. Testar Ordenação (clicar no header Nome)
  await page.click('th:has-text("Nome do Cliente")');
  await page.waitForTimeout(500);
  
  await electronApp.close();
});
