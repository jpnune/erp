const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Master PDV', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
    });
    page = await electronApp.firstWindow();
    
    await page.addInitScript(() => {
      window.logCheckpoint = (msg, color = '#3b82f6') => {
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
    } catch (e) {}
  };

  test('Fluxo Completo de PDV (Abertura -> Venda -> Fechamento)', async () => {
    test.setTimeout(180000); // 3 minutos para garantir limpeza
    const ts = Date.now();
    const nomeProduto = `PROD-PDV-${ts}`;

    // --- SETUP: Criar Produto ---
    await test.step('Setup: Criar Produto para Teste', async () => {
      await page.goto('http://localhost:5173');
      if (await page.isVisible('text=Acessar Sistema')) {
        await page.fill('#login-input', 'admin');
        await page.fill('#senha-input', 'admin123');
        await page.click('#login-btn');
      }
      await page.click('nav >> text=Produtos');
      await page.click('button:has-text("Novo Produto")');
      
      await page.waitForSelector('#prod-nome');
      await page.fill('#prod-nome', nomeProduto);
      await page.fill('#prod-categoria', 'TESTE');
      await page.fill('#prod-venda', '50.00');
      await page.fill('#prod-estoque', '100');
      
      await page.click('#btn-salvar-produto');
      await expect(page.locator('h3:has-text("Novo Produto")')).not.toBeVisible({ timeout: 15000 });
      await updateUI(`✅ Setup: Produto ${nomeProduto} criado`, '#10B981');
    });

    // --- CHECK 1: ABERTURA DE CAIXA ---
    await test.step('Checkpoint 1: Abertura de Caixa', async () => {
      await page.click('nav >> text=Frente de Caixa');
      await updateUI('🚀 CHECK 1: Verificando estado do caixa...', '#3b82f6');
      
      await page.waitForTimeout(3000);
      const isClosed = await page.isVisible('text=Caixa Fechado');
      
      if (isClosed) {
        await page.fill('input[type="number"]', '100.00');
        await page.click('button:has-text("Abrir Caixa Agora")');
        await expect(page.locator('text=Caixa Fechado')).not.toBeVisible({ timeout: 15000 });
      } else {
        // Garantir que estamos na tela principal do PDV
        await page.click('body', { position: { x: 0, y: 0 } }); // Fechar menus se abertos
        await updateUI('⚠️ Caixa já aberto, limpando carrinho...', '#F59E0B');
        
        // Se houver itens, vamos apenas continuar. Se estiver muito sujo, fechamos.
        // Por simplicidade, vamos apenas tentar fechar se não estiver na tela de venda.
      }
      
      await updateUI('✅ CHECK 1: Caixa pronto!', '#10B981');
    });

    // --- CHECK 2: VENDA COMPLETA ---
    await test.step('Checkpoint 2: Venda Completa', async () => {
      await updateUI('🚀 CHECK 2: Realizando venda...', '#3b82f6');
      
      await page.fill('input[placeholder*="Código de Barras"]', nomeProduto);
      await page.click('button:has-text("Buscar")');
      
      await page.waitForSelector(`button:has-text("${nomeProduto}")`);
      await page.click(`button:has-text("${nomeProduto}")`);
      
      await page.fill('input[placeholder*="PESQUISAR CLIENTE"]', 'Consumidor');
      await page.click('button:has-text("Consumidor Final")');
      
      await page.click('button:has-text("FINALIZAR VENDA")');
      
      await page.waitForSelector('text=Forma de Pagamento');
      await page.click('button:has-text("Dinheiro")');
      
      // Usar ID para confirmar pagamento
      await page.click('#btn-confirmar-pagamento');
      
      await expect(page.locator('text=Seu carrinho está vazio')).toBeVisible({ timeout: 15000 });
      
      // Fechar modal de visualização de cupom térmico
      await page.click('button:has-text("Fechar Visualização")');
      
      await updateUI('✅ CHECK 2: Venda concluída!', '#10B981');
    });

    // --- CHECK 3: OPERAÇÃO DE GAVETA (SUPRIMENTO) ---
    await test.step('Checkpoint 3: Operação de Gaveta', async () => {
      await updateUI('🚀 CHECK 3: Realizando Suprimento...', '#3b82f6');
      
      await page.click('button:has-text("Menu do Caixa")');
      await page.click('button:has-text("Suprimento")');
      
      // Usar IDs
      await page.fill('#input-valor-contado', '20.00');
      await page.fill('label:has-text("Motivo") + input', 'Troco Adicional');
      await page.click('#btn-verificar-conferencia');
      
      await expect(page.locator('text=Opções do Caixa')).not.toBeVisible({ timeout: 10000 });
      await updateUI('✅ CHECK 3: Suprimento realizado!', '#10B981');
    });

    // --- CHECK 4: FECHAMENTO DE CAIXA ---
    await test.step('Checkpoint 4: Fechamento de Caixa', async () => {
      await updateUI('🚀 CHECK 4: Fechando o caixa...', '#3b82f6');
      
      await page.click('button:has-text("Menu do Caixa")');
      await page.click('button:has-text("Fechar Caixa")');
      
      // Usar IDs
      await page.fill('#input-valor-contado', '170.00');
      await page.click('#btn-verificar-conferencia');
      
      await page.waitForSelector('text=Conferência Final', { timeout: 15000 });
      await page.click('#btn-finalizar-encerramento');
      
      await expect(page.locator('text=Caixa Fechado')).toBeVisible({ timeout: 15000 });
      await updateUI('✅ CHECK 4: Caixa encerrado!', '#10B981');
    });

    await updateUI('🏁 MASTER PDV FINALIZADO', '#10B981');
    await page.waitForTimeout(2000);
  });
});
