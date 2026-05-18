const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Master Estoque', () => {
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

  test('Fluxo Completo de Controle de Estoque', async () => {
    test.setTimeout(100000);
    const ts = Date.now();
    const nomeProduto = `PROD-ESTOQUE-${ts}`;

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
      await page.fill('#prod-venda', '100.00');
      await page.fill('#prod-estoque', '10');
      
      await page.click('#btn-salvar-produto');
      await expect(page.locator('h3:has-text("Novo Produto")')).not.toBeVisible({ timeout: 15000 });
      await updateUI('✅ Setup: Produto criado com 10 unidades', '#10B981');
    });

    // --- CHECK 1: BUSCA NO ESTOQUE ---
    await test.step('Checkpoint 1: Busca no Estoque', async () => {
      await page.click('nav >> text=Estoque');
      await updateUI('🚀 CHECK 1: Buscando produto no estoque...', '#3b82f6');
      
      const buscaInput = page.locator('input[placeholder*="Nome, SKU"]');
      await buscaInput.clear();
      await buscaInput.pressSequentially(nomeProduto, { delay: 50 });
      
      await expect(async () => {
        const row = page.locator('tbody tr').filter({ hasText: nomeProduto });
        await expect(row).toBeVisible();
        await expect(row).toContainText('10');
      }).toPass({ timeout: 15000 });
      
      await updateUI('✅ CHECK 1: Produto localizado!', '#10B981');
    });

    // --- CHECK 2: ENTRADA DE ESTOQUE ---
    await test.step('Checkpoint 2: Entrada de Estoque', async () => {
      await updateUI('🚀 CHECK 2: Realizando ENTRADA (+5)...', '#3b82f6');
      const row = page.locator('tbody tr').filter({ hasText: nomeProduto });
      await row.locator('button').filter({ has: page.locator('svg') }).click();
      
      await page.waitForSelector('h3:has-text("Movimentar Estoque")');
      await page.click('button:has-text("Entrada")');
      await page.fill('label:has-text("Quantidade") + input', '5');
      await page.fill('input[placeholder*="Ex: Chegada de lote"]', 'Entrada Teste Playwright');
      await page.click('button:has-text("Confirmar Entrada")');
      
      await expect(page.locator('text=Movimentar Estoque')).not.toBeVisible({ timeout: 15000 });
      await expect(row.locator('td').filter({ hasText: /^15$/ })).toBeVisible({ timeout: 15000 });
      await updateUI('✅ CHECK 2: Saldo atualizado para 15!', '#10B981');
    });

    // --- CHECK 3: SAÍDA DE ESTOQUE ---
    await test.step('Checkpoint 3: Saída de Estoque', async () => {
      await updateUI('🚀 CHECK 3: Realizando SAÍDA (-3)...', '#3b82f6');
      const row = page.locator('tbody tr').filter({ hasText: nomeProduto });
      await row.locator('button').filter({ has: page.locator('svg') }).click();
      
      await page.waitForSelector('h3:has-text("Movimentar Estoque")');
      await page.click('button:has-text("Saída")');
      await page.fill('label:has-text("Quantidade") + input', '3');
      await page.fill('input[placeholder*="Ex: Chegada de lote"]', 'Saída Teste Playwright');
      await page.click('button:has-text("Confirmar Saída")');
      
      await expect(page.locator('text=Movimentar Estoque')).not.toBeVisible({ timeout: 15000 });
      await expect(row.locator('td').filter({ hasText: /^12$/ })).toBeVisible({ timeout: 15000 });
      await updateUI('✅ CHECK 3: Saldo atualizado para 12!', '#10B981');
    });

    // --- CHECK 4: HISTÓRICO ---
    await test.step('Checkpoint 4: Histórico', async () => {
      await updateUI('🚀 CHECK 4: Validando Histórico...', '#3b82f6');
      await page.click('button:has-text("Histórico")');
      
      // Aguardar a tabela de histórico carregar e conter os textos esperados usando toPass
      await expect(async () => {
        const historicoTable = page.locator('table >> tbody');
        await expect(historicoTable).toContainText(nomeProduto);
        await expect(historicoTable).toContainText('Entrada Teste Playwright');
        await expect(historicoTable).toContainText('Saída Teste Playwright');
      }).toPass({ timeout: 20000 });
      
      await updateUI('✅ CHECK 4: Movimentações registradas!', '#10B981');
    });

    await updateUI('🏁 MASTER ESTOQUE FINALIZADO', '#10B981');
    await page.waitForTimeout(2000);
  });
});
