const { _electron: electron } = require('playwright');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: Cotação Master', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
    });
    page = await electronApp.firstWindow();

    page.on('dialog', async dialog => {
      console.log(`[DIALOG] Mensagem: ${dialog.message()}`);
      await dialog.accept();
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

  test('Ciclo de Vida da Cotação (Calculadora -> Rateio de Frete -> Cadastro em Lote)', async () => {
    test.setTimeout(120000);
    const ts = Date.now();
    const nomeProdA = `COTA-PROD-A-${ts}`;
    const nomeProdB = `COTA-PROD-B-${ts}`;

    await page.goto('http://localhost:5173');
    if (await page.isVisible('#login-btn')) {
      await page.fill('input[type="text"]', 'admin');
      await page.fill('input[type="password"]', 'admin123');
      await page.click('#login-btn');
    }

    await page.waitForSelector('nav', { timeout: 30000 });
    
    // --- CHECK 1: ENTRAR NA COTAÇÃO E ADICIONAR PRODUTOS ---
    await test.step('Checkpoint 1: Adicionar Itens à Calculadora', async () => {
      await page.click('nav >> text=Cotação', { timeout: 10000 });
      await updateUI('🚀 CHECK 1: Acessando Cotação e adicionando itens...', '#3b82f6');
      
      // Limpar qualquer cotação residual anterior
      const btnLimpar = page.locator('button:has-text("Limpar")');
      if (await btnLimpar.isVisible()) {
        await btnLimpar.click();
      }

      // Adicionar Produto A: COTA-PROD-A-[ts], Qtd 2, Preço NF 50, Margem 100%
      await page.locator('label:has-text("Nome do Produto") + input').fill(nomeProdA);
      await page.locator('label:has-text("Qtd") + input').fill('2');
      await page.locator('label:has-text("Preço na NF") + input').fill('50');
      await page.locator('label:has-text("Lucro Desejado") + div input').fill('100');
      await page.locator('label:has-text("Lucro Desejado") + div select').selectOption('percent');
      await page.locator('button:has-text("Adicionar")').click();

      // Adicionar Produto B: COTA-PROD-B-[ts], Qtd 3, Preço NF 100, Margem R$ 50 (Fixo)
      await page.locator('label:has-text("Nome do Produto") + input').fill(nomeProdB);
      await page.locator('label:has-text("Qtd") + input').fill('3');
      await page.locator('label:has-text("Preço na NF") + input').fill('100');
      await page.locator('label:has-text("Lucro Desejado") + div input').fill('50');
      await page.locator('label:has-text("Lucro Desejado") + div select').selectOption('fixed');
      await page.locator('button:has-text("Adicionar")').click();

      // Verificar se ambos os produtos estão listados na tabela de cotação
      await expect(page.locator(`table tbody tr:has-text("${nomeProdA}")`)).toBeVisible();
      await expect(page.locator(`table tbody tr:has-text("${nomeProdB}")`)).toBeVisible();

      await updateUI('✅ CHECK 1: Itens adicionados com sucesso!', '#10b981');
    });

    // --- CHECK 2: RATEIO DE FRETE GLOBAL ---
    await test.step('Checkpoint 2: Configurar Frete e Validar Rateio', async () => {
      await updateUI('🚀 CHECK 2: Configurando Frete para Rateio...', '#3b82f6');

      // Preencher Frete Total com 30.00
      await page.locator('label:has-text("Frete Total") + div input').fill('30');
      
      // Dar um tempo curto para cálculo reativo do rateio
      await page.waitForTimeout(1000);

      // Validar a porcentagem de impacto do rateio na tela
      // Custo total NF = (2 * 50) + (3 * 100) = 400.
      // Proporção do frete = 30 / 400 = 7.5%
      const impactoTexto = page.locator('span:has-text("Impacto") + span');
      await expect(impactoTexto).toHaveText('7.50%');

      // Validar os cálculos unitários na tabela da cotação
      // Produto A: Custo Base 50. Rateio = 50 * 0.075 = 3.75. Custo Un. = 53.75. Preço Venda (100% lucro) = 107.50
      // Produto B: Custo Base 100. Rateio = 100 * 0.075 = 7.50. Custo Un. = 107.50. Preço Venda (+50 lucro) = 157.50
      const rowA = page.locator(`table tbody tr:has-text("${nomeProdA}")`);
      const rowB = page.locator(`table tbody tr:has-text("${nomeProdB}")`);

      // Custo Unitário A
      await expect(rowA.locator('td').nth(4)).toHaveText(/R\$\s*53,75/);
      // Preço de Venda Final A
      await expect(rowA.locator('td').nth(7)).toHaveText(/R\$\s*107,50/);

      // Custo Unitário B
      await expect(rowB.locator('td').nth(4)).toHaveText(/R\$\s*107,50/);
      // Preço de Venda Final B
      await expect(rowB.locator('td').nth(7)).toHaveText(/R\$\s*157,50/);

      await updateUI('✅ CHECK 2: Cálculos de rateio e margem perfeitos!', '#10b981');
    });

    // --- CHECK 3: CADASTRO EM LOTE (ABRIR E COMPLETAR DADOS) ---
    await test.step('Checkpoint 3: Abrir Cadastro em Lote e Complementar Dados', async () => {
      await updateUI('🚀 CHECK 3: Iniciando Cadastro em Lote...', '#3b82f6');

      // Clicar em "Cadastrar Produtos"
      await page.locator('button:has-text("Cadastrar Produtos")').click();

      // Esperar o modal de CadastroLoteModal abrir
      const modal = page.locator('h2:has-text("Revisão de Cadastro")');
      await expect(modal).toBeVisible({ timeout: 10000 });

      // Localizar as linhas de revisão do lote
      const rowsLote = page.locator('div[class*="fixed"] table tbody tr');
      await expect(rowsLote).toHaveCount(2);

      // Identificar qual linha é qual e preencher
      for (let i = 0; i < 2; i++) {
        const row = rowsLote.nth(i);
        const nameVal = await row.locator('input').first().inputValue();
        
        // Preencher dados adicionais obrigatórios/úteis do lote
        await row.locator('input[placeholder="Categoria"]').fill('COTA-CATEGORIA');
        await row.locator('input[placeholder="Marca"]').fill('COTA-MARCA');
        await row.locator('input[placeholder="Cor"]').fill('Preto');
        await row.locator('input[placeholder="Tamanho"]').fill('M');

        if (nameVal === nomeProdA) {
          // Confirmar que o preço de custo e venda vieram da cotação
          await expect(row.locator('input[type="number"]').nth(0)).toHaveValue('53.75');
          await expect(row.locator('input[type="number"]').nth(1)).toHaveValue('107.5');
          // Estoque Inicial
          await expect(row.locator('input[type="number"]').nth(2)).toHaveValue('2');
        } else if (nameVal === nomeProdB) {
          // Confirmar que o preço de custo e venda vieram da cotação
          await expect(row.locator('input[type="number"]').nth(0)).toHaveValue('107.5');
          await expect(row.locator('input[type="number"]').nth(1)).toHaveValue('157.5');
          // Estoque Inicial
          await expect(row.locator('input[type="number"]').nth(2)).toHaveValue('3');
        }
      }

      await updateUI('✅ CHECK 3: Revisão e inputs complementados no lote!', '#10b981');
    });

    // --- CHECK 4: FINALIZAR CADASTRO E VALIDAR NO CATÁLOGO ---
    await test.step('Checkpoint 4: Concluir Cadastro em Lote e Confirmar Produtos', async () => {
      await updateUI('🚀 CHECK 4: Concluindo cadastro e validando...', '#3b82f6');

      // Clicar em "Finalizar Cadastro do Lote"
      await page.locator('button:has-text("Finalizar Cadastro do Lote")').click();

      // O backend disparará diálogos de alerta que são aceitos automaticamente pelo tratador dialog
      // Após o salvamento, foca em ser redirecionado para /produtos e carregar a listagem
      await page.waitForURL('**/produtos', { timeout: 30000 });
      await page.waitForSelector('h1:has-text("Produtos")', { timeout: 20000 });

      // Buscar pelo Produto A na lista
      const inputBusca = page.locator('input[placeholder*="Pesquisar"]');
      await inputBusca.click();
      await inputBusca.fill(nomeProdA);
      await expect(page.locator(`table tbody tr:has-text("${nomeProdA}")`)).toBeVisible({ timeout: 10000 });
      
      // Buscar pelo Produto B na lista
      await inputBusca.click();
      await inputBusca.fill('');
      await inputBusca.fill(nomeProdB);
      await expect(page.locator(`table tbody tr:has-text("${nomeProdB}")`)).toBeVisible({ timeout: 10000 });

      await updateUI('✅ CHECK 4: Produtos criados em lote confirmados na listagem!', '#10b981');
    });

    await updateUI('🏁 MASTER COTAÇÕES FINALIZADO E VERDE', '#8b5cf6');
    await page.waitForTimeout(2000);
  });
});
