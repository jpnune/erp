const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('PDV: Persistência do Carrinho de Compras e Botão de Limpar Caixa', async () => {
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
  const nomeProduto = `PROD-PERSIST-${ts}`;

  // --- PASSO 1: Criar um Produto de Teste ---
  console.log(`[TESTE] Criando produto para teste de persistência: ${nomeProduto}`);
  await page.click('nav >> text=Produtos');
  await page.waitForSelector('#btn-novo-produto', { state: 'visible' });
  await page.click('#btn-novo-produto');

  const modalCadastro = page.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
  await modalCadastro.waitFor({ state: 'visible', timeout: 15000 });

  await page.fill('#prod-nome', nomeProduto);
  await page.selectOption('#prod-categoria', { index: 1 });
  await page.fill('#prod-venda', '25.00');
  await page.fill('#prod-estoque', '10');

  await page.click('button:has-text("Cadastrar Produto")');
  await modalCadastro.waitFor({ state: 'hidden', timeout: 15000 });
  console.log('[TESTE] Produto de teste criado com sucesso!');

  // --- PASSO 2: Abertura do Caixa (se fechado) ---
  await page.click('nav >> text=Frente de Caixa');
  await page.waitForTimeout(2000);
  
  const isClosed = await page.isVisible('text=Caixa Fechado');
  if (isClosed) {
    console.log('[TESTE] Caixa fechado, abrindo caixa...');
    await page.fill('input[type="number"]', '100.00');
    await page.click('button:has-text("Abrir Caixa Agora")');
    await expect(page.locator('text=Caixa Fechado')).not.toBeVisible({ timeout: 15000 });
  }

  // --- PASSO 3: Adicionar Produto ao Carrinho ---
  console.log('[TESTE] Adicionando produto ao carrinho...');
  await page.fill('input[placeholder*="Código de Barras"]', nomeProduto);
  await page.click('button:has-text("Buscar")');
  
  const cardProduto = page.locator(`button:has-text("${nomeProduto}")`).first();
  await expect(cardProduto).toBeVisible({ timeout: 15000 });
  await cardProduto.click();

  // Confirmar que o item foi adicionado
  const itemCarrinho = page.locator(`text=${nomeProduto}`).first();
  await expect(itemCarrinho).toBeVisible({ timeout: 5000 });
  console.log('[TESTE] Produto adicionado com sucesso!');

  // --- PASSO 4: Navegar para outra página (Produtos) ---
  console.log('[TESTE] Navegando para fora da Frente de Caixa...');
  await page.click('nav >> text=Produtos');
  await page.waitForSelector('button:has-text("Novo Produto")');

  // --- PASSO 5: Voltar para Frente de Caixa e validar persistência (Memory Cache) ---
  console.log('[TESTE] Retornando à Frente de Caixa...');
  await page.click('nav >> text=Frente de Caixa');
  
  // O produto deve continuar no carrinho devido ao Zustand persist!
  console.log('[TESTE] Validando persistência do carrinho...');
  await expect(page.locator(`text=${nomeProduto}`).first()).toBeVisible({ timeout: 10000 });
  console.log('[TESTE] ✅ Persistência validada com sucesso! O carrinho manteve o produto!');

  // --- PASSO 6: Testar o botão Limpar Caixa ---
  console.log('[TESTE] Testando botão de Limpar Caixa...');
  
  // Habilitar escuta para aceitar o prompt de confirmação
  page.on('dialog', async dialog => {
    expect(dialog.message()).toContain('Deseja realmente limpar todo o carrinho');
    await dialog.accept();
  });

  const btnLimpar = page.locator('#btn-limpar-caixa');
  await expect(btnLimpar).toBeVisible();
  await btnLimpar.click();

  // O carrinho agora deve estar vazio
  console.log('[TESTE] Validando carrinho vazio após clique no botão...');
  await expect(page.locator('text=Seu carrinho está vazio').first()).toBeVisible({ timeout: 10000 });
  console.log('[TESTE] ✅ Botão de Limpar Caixa funcionou perfeitamente!');

  await electronApp.close();
});
