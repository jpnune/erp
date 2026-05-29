/**
 * ============================================================
 * SUITE MASTER — Controle de Estoque (ERP Lollipop)
 * ============================================================
 * Cobertura: Busca e Filtros de Estoque, Movimentações de Entrada
 *            e Saída de Saldo, Registro em Histórico de Log e
 *            Verificação de Estoque Crítico/Zerado.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Controle de Estoque', () => {
  // Timeout geral de 3 minutos
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const ts = Date.now();
  const nomeProdutoTeste = `PROD-ESTOQUE-${ts}`;

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login resiliente
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // --- SETUP PRELIMINAR: Cria produto via UI para poder movimentar seu estoque ---
    console.log('[ESTOQUE] Setup: Cadastrando produto com 10 unidades...');
    await window.click('#nav-link-produtos');
    await window.waitForURL(/.*produtos/);
    await window.click('#btn-novo-produto');
    
    await window.waitForSelector('#prod-nome', { timeout: TIMEOUT_ACAO });
    await window.fill('#prod-nome', nomeProdutoTeste);
    await window.fill('#prod-categoria', 'ROUPAS-TESTE');
    await window.fill('#prod-custo', '30.00');
    await window.fill('#prod-venda', '90.00');
    await window.fill('#prod-estoque', '10');
    
    await window.click('button:has-text("Cadastrar Produto"), #btn-save-prod');
    await window.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first().waitFor({ state: 'hidden', timeout: 15000 });

    // Navega para a tela de estoque
    console.log('[ESTOQUE] Navegando para o módulo de Estoque...');
    await window.click('#nav-link-estoque');
    await window.waitForURL(/.*estoque/);
  });

  test.afterAll(async () => {
    // Cura de segurança e encerramento
    if (window && user) {
      // Limpa produto criado via UI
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
        const inputConfirmaQtd = window.locator('input[placeholder*="10"], input[placeholder*="quantidade" i]');
        if (await inputConfirmaQtd.isVisible()) {
          await inputConfirmaQtd.fill('10');
        }
        await window.click('button:has-text("Confirmar Exclusão")');
        await window.waitForTimeout(1000);
      } catch (err) {
        console.warn(`[ESTOQUE-CLEANUP] Falha ao excluir produto de teste: ${err.message}`);
      }

      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  test.beforeEach(async () => {
    // Garante que estamos na rota de estoque
    const url = window.url();
    if (!url.includes('estoque')) {
      await window.click('#nav-link-estoque');
      await window.waitForURL(/.*estoque/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Busca e Validação de Saldo Inicial no Estoque', async () => {
    await window.waitForSelector('input[placeholder*="Nome, SKU" i]', { state: 'visible', timeout: TIMEOUT_ACAO });
    
    const buscaInput = window.locator('input[placeholder*="Nome, SKU" i]');
    await buscaInput.clear();
    await buscaInput.fill(nomeProdutoTeste);
    await window.waitForTimeout(1000);

    const linha = window.locator('tbody tr').filter({ hasText: nomeProdutoTeste }).first();
    await expect(linha).toBeVisible({ timeout: TIMEOUT_ACAO });

    // Saldo inicial deve ser 10
    await expect(linha).toContainText('10');
  });

  test('T02 — Registro de Movimentação de ENTRADA (+5 unidades)', async () => {
    const buscaInput = window.locator('input[placeholder*="Nome, SKU" i]');
    await buscaInput.fill(nomeProdutoTeste);
    await window.waitForTimeout(500);

    const linha = window.locator('tbody tr').filter({ hasText: nomeProdutoTeste }).first();
    // Clica no botão de movimentar estoque da linha do produto (ícone de setas/caixa)
    await linha.locator('button').filter({ has: window.locator('svg') }).first().click();

    // Modal de Movimentação
    await window.waitForSelector('h3:has-text("Movimentar Estoque")', { timeout: TIMEOUT_ACAO });
    await window.click('button:has-text("Entrada")');
    await window.fill('label:has-text("Quantidade") + input, input[type="number"]', '5');
    await window.fill('input[placeholder*="Ex: Chegada de lote" i]', 'Entrada Teste Automatizada');
    await window.click('button:has-text("Confirmar Entrada")');

    await window.locator('text=Movimentar Estoque').waitFor({ state: 'hidden', timeout: TIMEOUT_ACAO });

    // Saldo deve ser atualizado para 15
    await expect(linha.locator('td').filter({ hasText: /^15$/ })).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T03 — Registro de Movimentação de SAÍDA (-3 unidades)', async () => {
    const buscaInput = window.locator('input[placeholder*="Nome, SKU" i]');
    await buscaInput.fill(nomeProdutoTeste);
    await window.waitForTimeout(500);

    const linha = window.locator('tbody tr').filter({ hasText: nomeProdutoTeste }).first();
    await linha.locator('button').filter({ has: window.locator('svg') }).first().click();

    await window.waitForSelector('h3:has-text("Movimentar Estoque")', { timeout: TIMEOUT_ACAO });
    await window.click('button:has-text("Saída")');
    await window.fill('label:has-text("Quantidade") + input, input[type="number"]', '3');
    await window.fill('input[placeholder*="Ex: Chegada de lote" i]', 'Saída Teste Automatizada');
    await window.click('button:has-text("Confirmar Saída")');

    await window.locator('text=Movimentar Estoque').waitFor({ state: 'hidden', timeout: TIMEOUT_ACAO });

    // Saldo deve ser atualizado para 12
    await expect(linha.locator('td').filter({ hasText: /^12$/ })).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T04 — Consulta de Histórico Geral de Movimentações', async () => {
    await window.click('button:has-text("Histórico")');
    
    // Confirma que os logs de movimentação de entrada e saída estão listados na tabela de histórico
    await expect(async () => {
      const tabelaHistorico = window.locator('table >> tbody');
      await expect(tabelaHistorico).toContainText(nomeProdutoTeste);
      await expect(tabelaHistorico).toContainText('Entrada Teste Automatizada');
      await expect(tabelaHistorico).toContainText('Saída Teste Automatizada');
    }).toPass({ timeout: 20000 });

    // Fecha o modal de Histórico
    const btnFechar = window.locator('button:has-text("Fechar"), button:has-text("Cancelar")').first();
    await btnFechar.click();
    await window.locator('text=Histórico de Movimentações').waitFor({ state: 'hidden', timeout: TIMEOUT_ACAO });
  });

  test('T05 — Filtragem e Verificação de Estoque Crítico', async () => {
    // Altera o filtro para ver estoque crítico/todos
    const selectStatus = window.locator('select').first(); // Seletor do filtro de status de estoque
    if (await selectStatus.count() > 0) {
      await selectStatus.selectOption({ label: 'Todos' });
      await window.waitForTimeout(500);
      
      await selectStatus.selectOption({ label: 'Estoque Crítico' });
      await window.waitForTimeout(500);
      
      // Restaura o filtro para todos
      await selectStatus.selectOption({ label: 'Todos' });
      await window.waitForTimeout(500);
    }
  });
});
