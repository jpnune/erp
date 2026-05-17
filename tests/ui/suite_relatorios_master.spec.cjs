const { _electron: electron } = require('playwright');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Relatórios Master', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
    });
    page = await electronApp.firstWindow();

    await page.addInitScript(() => {
      window.logCheckpoint = (msg, color = '#3b82f6') => {
        const id = 'checkpoint-overlay';
        let overlay = document.getElementById(id);
        if (!overlay) {
          overlay = document.createElement('div');
          overlay.id = id;
          overlay.style.position = 'fixed';
          overlay.style.bottom = '20px';
          overlay.style.right = '20px';
          overlay.style.zIndex = '99999';
          overlay.style.padding = '12px 20px';
          overlay.style.borderRadius = '12px';
          overlay.style.fontFamily = 'monospace';
          overlay.style.fontSize = '14px';
          overlay.style.fontWeight = 'bold';
          overlay.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.5)';
          overlay.style.border = '2px solid rgba(255,255,255,0.1)';
          overlay.style.transition = 'all 0.3s ease';
          document.body.appendChild(overlay);
        }
        overlay.style.backgroundColor = color;
        overlay.style.color = 'white';
        overlay.innerText = msg;
        console.log(`[CHECKPOINT] ${msg}`);
      };
    });
  });

  test.afterAll(async () => {
    await electronApp.close();
  });

  async function updateUI(msg, color) {
    await page.evaluate(({ msg, color }) => window.logCheckpoint(msg, color), { msg, color });
  }

  test('Geração de Relatórios (Vendas -> Estoque -> Fluxo)', async () => {
    test.setTimeout(120000);

    await page.goto('http://localhost:5173');
    if (await page.isVisible('#login-btn')) {
      await page.fill('input[type="text"]', 'admin');
      await page.fill('input[type="password"]', 'admin123');
      await page.click('#login-btn');
    }

    await page.waitForSelector('nav', { timeout: 30000 });
    await page.click('nav >> text=Relatórios', { timeout: 10000 });
    
    // --- CHECK 1: VENDAS POR PERÍODO ---
    await test.step('Checkpoint 1: Relatório de Vendas', async () => {
      await updateUI('🚀 CHECK 1: Gerando relatório de vendas...', '#3b82f6');
      await page.selectOption('#select-relatorio-tipo', 'vendas');
      await page.click('#btn-relatorio-gerar');
      
      // Esperar a tabela ou mensagem de "nenhum dado"
      const result = await Promise.any([
        page.waitForSelector('table', { timeout: 15000 }).then(() => 'table'),
        page.waitForSelector('text=Nenhum dado encontrado', { timeout: 15000 }).then(() => 'no-data')
      ]);
      
      await updateUI(`✅ CHECK 1: Relatório de vendas (${result})`, '#10b981');
    });

    // --- CHECK 2: ESTOQUE ATUAL ---
    await test.step('Checkpoint 2: Relatório de Estoque', async () => {
      await updateUI('🚀 CHECK 2: Gerando relatório de estoque...', '#3b82f6');
      await page.selectOption('#select-relatorio-tipo', 'estoque');
      await page.click('#btn-relatorio-gerar');
      
      await page.waitForSelector('table', { timeout: 15000 });
      // Verificar se tem cabeçalho de estoque
      await expect(page.locator('th:has-text("Produto")')).toBeVisible();
      await expect(page.locator('th:has-text("SKU")')).toBeVisible();
      
      await updateUI('✅ CHECK 2: Relatório de estoque ok!', '#10b981');
    });

    // --- CHECK 3: FLUXO DE CAIXA ---
    await test.step('Checkpoint 3: Relatório de Fluxo de Caixa', async () => {
      await updateUI('🚀 CHECK 3: Gerando relatório de fluxo de caixa...', '#3b82f6');
      await page.selectOption('#select-relatorio-tipo', 'fluxo_caixa');
      await page.click('#btn-relatorio-gerar');
      
      const result = await Promise.any([
        page.waitForSelector('table', { timeout: 15000 }).then(() => 'table'),
        page.waitForSelector('text=Nenhum dado encontrado', { timeout: 15000 }).then(() => 'no-data')
      ]);
      
      if (result === 'table') {
        await expect(page.locator('th:has-text("Resultado Final")')).toBeVisible();
      }
      
      await updateUI(`✅ CHECK 3: Fluxo de caixa (${result})`, '#10b981');
    });

    await updateUI('🏁 MASTER RELATÓRIOS FINALIZADO', '#8b5cf6');
    await page.waitForTimeout(2000);
  });
});
