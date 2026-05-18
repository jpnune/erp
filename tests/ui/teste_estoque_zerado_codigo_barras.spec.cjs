const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Estoque: Busca de Produto Zerado por Código de Barras', async () => {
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
  const nomeProduto = `ZERADO-${ts}`;

  // --- PASSO 1: Cadastrar Produto com Estoque Zerado ---
  console.log(`Cadastrando produto zerado: ${nomeProduto}`);
  await page.click('nav >> text=Produtos');
  await page.waitForSelector('#btn-novo-produto', { state: 'visible' });
  await page.click('#btn-novo-produto');
  
  // Esperar o modal abrir
  const modalCadastro = page.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
  await modalCadastro.waitFor({ state: 'visible', timeout: 15000 });

  await page.fill('#prod-nome', nomeProduto);

  // Fluxo de Cadastro Dinâmico da nova Categoria
  await page.click('button[title="Cadastrar Nova Categoria"]');
  await page.fill('input[placeholder="Digite o nome..."]', 'TESTE-AUTO');
  await page.click('#btn-salvar-atributo');
  await page.waitForTimeout(1000);
  await page.fill('#prod-venda', '15.00');
  await page.fill('#prod-estoque', '0'); // Estoque zerado!
  
  await page.click('button:has-text("Cadastrar Produto")');
  await modalCadastro.waitFor({ state: 'hidden', timeout: 15000 });
  console.log('✅ Produto zerado cadastrado com sucesso!');

  // --- PASSO 2: Buscar Produto na Tela de Produtos para Ler o Código de Barras Gerado ---
  console.log('Buscando produto cadastrado para ler o código de barras...');
  const searchInputProdutos = page.locator('input[placeholder*="Pesquisar"]');
  await searchInputProdutos.fill(nomeProduto);
  await page.waitForTimeout(1000);

  const rowProduto = page.locator(`tr:has-text("${nomeProduto}")`).first();
  await expect(rowProduto).toBeVisible({ timeout: 10000 });

  // Abrir modal de edição para ler o código de barras
  await rowProduto.locator('button[title*="Editar"], .btn-edit').first().click();
  
  const modalEdicao = page.locator('h3, h2').filter({ hasText: 'Editar Produto' }).first();
  await modalEdicao.waitFor({ state: 'visible', timeout: 15000 });

  // Obter o código de barras a partir do input desabilitado
  const codBarras = await page.locator('label:has-text("Código de Barras") + input').inputValue();
  console.log(`✅ Código de barras gerado pelo sistema: "${codBarras}"`);

  // Fechar o modal de edição clicando em Cancelar
  await page.click('button:has-text("Cancelar")');
  await modalEdicao.waitFor({ state: 'hidden', timeout: 10000 });

  // --- PASSO 3: Navegar para Estoque ---
  await page.click('nav >> text=Estoque');
  await page.waitForSelector('h1:has-text("CONTROLE DE ESTOQUE")');
  console.log('Navegou para o Controle de Estoque.');

  // --- PASSO 4: Buscar pelo Código de Barras do Produto Zerado ---
  const searchInputEstoque = page.locator('input[placeholder*="Nome, SKU"]');
  await searchInputEstoque.fill(codBarras);
  await page.waitForTimeout(1500); // Aguardar debounce de busca e atualização da lista

  // --- PASSO 5: Validar Filtro e Exibição do Produto Zerado no Estoque ---
  console.log('Validando resultados da busca no estoque...');
  
  // O container de "Nenhum Item Localizado" NÃO deve estar visível
  await expect(page.locator('text=Nenhum item localizado')).not.toBeVisible();
  
  // O produto específico deve estar visível na tabela de estoque
  const rowEstoque = page.locator(`tr:has-text("${nomeProduto}")`);
  await expect(rowEstoque).toBeVisible();
  
  // Validar a coluna de estoque atual na tabela (deve ser 0)
  const estoqueAtual = await rowEstoque.locator('td').nth(5).innerText();
  console.log(`Estoque atual retornado na tabela de estoque: "${estoqueAtual}"`);
  expect(estoqueAtual.trim()).toBe('0');

  // Validar o contador do cabeçalho que diz "1 LOCALIZADOS"
  const localizadosTexto = await page.locator('text=LOCALIZADOS').locator('xpath=..').innerText();
  console.log(`Texto de localizados no cabeçalho: "${localizadosTexto}"`);
  expect(localizadosTexto).toContain('1');

  console.log('🏁 Teste de busca de produto zerado concluído com 100% de sucesso!');
  await electronApp.close();
});
