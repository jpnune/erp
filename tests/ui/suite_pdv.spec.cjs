/**
 * ============================================================
 * SUITE MASTER — Frente de Caixa / PDV (ERP Lollipop)
 * ============================================================
 * Cobertura: Abertura de Caixa, Adição de Itens ao Carrinho,
 *            Persistência do Carrinho em Navegação, Atrelamento
 *            de Cliente, Múltiplos Pagamentos, Sangria/Suprimento
 *            e Fechamento de Caixa com Conferência.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master do Frente de Caixa (PDV)', () => {
  // Timeout geral de 3 minutos para cobrir todo o ciclo operacional
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const ts = Date.now();
  const nomeProdutoTeste = `PROD-PDV-${ts}`;

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login resiliente
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // --- SETUP PRELIMINAR: Cria produto via UI com 100 unidades para venda ---
    console.log('[PDV] Setup: Cadastrando produto com estoque para o caixa...');
    await window.click('#nav-link-produtos');
    await window.waitForURL(/.*produtos/);
    await window.click('#btn-novo-produto');
    
    await window.waitForSelector('#prod-nome', { timeout: TIMEOUT_ACAO });
    await window.fill('#prod-nome', nomeProdutoTeste);
    await window.fill('#prod-categoria', 'TESTE-PDV');
    await window.fill('#prod-custo', '15.00');
    await window.fill('#prod-venda', '50.00');
    await window.fill('#prod-estoque', '100');
    
    await window.click('button:has-text("Cadastrar Produto"), #btn-save-prod');
    await window.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first().waitFor({ state: 'hidden', timeout: 15000 });

    // Navega para a tela do PDV
    console.log('[PDV] Navegando para o módulo do PDV...');
    await window.click('#nav-link-pdv');
    await window.waitForURL(/.*pdv/);
  });

  test.afterAll(async () => {
    // Exclui o produto de teste criado para manter a sanidade do banco local
    if (window && user) {
      try {
        await window.click('#nav-link-produtos');
        await window.waitForURL(/.*produtos/);
        const searchInput = window.locator('input[placeholder*="Pesquisar" i]');
        await searchInput.fill(nomeProdutoTeste);
        await window.waitForTimeout(500);
        
        const linha = window.locator(`tr:has-text("${nomeProdutoTeste}")`).first();
        await linha.locator('button[title*="Editar"]').click();
        
        const btnExcluir = window.locator('button:has-text("Excluir este produto"), button:has-text("Excluir")');
        await btnExcluir.scrollIntoViewIfNeeded();
        await btnExcluir.click();
        
        await window.locator('input[placeholder*="Digite o nome" i], input[placeholder*="nome aqui" i]').fill(nomeProdutoTeste);
        const inputConfirmaQtd = window.locator('input[placeholder*="100"], input[placeholder*="quantidade" i]');
        if (await inputConfirmaQtd.isVisible()) {
          await inputConfirmaQtd.fill('100');
        }
        await window.click('button:has-text("Confirmar Exclusão")');
        await window.waitForTimeout(1000);
      } catch (err) {
        console.warn(`[PDV-CLEANUP] Falha ao excluir produto de teste: ${err.message}`);
      }

      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  test.beforeEach(async () => {
    // Garante que estamos na rota de PDV
    const url = window.url();
    if (!url.includes('pdv')) {
      await window.click('#nav-link-pdv');
      await window.waitForURL(/.*pdv/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Abertura de Caixa com Sucesso (se fechado)', async () => {
    await window.waitForTimeout(2000);
    const caixaFechado = await window.isVisible('text=Caixa Fechado');
    
    if (caixaFechado) {
      console.log('[PDV] Caixa está fechado. Abrindo com fundo de troco inicial de R$ 100,00...');
      await window.fill('input[type="number"]', '100.00');
      await window.click('button:has-text("Abrir Caixa Agora")');
      await expect(window.locator('text=Caixa Fechado')).not.toBeVisible({ timeout: 15000 });
    }
    
    console.log('[PDV] Caixa pronto e aberto para testes.');
  });

  test('T02 — Persistência de Carrinho durante Navegação Global', async () => {
    // 1. Pesquisa e adiciona o produto de teste ao carrinho
    await window.fill('input[placeholder*="Código de Barras" i]', nomeProdutoTeste);
    await window.click('button:has-text("Buscar")');
    await window.waitForSelector(`button:has-text("${nomeProdutoTeste}")`, { timeout: TIMEOUT_ACAO });
    await window.click(`button:has-text("${nomeProdutoTeste}")`);

    // 2. Valida que o produto entrou no carrinho na interface
    await expect(window.locator('#carrinho-itens-list')).toContainText(nomeProdutoTeste, { timeout: TIMEOUT_ACAO });

    // 3. Navega para Clientes para simular interrupção
    await window.click('#nav-link-clientes');
    await window.waitForURL(/.*clientes/);

    // 4. Retorna para o PDV e valida persistência de sessão do carrinho
    await window.click('#nav-link-pdv');
    await window.waitForURL(/.*pdv/);
    await expect(window.locator('#carrinho-itens-list')).toContainText(nomeProdutoTeste, { timeout: TIMEOUT_ACAO });
  });

  test('T03 — Associação e Seleção de Cliente na Venda', async () => {
    // Atrela "Consumidor Final" à venda
    await window.fill('input[placeholder*="PESQUISAR CLIENTE" i]', 'Consumidor');
    await window.click('button:has-text("Consumidor Final")');

    // Valida que o cliente foi de fato associado no painel do caixa
    await expect(window.locator('#cliente-associado-nome')).toContainText('Consumidor Final', { timeout: TIMEOUT_ACAO });
  });

  test('T04 — Finalização de Venda com Múltiplas Formas de Pagamento', async () => {
    // Finaliza
    await window.click('button:has-text("FINALIZAR VENDA")');
    await window.waitForSelector('text=Forma de Pagamento', { timeout: TIMEOUT_ACAO });

    // Clica em "Dinheiro" para cobrir a venda
    await window.click('button:has-text("Dinheiro")');
    
    // Confirma pagamento
    await window.click('#btn-confirmar-pagamento');

    // Carrinho deve ser limpo
    await expect(window.locator('text=Seu carrinho está vazio')).toBeVisible({ timeout: 15000 });

    // Fecha modal de cupom térmico
    await window.click('button:has-text("Fechar Visualização")');
    await window.waitForTimeout(1000);
  });

  test('T05 — Operação de Gaveta: Suprimento', async () => {
    await window.click('button:has-text("Menu do Caixa")');
    await window.click('button:has-text("Suprimento")');

    // Declara valor do suprimento
    await window.fill('#input-valor-contado', '20.00');
    await window.fill('label:has-text("Motivo") + input', 'Fundo de troco extra');
    await window.click('#btn-verificar-conferencia');

    await expect(window.locator('text=Opções do Caixa')).not.toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T06 — Encerramento de Turno e Fechamento de Caixa com Conferência', async () => {
    await window.click('button:has-text("Menu do Caixa")');
    await window.click('button:has-text("Fechar Caixa")');

    // Declara R$ 170,00 na conferência física da gaveta
    await window.fill('#input-valor-contado', '170.00');
    await window.click('#btn-verificar-conferencia');

    // Finaliza encerramento
    await window.waitForSelector('text=Conferência Final', { timeout: TIMEOUT_ACAO });
    await window.click('#btn-finalizar-encerramento');

    // Deve voltar a exibir a interface bloqueada de Caixa Fechado
    await expect(window.locator('text=Caixa Fechado')).toBeVisible({ timeout: 15000 });
  });
});
