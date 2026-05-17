const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Clientes: Gestão de Vale-Troca', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });

  // Redirecionar logs do Processo Principal (Electron)
  electronApp.process().stdout.on('data', data => console.log(`[MAIN] ${data.toString().trim()}`));
  electronApp.process().stderr.on('data', data => console.error(`[MAIN ERR] ${data.toString().trim()}`));

  const page = await electronApp.firstWindow();

  // Redirecionar logs do Renderer (Frontend)
  page.on('console', msg => {
    console.log(`[RENDERER] ${msg.text()}`);
  });

  // Função para log visual
  await page.addInitScript(() => {
    window.logCheckpoint = (msg, color = '#a855f7') => {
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

  const updateUI = async (m, c) => {
    try { await page.evaluate(({ m, c }) => window.logCheckpoint(m, c), { m, c }); } catch(e) {}
  };
  
  await page.goto('http://localhost:5173');
  
  // Login se necessário
  if (await page.isVisible('text=Acessar Sistema')) {
    await page.fill('#login-input', 'admin');
    await page.fill('#senha-input', 'admin123');
    await page.click('#login-btn');
  }

  await page.click('nav >> text=Clientes');
  
  // 1. Criar um cliente rápido para o teste
  const nomeTeste = `VALE-${Date.now()}`;
  await page.click('button:has-text("Novo Cliente")');
  await page.locator('label:has-text("Nome Completo") + input').fill(nomeTeste);
  await page.click('button:has-text("Confirmar e Salvar")');
  
  // Esperar modal fechar
  await expect(page.locator('h3:has-text("Novo Cliente")')).not.toBeVisible();

  // 2. Localizar o cliente na lista
  await page.fill('input[placeholder*="Buscar"]', nomeTeste);
  await page.waitForTimeout(1000);
  const row = page.locator('tbody tr').filter({ hasText: nomeTeste }).first();
  await expect(row).toBeVisible();

  // 3. Abrir Histórico e Adicionar Vale-Troca
  await row.locator('button[title*="Histórico"]').click();
  await page.waitForSelector('text=Detalhes do Cliente');
  
  // Adicionar R$ 75,50 de crédito
  await page.fill('input[placeholder="0.00"]', '75.50');
  await page.click('button:has-text("Add")');
  
  // Verificar se apareceu no histórico do modal (último item)
  await expect(page.locator('text=R$ 75,50').first()).toBeVisible({ timeout: 5000 });
  await updateUI('✅ Crédito registrado no histórico do modal', '#10B981');
  
  // Fechar modal
  await page.click('button >> .lucide-x');
  
  // 4. Validar se o saldo aparece na listagem principal com retry
  await expect(async () => {
    const rowFinal = page.locator('tbody tr').filter({ hasText: nomeTeste }).first();
    const saldoNaLista = await rowFinal.locator('td').nth(3).innerText();
    expect(saldoNaLista).toContain('75,50');
  }).toPass({ timeout: 10000 });

  await updateUI('✅ Saldo atualizado na listagem principal!', '#10B981');

  await electronApp.close();
});
