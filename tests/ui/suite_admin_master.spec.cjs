const { _electron: electron } = require('playwright');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Administração Master', () => {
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

  test('Ciclo de Vida do Usuário (Criar -> Bloquear -> Deletar)', async () => {
    test.setTimeout(120000);

    // Dialog handler específico para o teste
    page.on('dialog', async dialog => {
      console.log(`[TEST-DIALOG] Mensagem: ${dialog.message()}`);
      if (dialog.message().includes('Tem certeza que deseja excluir')) {
        console.log('[TEST-DIALOG] Aceitando exclusão...');
        await dialog.accept();
      } else {
        await dialog.dismiss();
      }
    });

    const ts = Date.now();
    const loginTeste = `user${ts}`;
    const nomeTeste = `Usuário Teste ${ts}`;

    await page.goto('http://localhost:5173');
    if (await page.isVisible('#login-btn')) {
      await page.fill('input[type="text"]', 'admin');
      await page.fill('input[type="password"]', 'admin123');
      await page.click('#login-btn');
    }

    await page.waitForSelector('nav', { timeout: 30000 });
    await page.click('nav >> text=Administração', { timeout: 10000 });
    
    // --- CHECK 1: CRIAR USUÁRIO ---
    await test.step('Checkpoint 1: Criar Usuário', async () => {
      await updateUI('🚀 CHECK 1: Criando novo usuário...', '#3b82f6');
      await page.click('#btn-admin-usuario-novo');
      
      await page.fill('#input-admin-usuario-nome', nomeTeste);
      await page.fill('#input-admin-usuario-login', loginTeste);
      await page.fill('#input-admin-usuario-senha', '123456');
      await page.selectOption('#select-admin-usuario-perfil', 'vendedor');
      
      await page.click('#btn-admin-usuario-salvar');
      
      await expect(page.locator(`text=${nomeTeste}`)).toBeVisible({ timeout: 15000 });
      await updateUI('✅ CHECK 1: Usuário criado!', '#10b981');
    });

    // --- CHECK 2: BLOQUEAR USUÁRIO ---
    await test.step('Checkpoint 2: Bloquear Usuário', async () => {
      await updateUI('🚀 CHECK 2: Alterando status...', '#3b82f6');
      
      // Localizar a linha do usuário e clicar no botão de bloquear
      const row = page.locator(`tr:has-text("${loginTeste}")`);
      await row.locator('button[title="Bloquear"]').click();
      
      await expect(row.locator('text=Bloqueado')).toBeVisible({ timeout: 10000 });
      await updateUI('✅ CHECK 2: Usuário bloqueado!', '#10b981');
    });

    // --- CHECK 3: DELETAR USUÁRIO ---
    await test.step('Checkpoint 3: Deletar Usuário', async () => {
      await updateUI('🚀 CHECK 3: Excluindo usuário...', '#3b82f6');
      
      const row = page.locator(`tr:has-text("${loginTeste}")`);
      await row.locator('button[title="Excluir Usuário"]').click();
      
      // Esperar explicitamente o elemento sumir
      await expect(page.locator(`text=${nomeTeste}`)).not.toBeVisible({ timeout: 15000 });
      await updateUI('✅ CHECK 3: Usuário removido!', '#10b981');
    });

    // --- CHECK 4: LOG DE AUDITORIA ---
    await test.step('Checkpoint 4: Log de Auditoria', async () => {
      await updateUI('🚀 CHECK 4: Verificando auditoria...', '#3b82f6');
      await page.click('#tab-admin-audit');
      
      await page.waitForSelector('table', { timeout: 15000 });
      // Verificar se existem entradas (qualquer uma, já que acabamos de agir)
      const count = await page.locator('table tbody tr').count();
      expect(count).toBeGreaterThan(0);
      
      await updateUI('✅ CHECK 4: Logs de auditoria presentes!', '#10b981');
    });

    await updateUI('🏁 MASTER ADMIN FINALIZADO', '#8b5cf6');
    await page.waitForTimeout(2000);
  });
});
