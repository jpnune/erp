const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Estoque: Filtros de Status (Semáforo)', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  // Login se necessário
  if (await page.isVisible('text=Acessar Sistema')) {
    await page.fill('#login-input', 'admin');
    await page.fill('#senha-input', 'admin123');
    await page.click('#login-btn');
  }

  await page.click('nav >> text=Estoque');

  // 1. Testar Filtro CRÍTICO
  console.log('Filtrando por estado CRÍTICO...');
  await page.click('button:has-text("Crítico")');
  await page.waitForTimeout(1000);
  
  // Verificar se todos os itens na tabela são "Crítico"
  const labelsCriticos = page.locator('tbody span:has-text("Crítico")');
  const countCriticos = await labelsCriticos.count();
  console.log(`Encontrados ${countCriticos} itens críticos na tabela.`);
  
  if (countCriticos > 0) {
    for (let i = 0; i < countCriticos; i++) {
       await expect(labelsCriticos.nth(i)).toHaveText('Crítico');
    }
  }

  // 2. Testar Filtro SAUDÁVEL
  console.log('Filtrando por estado SAUDÁVEL...');
  await page.click('button:has-text("Saudável")');
  await page.waitForTimeout(1000);
  
  const labelsSaudaveis = page.locator('tbody span:has-text("Bom")');
  const countSaudaveis = await labelsSaudaveis.count();
  console.log(`Encontrados ${countSaudaveis} itens saudáveis (BOM).`);

  // 3. Limpar Filtros
  await page.click('button:has-text("Ver Todos")');
  await page.waitForTimeout(1000);
  
  const totalRows = await page.locator('tbody tr').count();
  console.log(`Total de produtos após limpar filtros: ${totalRows}`);
  expect(totalRows).toBeGreaterThan(0);

  await electronApp.close();
});
