const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Gestão de Produtos: Busca por Público', async () => {
  test.setTimeout(120000); // 2 minutos
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  // Login Automático
  if (await page.isVisible('text=Acessar Sistema')) {
    await page.fill('#login-input, input[type="text"]', 'admin');
    await page.fill('#senha-input, input[type="password"]', 'admin123');
    await page.click('#login-btn, button[type="submit"]');
  }

  // Aguardar carregamento do Dashboard
  await page.waitForSelector('text=Dashboard', { timeout: 15000 });

  const ts = Date.now();
  const nomeProduto = `PROD-PUB-${ts}`;

  // --- PASSO 1: Cadastrar Produto com Público "Infantil" ---
  console.log(`Cadastrando produto: "${nomeProduto}" com público "Infantil"`);
  await page.click('nav >> text=Produtos');
  await page.waitForSelector('#btn-novo-produto', { state: 'visible' });
  await page.click('#btn-novo-produto');
  
  // Esperar o modal abrir
  const modalCadastro = page.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
  await modalCadastro.waitFor({ state: 'visible', timeout: 15000 });

  await page.fill('#prod-nome', nomeProduto);

  // Fluxo de Cadastro Dinâmico da nova Categoria
  await page.click('button[title="Cadastrar Nova Categoria"]');
  await page.fill('input[placeholder="Digite o nome..."]', 'TESTE-PUBLICO');
  await page.click('#btn-salvar-atributo');
  await page.waitForTimeout(1000);
  await page.fill('#prod-venda', '35.00');
  await page.fill('#prod-estoque', '20');
  
  // Clicar especificamente no botão de Público "Infantil" (usando a classe h-full exclusiva do grid de público)
  const btnPublicoInfantil = page.locator('button:has-text("Infantil").h-full');
  await btnPublicoInfantil.click();
  
  await page.click('button:has-text("Cadastrar Produto")');
  await modalCadastro.waitFor({ state: 'hidden', timeout: 15000 });
  console.log('✅ Produto infantil cadastrado com sucesso!');

  // --- PASSO 2: Buscar por "infantil" na barra de pesquisas da tela de Produtos ---
  console.log('Pesquisando por "infantil" na barra de buscas...');
  const searchInput = page.locator('input[placeholder*="Pesquisar por"]');
  await searchInput.fill('infantil');
  await page.waitForTimeout(1500); // Aguardar debounce/atualização do React

  // --- PASSO 3: Validar que o produto é exibido filtrado pelo público ---
  console.log('Validando resultados da busca por público...');
  
  // O container de "Nenhum Produto" não deve estar visível
  await expect(page.locator('text=Nenhum produto')).not.toBeVisible();

  // O produto infantil cadastrado deve estar visível na tabela
  const rowProduto = page.locator(`tr:has-text("${nomeProduto}")`);
  await expect(rowProduto).toBeVisible();

  // A coluna do público deve exibir "INFANTIL"
  const publicoTexto = await rowProduto.locator('td').nth(7).innerText();
  console.log(`Público exibido na tabela: "${publicoTexto}"`);
  expect(publicoTexto.trim().toUpperCase()).toBe('INFANTIL');

  console.log('🏁 Teste de busca de produto por público concluído com 100% de sucesso!');
  await electronApp.close();
});
