const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Gestão de Produtos: Busca por Categoria', async () => {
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
  const nomeProduto = `PROD-BUSCA-${ts}`;
  const categoriaExclusiva = `CAT-PROD-${ts}`;

  // --- PASSO 1: Cadastrar Produto com Categoria Exclusiva ---
  console.log(`Cadastrando produto: "${nomeProduto}" | Categoria: "${categoriaExclusiva}"`);
  await page.click('nav >> text=Produtos');
  await page.waitForSelector('#btn-novo-produto', { state: 'visible' });
  await page.click('#btn-novo-produto');
  
  // Esperar o modal abrir
  const modalCadastro = page.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
  await modalCadastro.waitFor({ state: 'visible', timeout: 15000 });

  await page.fill('#prod-nome', nomeProduto);
  
  // Fluxo de Cadastro Dinâmico da nova Categoria
  await page.click('button[title="Cadastrar Nova Categoria"]');
  await page.fill('input[placeholder="Digite o nome..."]', categoriaExclusiva);
  await page.click('#btn-salvar-atributo');
  await page.waitForTimeout(1000);

  await page.fill('#prod-venda', '75.00');
  await page.fill('#prod-estoque', '12');
  
  await page.click('button:has-text("Cadastrar Produto")');
  await modalCadastro.waitFor({ state: 'hidden', timeout: 15000 });
  console.log('✅ Produto cadastrado com sucesso!');

  // --- PASSO 2: Buscar pela Categoria Exclusiva na barra de pesquisas da tela de Produtos ---
  const searchInput = page.locator('input[placeholder*="Pesquisar por"]');
  await searchInput.fill(categoriaExclusiva);
  await page.waitForTimeout(1500); // Aguardar debounce/atualização do React

  // --- PASSO 3: Validar que o produto é exibido filtrado pela categoria ---
  console.log('Validando resultados da busca por categoria...');
  
  // O container de "Nenhum Produto" não deve estar visível
  await expect(page.locator('text=Nenhum produto')).not.toBeVisible();

  // O produto deve estar visível na tabela
  const rowProduto = page.locator(`tr:has-text("${nomeProduto}")`);
  await expect(rowProduto).toBeVisible();

  // A coluna da categoria deve exibir exatamente a nossa categoria exclusiva
  const categoriaTexto = await rowProduto.locator('td').nth(6).innerText();
  console.log(`Categoria exibida na tabela: "${categoriaTexto}"`);
  expect(categoriaTexto.trim()).toBe(categoriaExclusiva);

  // O cabeçalho deve dizer "Mostrando 1 produtos ativos"
  const totalTexto = await page.locator('p:has-text("Mostrando")').innerText();
  console.log(`Texto do cabeçalho de totais: "${totalTexto}"`);
  expect(totalTexto).toContain('1');

  console.log('🏁 Teste de busca de produto por categoria concluído com 100% de sucesso!');
  await electronApp.close();
});
