const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Estoque: Busca de Produtos por Categoria', async () => {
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
  const nomeProduto = `PROD-CAT-${ts}`;
  const categoriaExclusiva = `CAT-EXCL-${ts}`;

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

  await page.fill('#prod-venda', '45.00');
  await page.fill('#prod-estoque', '5');
  
  await page.click('button:has-text("Cadastrar Produto")');
  await modalCadastro.waitFor({ state: 'hidden', timeout: 15000 });
  console.log('✅ Produto cadastrado com sucesso!');

  // --- PASSO 2: Navegar para Estoque ---
  await page.click('nav >> text=Estoque');
  await page.waitForSelector('h1:has-text("CONTROLE DE ESTOQUE")');
  console.log('Navegou para o Controle de Estoque.');

  // --- PASSO 3: Buscar pela Categoria Exclusiva no Controle de Estoque ---
  const searchInput = page.locator('input[placeholder*="Nome, SKU"]');
  await searchInput.fill(categoriaExclusiva);
  await page.waitForTimeout(1500); // Aguardar debounce de busca e atualização da lista

  // --- PASSO 4: Validar Filtro e Exibição do Produto pela Categoria ---
  console.log('Validando resultados da busca por categoria no estoque...');
  
  // O container de "Nenhum Item Localizado" NÃO deve estar visível
  await expect(page.locator('text=Nenhum item localizado')).not.toBeVisible();
  
  // O produto específico deve estar visível na tabela de estoque
  const rowEstoque = page.locator(`tr:has-text("${nomeProduto}")`);
  await expect(rowEstoque).toBeVisible();
  
  // A categoria exclusiva deve estar escrita na célula correspondente na tabela
  const categoriaTexto = await rowEstoque.locator('td').nth(3).innerText();
  console.log(`Categoria retornada na tabela de estoque: "${categoriaTexto}"`);
  expect(categoriaTexto.trim()).toBe(categoriaExclusiva);

  // Validar o contador do cabeçalho que diz "1 LOCALIZADOS"
  const localizadosTexto = await page.locator('text=LOCALIZADOS').locator('xpath=..').innerText();
  console.log(`Texto de localizados no cabeçalho: "${localizadosTexto}"`);
  expect(localizadosTexto).toContain('1');

  console.log('🏁 Teste de busca por categoria no estoque concluído com 100% de sucesso!');
  await electronApp.close();
});
