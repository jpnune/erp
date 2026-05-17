const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Estoque: Ajuste de Entrada e Saída', async () => {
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

  await page.click('nav >> text=Estoque');

  // Selecionar o primeiro produto
  const row = page.locator('tbody tr').first();
  const nomeProduto = await row.locator('td').nth(1).locator('p').innerText();
  const estoqueInicial = parseInt(await row.locator('td').nth(5).innerText());
  console.log(`Produto: ${nomeProduto} | Estoque Inicial: ${estoqueInicial}`);

  // 1. Testar ENTRADA
  await row.locator('button >> .lucide-plus').click();
  await page.waitForSelector('text=Movimentar Estoque');
  
  await page.click('button:has-text("Entrada")');
  await page.fill('input[type="number"]', '5');
  await page.fill('input[placeholder*="Ex: Chegada"]', 'Teste Automatizado: Entrada');
  await page.click('button:has-text("Confirmar Entrada")');
  
  await page.waitForTimeout(2000); // Esperar atualização
  
  const estoqueAposEntrada = parseInt(await row.locator('td').nth(5).innerText());
  console.log(`Estoque após entrada: ${estoqueAposEntrada}`);
  expect(estoqueAposEntrada).toBe(estoqueInicial + 5);

  // 2. Testar SAÍDA
  await row.locator('button >> .lucide-plus').click();
  await page.click('button:has-text("Saída")');
  await page.fill('input[type="number"]', '3');
  await page.fill('input[placeholder*="Ex: Chegada"]', 'Teste Automatizado: Saída');
  await page.click('button:has-text("Confirmar Saída")');
  
  await page.waitForTimeout(2000);
  
  const estoqueFinal = parseInt(await row.locator('td').nth(5).innerText());
  console.log(`Estoque após saída: ${estoqueFinal}`);
  expect(estoqueFinal).toBe(estoqueAposEntrada - 3);

  await electronApp.close();
});
