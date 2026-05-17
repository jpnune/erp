const { _electron: electron } = require('playwright');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Fornecedores Master', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
    });
    page = await electronApp.firstWindow();

    page.on('dialog', async dialog => {
      console.log(`[DIALOG] Mensagem: ${dialog.message()}`);
      await updateUI(`⚠️ Alerta: ${dialog.message()}`, '#fbbf24');
      await dialog.dismiss();
    });
    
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

  test('Ciclo de Vida do Fornecedor (Criar -> Buscar -> Editar)', async () => {
    test.setTimeout(120000);
    const ts = Date.now();
    const nomeFornecedor = `FORNECEDOR-MASTER-${ts}`;
    const cnpjFornecedor = ts.toString().substring(0, 14).padStart(14, '0');

    await page.goto('http://localhost:5173');
    if (await page.isVisible('#login-btn')) {
      await page.fill('input[type="text"]', 'admin');
      await page.fill('input[type="password"]', 'admin123');
      await page.click('#login-btn');
    }

    await page.waitForSelector('nav', { timeout: 30000 });
    
    // --- CHECK 1: CRIAR FORNECEDOR ---
    await test.step('Checkpoint 1: Criar Fornecedor', async () => {
      await page.click('nav >> text=Fornecedores', { timeout: 10000 });
      await updateUI('🚀 CHECK 1: Criando novo fornecedor...', '#3b82f6');
      
      await page.click('#btn-fornecedor-novo');
      
      await page.fill('#input-fornecedor-nome', nomeFornecedor);
      await page.fill('#input-fornecedor-cnpj', cnpjFornecedor);
      await page.fill('#input-fornecedor-contato', 'GERENTE DE VENDAS');
      await page.fill('#input-fornecedor-telefone', '1144445555');
      await page.fill('#input-fornecedor-email', `fornecedor_${ts}@teste.com`);
      
      // Endereço
      await page.fill('#input-fornecedor-cep', '01001000');
      await page.fill('#input-fornecedor-logradouro', 'Av. Central');
      await page.fill('#input-fornecedor-numero', '999');
      await page.fill('#input-fornecedor-bairro', 'Centro');
      await page.fill('#input-fornecedor-cidade', 'São Paulo');
      await page.selectOption('#select-fornecedor-estado', 'SP');
      await page.fill('#input-fornecedor-complemento', 'Bloco B');
      
      // Pagamento
      await page.fill('#input-fornecedor-pagamento', 'PIX, BOLETO 30 DIAS');
      
      await page.click('#btn-fornecedor-salvar');
      
      // Esperar fechar o modal (ser específico para o título do modal)
      await expect(page.locator('h3:has-text("Novo Fornecedor")')).not.toBeVisible({ timeout: 10000 });
      await updateUI('✅ CHECK 1: Fornecedor criado!', '#10b981');
    });

    // --- CHECK 2: BUSCAR FORNECEDOR ---
    await test.step('Checkpoint 2: Buscar Fornecedor', async () => {
      await updateUI('🚀 CHECK 2: Buscando fornecedor...', '#3b82f6');
      await page.fill('#input-fornecedor-busca', nomeFornecedor);
      
      // Verificar se o nome aparece na tabela
      await expect(page.locator(`text=${nomeFornecedor}`)).toBeVisible({ timeout: 10000 });
      await updateUI('✅ CHECK 2: Fornecedor localizado!', '#10b981');
    });

    // --- CHECK 3: EDITAR FORNECEDOR ---
    await test.step('Checkpoint 3: Editar Fornecedor', async () => {
      await updateUI('🚀 CHECK 3: Editando fornecedor...', '#3b82f6');
      
      // Clicar no botão de editar da primeira linha (deve ser o nosso devido ao filtro)
      await page.click('table tbody tr:first-child button[title="Editar Fornecedor"]');
      
      await page.waitForSelector('h3:has-text("Editar Fornecedor")');
      await page.fill('#input-fornecedor-contato', 'CONTATO ATUALIZADO');
      
      await page.click('#btn-fornecedor-salvar');
      
      // Esperar fechar o modal
      await expect(page.locator('h3:has-text("Editar Fornecedor")')).not.toBeVisible({ timeout: 10000 });
      
      // Verificar na tabela se o contato mudou
      await expect(page.locator('text=CONTATO ATUALIZADO')).toBeVisible({ timeout: 10000 });
      await updateUI('✅ CHECK 3: Edição confirmada!', '#10b981');
    });

    await updateUI('🏁 MASTER FORNECEDORES FINALIZADO', '#8b5cf6');
    await page.waitForTimeout(2000);
  });
});
