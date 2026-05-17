const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Clientes Master', () => {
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

  test('Ciclo de Vida do Cliente (Criar -> Buscar -> Editar -> Vale-Troca)', async () => {
    test.setTimeout(120000);
    const ts = Date.now();
    const nomeCliente = `CLIENTE-MASTER-${ts}`;
    // Gerar um CPF dinâmico (não precisa ser válido, apenas ter 11 dígitos e ser único)
    const cpfCliente = ts.toString().substring(0, 11).padStart(11, '0');

    await page.goto('http://localhost:5173');
    if (await page.isVisible('text=Acessar Sistema')) {
      await page.fill('#login-input', 'admin');
      await page.fill('#senha-input', 'admin123');
      await page.click('#login-btn');
    }

    // Esperar carregar o Dashboard para garantir que estamos logados
    await page.waitForSelector('nav', { timeout: 30000 });
    
    // --- CHECK 1: CRIAR CLIENTE ---
    await test.step('Checkpoint 1: Criar Cliente', async () => {
      await page.click('nav >> text=Clientes', { timeout: 10000 });
      await updateUI('🚀 CHECK 1: Criando novo cliente...', '#3b82f6');
      
      await page.click('button:has-text("Novo Cliente")');
      
      await page.fill('#input-cliente-nome', nomeCliente);
      await page.fill('#input-cliente-cpf', cpfCliente);
      await page.fill('#input-cliente-telefone-0', '11999998888');
      await page.fill('#input-cliente-data-nasc', '1990-01-01');
      await page.fill('input[type="email"]', `master_${ts}@teste.com`);
      
      await page.fill('label:has-text("Logradouro") + input', 'Rua das Flores');
      await page.fill('label:has-text("Número") + input', '123');
      await page.fill('label:has-text("Bairro") + input', 'Jardim do Éden');
      await page.fill('label:has-text("Cidade") + input', 'São Paulo');
      await page.fill('input[placeholder="00000000"]', '12345678');
      
      await page.click('#btn-cliente-salvar');
      
      // Diagnóstico de erro se não fechar
      const isStillVisible = await page.isVisible('h3:has-text("Novo Cliente")');
      if (isStillVisible) {
        await page.screenshot({ path: path.join(__dirname, '../../artifacts/failed_clientes.png') });
        const errorText = await page.locator('.text-error').allInnerTexts();
        if (errorText.length > 0) {
          await updateUI(`❌ Erro de validação: ${errorText.join(', ')}`, '#ef4444');
          console.error('Erros de validação encontrados:', errorText);
        }
      }

      // Validar se o modal fechou
      await expect(page.locator('h3:has-text("Novo Cliente")')).not.toBeVisible({ timeout: 15000 });
      await updateUI('✅ CHECK 1: Cliente criado!', '#10B981');
    });

    // --- CHECK 2: BUSCAR E VALIDAR ---
    await test.step('Checkpoint 2: Buscar Cliente', async () => {
      await updateUI('🚀 CHECK 2: Buscando cliente...', '#3b82f6');
      
      await page.fill('input[placeholder*="Buscar por nome"]', nomeCliente);
      await page.waitForTimeout(1000); // Debounce da busca
      
      const row = page.locator(`tr:has-text("${nomeCliente}")`);
      await expect(row).toBeVisible();
      await expect(row.locator('text=Jardim do Éden')).toBeVisible();
      
      await updateUI('✅ CHECK 2: Cliente localizado!', '#10B981');
    });

    // --- CHECK 3: EDITAR DADOS ---
    await test.step('Checkpoint 3: Editar Cliente', async () => {
      await updateUI('🚀 CHECK 3: Editando cliente...', '#3b82f6');
      
      const row = page.locator(`tr:has-text("${nomeCliente}")`);
      await row.locator('button[title="Editar Cliente"]').click();
      
      // Alterar bairro
      await page.fill('label:has-text("Bairro") + input', 'Bairro Novo');
      await page.click('button:has-text("Confirmar e Salvar")');
      
      await expect(page.locator('h3:has-text("Editar Cliente")')).not.toBeVisible({ timeout: 10000 });
      
      // Limpar busca e buscar de novo para garantir persistência
      await page.fill('input[placeholder*="Buscar por nome"]', '');
      await page.fill('input[placeholder*="Buscar por nome"]', nomeCliente);
      await expect(page.locator(`tr:has-text("Bairro Novo")`)).toBeVisible();
      
      await updateUI('✅ CHECK 3: Edição confirmada!', '#10B981');
    });

    // --- CHECK 4: ADICIONAR VALE-TROCA ---
    await test.step('Checkpoint 4: Vale-Troca', async () => {
      await updateUI('🚀 CHECK 4: Adicionando Vale-Troca...', '#3b82f6');
      
      const row = page.locator(`tr:has-text("${nomeCliente}")`);
      await row.locator('button[title*="Histórico"]').click();
      
      await page.waitForSelector('text=Saldo Vale-Troca');
      await page.fill('input[placeholder="0.00"]', '50.00');
      
      await updateUI('⏳ Clicando em Add...', '#3b82f6');
      await page.click('button:has-text("Add")');
      
      // Screenshot para ver o que aconteceu
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(__dirname, '../../artifacts/debug_vale_troca.png') });
      
      // Verificar se o saldo atualizou no modal usando ID e partial match para evitar problemas de &nbsp;
      await expect(page.locator('#saldo-vale-troca-modal')).toContainText('50,00', { timeout: 15000 });
      
      await page.click('button >> svg.lucide-x'); // Botão fechar (X)
      
      // Verificar se atualizou na tabela principal também
      await expect(page.locator(`tr:has-text("${nomeCliente}") >> text=R$ 50,00`)).toBeVisible();
      
      await updateUI('✅ CHECK 4: Vale-Troca adicionado com sucesso!', '#10B981');
    });

    await updateUI('🏁 MASTER CLIENTES FINALIZADO', '#10B981');
    await page.waitForTimeout(2000);
  });
});
