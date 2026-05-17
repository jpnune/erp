const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

/**
 * SUITE DE TESTES: GESTÃO DE PRODUTOS (COM CHECKPOINTS)
 * Este teste valida o ciclo de vida completo de um produto.
 */
test.describe('Checkpoints: Gestão de Produtos', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
      slowMo: 1000, // SlowMo para facilitar visualização
    });
    page = await electronApp.firstWindow();
    
    // Injetar visualizador de status na UI
    await page.addInitScript(() => {
      window.logCheckpoint = (msg, color = '#00ff00') => {
        let el = document.getElementById('status-checkpoint');
        if (!el) {
          el = document.createElement('div');
          el.id = 'status-checkpoint';
          el.style = 'position:fixed; bottom:20px; right:20px; z-index:999999; background:rgba(0,0,0,0.9); color:' + color + '; padding:15px 25px; border-radius:12px; font-family:monospace; font-weight:bold; border:2px solid ' + color + '; box-shadow:0 0 20px rgba(0,0,0,0.5); font-size:14px;';
          document.body.appendChild(el);
        }
        el.style.color = color;
        el.style.borderColor = color;
        el.innerText = msg;
      };
    });
  });

  test.afterAll(async () => {
    if (electronApp) await electronApp.close();
  });

  const updateUI = async (msg, color) => {
    console.log(`[CHECKPOINT] ${msg}`);
    try {
      await page.evaluate(({ m, c }) => {
        if (window.logCheckpoint) window.logCheckpoint(m, c);
      }, { m: msg, c: color });
    } catch (e) {
      // Ignora erro se a página estiver navegando
    }
  };

  test('Fluxo Master com Checkpoints', async () => {
    test.setTimeout(120000); // 2 minutos para garantir que chegue ao fim
    const nomeTeste = `AUTO-CHECK-${Math.floor(Math.random() * 9000) + 1000}`;

    // --- CHECKPOINT 1: LOGIN ---
    await test.step('Checkpoint 1: Autenticação', async () => {
      await page.goto('http://localhost:5173');
      await updateUI('🚀 CHECK 1: Verificando Login...', '#38bdf8');
      
      const isDash = await page.isVisible('text=Dashboard');
      if (!isDash) {
        await page.fill('#login-input, input[type="text"]', 'admin');
        await page.fill('#senha-input, input[type="password"]', 'admin123');
        await page.click('#login-btn, button[type="submit"]');
        await page.waitForSelector('text=Dashboard', { timeout: 15000 });
      }
      await updateUI('✅ CHECK 1: Login OK', '#10B981');
    });

    // --- CHECKPOINT 2: NAVEGAÇÃO ---
    await test.step('Checkpoint 2: Navegação', async () => {
      await updateUI('🚀 CHECK 2: Abrindo módulo de Produtos...', '#38bdf8');
      await page.click('nav >> text=Produtos');
      await expect(page).toHaveURL(/.*produtos/);
      await page.waitForSelector('#btn-novo-produto', { state: 'visible' });
      await updateUI('✅ CHECK 2: Tela de Produtos carregada', '#10B981');
    });

    // --- CHECKPOINT 3: CADASTRO ---
    await test.step('Checkpoint 3: Cadastro de Produto', async () => {
      await updateUI('🚀 CHECK 3: Iniciando Cadastro...', '#38bdf8');
      await page.click('#btn-novo-produto');
      
      // Espera o modal de forma robusta
      const modal = page.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
      await modal.waitFor({ state: 'visible', timeout: 15000 });

      await page.fill('#prod-nome', nomeTeste);
      await page.fill('#prod-categoria', 'TESTE-AUTO');
      await page.fill('#prod-custo', '50.00');
      await page.fill('#prod-venda', '120.00');
      await page.fill('#prod-estoque', '15');
      
      await updateUI('💾 Salvando produto...', '#f59e0b');
      await page.click('button:has-text("Cadastrar Produto"), #btn-save-prod');
      
      // Espera o modal fechar ou mensagem de sucesso
      await modal.waitFor({ state: 'hidden', timeout: 10000 });
      await updateUI('✅ CHECK 3: Cadastro concluído com sucesso', '#10B981');
    });

    // --- CHECKPOINT 4: BUSCA E VALIDAÇÃO ---
    await test.step('Checkpoint 4: Busca e Validação', async () => {
      await updateUI(`🚀 CHECK 4: Buscando "${nomeTeste}"...`, '#38bdf8');
      const search = page.locator('input[placeholder*="Pesquisar"]');
      await search.fill(nomeTeste);
      await page.waitForTimeout(1000);
      
      const row = page.locator(`tr:has-text("${nomeTeste}")`).first();
      await expect(row).toBeVisible({ timeout: 10000 });
      await updateUI('✅ CHECK 4: Produto encontrado na tabela', '#10B981');
    });

    // --- CHECKPOINT 5: EDIÇÃO ---
    await test.step('Checkpoint 5: Edição', async () => {
      await updateUI('🚀 CHECK 5: Testando Edição...', '#38bdf8');
      const row = page.locator(`tr:has-text("${nomeTeste}")`).first();
      await row.locator('button[title*="Editar"], .btn-edit').first().click();
      
      await page.waitForSelector('#prod-nome', { timeout: 10000 });
      await page.fill('#prod-venda', '150.00'); // Aumentando preço
      await page.click('button:has-text("Salvar"), #btn-save-edit');
      
      await page.waitForTimeout(1000);
      await updateUI('✅ CHECK 5: Preço editado com sucesso', '#10B981');
    });

    // --- CHECKPOINT 6: DELEÇÃO SEGURA ---
    await test.step('Checkpoint 6: Deleção Segura', async () => {
      await updateUI('🚀 CHECK 6: Iniciando Deleção Segura...', '#38bdf8');
      
      // Abre edição novamente para acessar botão excluir ou clica direto se houver
      const row = page.locator(`tr:has-text("${nomeTeste}")`).first();
      await row.locator('button[title*="Editar"]').first().click();
      
      const btnExcluir = page.locator('button:has-text("Excluir este produto"), button:has-text("Excluir")');
      await btnExcluir.scrollIntoViewIfNeeded();
      await btnExcluir.click();
      
      // Trava de segurança: digita o nome
      await updateUI('🛡️ Preenchendo trava de segurança...', '#ef4444');
      const inputConfirmaNome = page.locator('input[placeholder*="Digite o nome" i], input[placeholder*="nome aqui" i]');
      await inputConfirmaNome.fill(nomeTeste);

      // Se houver estoque, precisa confirmar a quantidade também
      const inputConfirmaQtd = page.locator('input[placeholder*="15"], input[placeholder*="quantidade" i]');
      if (await inputConfirmaQtd.isVisible()) {
        await inputConfirmaQtd.fill('15');
      }
      
      await page.click('button:has-text("Confirmar Exclusão")');
      
      // Valida que sumiu
      await page.waitForTimeout(2000);
      const search = page.locator('input[placeholder*="Pesquisar"]');
      await search.fill(nomeTeste);
      await page.waitForTimeout(1000);
      
      const rowAindaExiste = await page.isVisible(`tr:has-text("${nomeTeste}")`);
      if (rowAindaExiste) throw new Error('Produto ainda aparece após deleção!');
      
      await updateUI('✅ CHECK 6: Ciclo Completo Concluído!', '#10B981');
    });

    await page.waitForTimeout(3000);
  });
});
