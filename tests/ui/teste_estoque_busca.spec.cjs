const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Estoque: Busca de Produtos', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  // Login Automático
  if (await page.isVisible('text=Acessar Sistema')) {
    await page.fill('#login-input', 'admin');
    await page.fill('#senha-input', 'admin123');
    await page.click('#login-btn');
  }

  // Navegar para Estoque
  await page.click('nav >> text=Estoque');
  await page.waitForSelector('h1:has-text("CONTROLE DE ESTOQUE")');

  // Obter termo dinamicamente a partir do primeiro produto real na tabela
  const primeiroNomeCompleto = await page.locator('tr').nth(1).locator('td').nth(0).innerText();
  const termoBusca = primeiroNomeCompleto.split('\n')[0].trim();
  console.log(`Termo de busca dinâmico identificado: "${termoBusca}"`);

  const searchInput = page.locator('input[placeholder*="Nome, SKU"]');
  await searchInput.fill(termoBusca);
  await page.waitForTimeout(1000); // Debounce do sistema

  // Verificar se os resultados contêm o termo
  const rows = page.locator(`tr:has-text("${termoBusca}")`);
  const count = await rows.count();
  console.log(`Encontrados ${count} produtos com o termo "${termoBusca}"`);
  expect(count).toBeGreaterThan(0);

  // Testar Busca por SKU (específico)
  const skuParaBuscar = await page.locator('tr').nth(1).locator('td').nth(2).innerText();
  console.log(`Buscando SKU específico: ${skuParaBuscar}`);
  await searchInput.clear();
  await searchInput.fill(skuParaBuscar);
  await page.waitForTimeout(1000);
  
  await expect(page.locator(`tr:has-text("${skuParaBuscar}")`)).toBeVisible();

  await electronApp.close();
});
