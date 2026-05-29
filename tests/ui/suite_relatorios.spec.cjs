/**
 * ============================================================
 * SUITE MASTER — Geração de Relatórios (ERP Lollipop)
 * ============================================================
 * Cobertura: Relatório de Vendas por Período, Listagem de Estoque,
 *            e Relatório Financeiro de Fluxo de Caixa.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Geração de Relatórios', () => {
  // Timeout geral de 3 minutos
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // Navega para a tela de relatórios
    console.log('[RELATÓRIOS] Navegando para o módulo de Relatórios...');
    await window.click('#nav-link-relatorios');
    await window.waitForURL(/.*relatorios/);
  });

  test.afterAll(async () => {
    if (window && user) {
      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  test.beforeEach(async () => {
    const url = window.url();
    if (!url.includes('relatorios')) {
      await window.click('#nav-link-relatorios');
      await window.waitForURL(/.*relatorios/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Relatório de Vendas por Período', async () => {
    await window.selectOption('#select-relatorio-tipo', 'vendas');
    await window.click('#btn-relatorio-gerar');

    // Aguarda o resultado (pode ser a tabela de vendas ou o aviso de dados inexistentes)
    const resultado = await Promise.any([
      window.waitForSelector('table', { timeout: 15000 }).then(() => 'tabela'),
      window.waitForSelector('text=Nenhum dado encontrado', { timeout: 15000 }).then(() => 'aviso-vazio')
    ]);

    console.log(`[RELATÓRIOS] Geração de Vendas retornou: ${resultado}`);
    expect(['tabela', 'aviso-vazio'].includes(resultado)).toBe(true);
  });

  test('T02 — Relatório de Inventário de Estoque Atual', async () => {
    await window.selectOption('#select-relatorio-tipo', 'estoque');
    await window.click('#btn-relatorio-gerar');

    // Inventário de estoque sempre deve retornar a tabela contendo cabeçalhos semânticos
    await window.waitForSelector('table', { timeout: 15000 });
    await expect(window.locator('th:has-text("Produto")')).toBeVisible({ timeout: TIMEOUT_ACAO });
    await expect(window.locator('th:has-text("SKU")')).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T03 — Relatório Financeiro de Fluxo de Caixa', async () => {
    await window.selectOption('#select-relatorio-tipo', 'fluxo_caixa');
    await window.click('#btn-relatorio-gerar');

    const resultado = await Promise.any([
      window.waitForSelector('table', { timeout: 15000 }).then(() => 'tabela'),
      window.waitForSelector('text=Nenhum dado encontrado', { timeout: 15000 }).then(() => 'aviso-vazio')
    ]);

    console.log(`[RELATÓRIOS] Geração de Fluxo Financeiro retornou: ${resultado}`);
    
    if (resultado === 'tabela') {
      await expect(window.locator('th:has-text("Resultado Final")')).toBeVisible({ timeout: TIMEOUT_ACAO });
    }
  });
});
