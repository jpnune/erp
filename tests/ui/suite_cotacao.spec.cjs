/**
 * ============================================================
 * SUITE MASTER — Cotação de Compras (ERP Lollipop)
 * ============================================================
 * Cobertura: Calculadora de Cotação, Rateio Proporcional de Frete
 *            e Processamento de Cadastro de Lote no Catálogo.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Cotação de Compras', () => {
  // Timeout de 3 minutos
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const ts = Date.now();
  const nomeProdA = `COTA-PROD-A-${ts}`;
  const nomeProdB = `COTA-PROD-B-${ts}`;

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // Navega para a tela de cotações
    console.log('[COTAÇÃO] Navegando para o módulo de Cotação...');
    await window.click('#nav-link-cotacao');
    await window.waitForURL(/.*cotacao/);
  });

  test.afterAll(async () => {
    // Exclui produtos de teste para manter a sanidade do catálogo
    if (window && user) {
      try {
        await window.click('#nav-link-produtos');
        await window.waitForURL(/.*produtos/);
        
        for (const nomeProd of [nomeProdA, nomeProdB]) {
          const searchInput = window.locator('input[placeholder*="Pesquisar" i]');
          await searchInput.fill('');
          await searchInput.fill(nomeProd);
          await window.waitForTimeout(500);
          
          const linha = window.locator(`tr:has-text("${nomeProd}")`).first();
          if (await linha.isVisible()) {
            await linha.locator('button[title*="Editar"]').click();
            await window.click('button:has-text("Excluir este produto"), button:has-text("Excluir")');
            await window.locator('input[placeholder*="Digite o nome" i], input[placeholder*="nome aqui" i]').fill(nomeProd);
            await window.click('button:has-text("Confirmar Exclusão")');
            await window.waitForTimeout(1000);
          }
        }
      } catch (err) {
        console.warn(`[COTA-CLEANUP] Falha na exclusão de produtos de cotação: ${err.message}`);
      }

      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  test.beforeEach(async () => {
    const url = window.url();
    if (!url.includes('cotacao')) {
      await window.click('#nav-link-cotacao');
      await window.waitForURL(/.*cotacao/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Calculadora: Adição de Múltiplos Itens', async () => {
    // Limpa cotação residual
    const btnLimpar = window.locator('button:has-text("Limpar")');
    if (await btnLimpar.isVisible()) {
      await btnLimpar.click();
    }

    // Adiciona Produto A (Margem em %)
    await window.fill('label:has-text("Nome do Produto") + input', nomeProdA);
    await window.fill('label:has-text("Qtd") + input', '2');
    await window.fill('label:has-text("Preço na NF") + input', '50');
    await window.fill('label:has-text("Lucro Desejado") + div input', '100');
    await window.selectOption('label:has-text("Lucro Desejado") + div select', 'percent');
    await window.click('button:has-text("Adicionar")');

    // Adiciona Produto B (Margem em Valor Fixo)
    await window.fill('label:has-text("Nome do Produto") + input', nomeProdB);
    await window.fill('label:has-text("Qtd") + input', '3');
    await window.fill('label:has-text("Preço na NF") + input', '100');
    await window.fill('label:has-text("Lucro Desejado") + div input', '50');
    await window.selectOption('label:has-text("Lucro Desejado") + div select', 'fixed');
    await window.click('button:has-text("Adicionar")');

    // Verifica presença na tabela
    await expect(window.locator(`table tbody tr:has-text("${nomeProdA}")`)).toBeVisible({ timeout: TIMEOUT_ACAO });
    await expect(window.locator(`table tbody tr:has-text("${nomeProdB}")`)).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T02 — Processamento e Rateio Global Proporcional de Frete', async () => {
    // Define R$ 30,00 de Frete
    await window.fill('label:has-text("Frete Total") + div input', '30');
    await window.waitForTimeout(1000);

    // Impacto do rateio: 30 / 400 (Custo NF total) = 7.50%
    const impactoTexto = window.locator('span:has-text("Impacto") + span');
    await expect(impactoTexto).toHaveText('7.50%');

    // Valida os cálculos unitários de custo e venda resultantes
    const rowA = window.locator(`table tbody tr:has-text("${nomeProdA}")`);
    const rowB = window.locator(`table tbody tr:has-text("${nomeProdB}")`);

    // Produto A: Custo Unitário (53.75), Preço Venda Final (107.50)
    await expect(rowA.locator('td').nth(4)).toHaveText(/R\$\s*53,75/);
    await expect(rowA.locator('td').nth(7)).toHaveText(/R\$\s*107,50/);

    // Produto B: Custo Unitário (107.50), Preço Venda Final (157.50)
    await expect(rowB.locator('td').nth(4)).toHaveText(/R\$\s*107,50/);
    await expect(rowB.locator('td').nth(7)).toHaveText(/R\$\s*157,50/);
  });

  test('T03 — Fluxo de Revisão e Cadastro em Lote', async () => {
    // Abre modal de lote
    await window.click('button:has-text("Cadastrar Produtos")');

    const modal = window.locator('h2:has-text("Revisão de Cadastro")');
    await expect(modal).toBeVisible({ timeout: TIMEOUT_ACAO });

    const rowsLote = window.locator('div[class*="fixed"] table tbody tr');
    await expect(rowsLote).toHaveCount(2);

    // VALIDAÇÃO SÊNIOR: Não pode cadastrar sem ter os campos preenchidos (o botão começa desabilitado)
    const btnFinalizar = window.locator('button:has-text("Finalizar Cadastro do Lote")');
    await expect(btnFinalizar).toBeDisabled();

    // Configura o handler de diálogo do Playwright para responder aos prompts
    let promptResponse = '';
    window.on('dialog', async dialog => {
      if (dialog.type() === 'prompt') {
        await dialog.accept(promptResponse);
      } else {
        await dialog.dismiss();
      }
    });

    // Complementa dados adicionais de negócio
    for (let i = 0; i < 2; i++) {
      const row = rowsLote.nth(i);
      
      // Categoria
      promptResponse = 'COTA-CATEGORIA';
      await row.locator('button').nth(0).click();
      await window.waitForTimeout(400);

      // Marca
      promptResponse = 'COTA-MARCA';
      await row.locator('button').nth(1).click();
      await window.waitForTimeout(400);

      // Cor
      promptResponse = 'Multi';
      await row.locator('button').nth(2).click();
      await window.waitForTimeout(400);

      // Tamanho
      promptResponse = 'P';
      await row.locator('button').nth(3).click();
      await window.waitForTimeout(400);
    }

    // Finaliza lote
    await window.click('button:has-text("Finalizar Cadastro do Lote")');

    // Deve redirecionar ao catálogo geral
    await window.waitForURL('**/produtos', { timeout: 30000 });

    // Confirma presença no catálogo
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBusca.fill(nomeProdA);
    await expect(window.locator(`table tbody tr:has-text("${nomeProdA}")`)).toBeVisible({ timeout: TIMEOUT_ACAO });

    await inputBusca.fill('');
    await inputBusca.fill(nomeProdB);
    await expect(window.locator(`table tbody tr:has-text("${nomeProdB}")`)).toBeVisible({ timeout: TIMEOUT_ACAO });
  });
});
