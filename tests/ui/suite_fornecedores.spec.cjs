/**
 * ============================================================
 * SUITE MASTER — Gestão de Fornecedores (ERP Lollipop)
 * ============================================================
 * Cobertura: Cadastro de Fornecedor, Busca de Fornecedores
 *            e Edição Cadastral de Fornecedor por UI.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Gestão de Fornecedores', () => {
  // Timeout geral de 3 minutos
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const ts = Date.now();
  const nomeFornecedorTeste = `FORNECEDOR-AUTO-${ts}`;
  const cnpjFornecedorTeste = ts.toString().substring(0, 14).padStart(14, '0');

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login resiliente
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // Navega para a tela de fornecedores
    console.log('[FORNECEDORES] Navegando para o módulo de Fornecedores...');
    await window.click('#nav-link-fornecedores');
    await window.waitForURL(/.*fornecedores/);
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
    if (!url.includes('fornecedores')) {
      await window.click('#nav-link-fornecedores');
      await window.waitForURL(/.*fornecedores/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Cadastro de Novo Fornecedor com Sucesso', async () => {
    await window.click('#btn-fornecedor-novo');
    await window.waitForSelector('#input-fornecedor-nome', { timeout: TIMEOUT_ACAO });

    // Preenche dados do fornecedor
    await window.fill('#input-fornecedor-nome', nomeFornecedorTeste);
    await window.fill('#input-fornecedor-cnpj', cnpjFornecedorTeste);
    await window.fill('#input-fornecedor-contato', 'GERENTE DE VENDAS AUTO');
    await window.fill('#input-fornecedor-telefone', '1144445555');
    await window.fill('#input-fornecedor-email', `forn_auto_${ts}@teste.com`);
    
    // Endereço
    await window.fill('#input-fornecedor-cep', '01001000');
    await window.fill('#input-fornecedor-logradouro', 'Av. Central de Suprimentos');
    await window.fill('#input-fornecedor-numero', '999');
    await window.fill('#input-fornecedor-bairro', 'Distrito Industrial');
    await window.fill('#input-fornecedor-cidade', 'São Paulo');
    await window.selectOption('#select-fornecedor-estado', 'SP');
    await window.fill('#input-fornecedor-complemento', 'Galpão A');
    
    // Forma de Pagamento
    await window.fill('#input-fornecedor-pagamento', 'PIX, BOLETO 30/60 DIAS');

    await window.click('#btn-fornecedor-salvar');

    // Valida se o modal fechou
    await expect(window.locator('h3:has-text("Novo Fornecedor")')).not.toBeVisible({ timeout: 15000 });
  });

  test('T02 — Busca de Fornecedor na Tabela', async () => {
    const inputBusca = window.locator('#input-fornecedor-busca');
    await inputBusca.fill(nomeFornecedorTeste);
    await window.waitForTimeout(1000);

    // Valida se o fornecedor cadastrado aparece na listagem
    await expect(window.locator(`text=${nomeFornecedorTeste}`)).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T03 — Edição Cadastral de Fornecedor', async () => {
    const inputBusca = window.locator('#input-fornecedor-busca');
    await inputBusca.fill(nomeFornecedorTeste);
    await window.waitForTimeout(500);

    // Abre edição da primeira linha filtrada
    await window.click('table tbody tr:first-child button[title="Editar Fornecedor"]');
    await window.waitForSelector('h3:has-text("Editar Fornecedor")', { timeout: TIMEOUT_ACAO });

    // Altera nome do contato
    await window.fill('#input-fornecedor-contato', 'CONTATO ATUALIZADO AUTO');
    await window.click('#btn-fornecedor-salvar');

    // Valida fechamento do modal
    await expect(window.locator('h3:has-text("Editar Fornecedor")')).not.toBeVisible({ timeout: TIMEOUT_ACAO });

    // Valida alteração na tabela
    await expect(window.locator('text=CONTATO ATUALIZADO AUTO')).toBeVisible({ timeout: TIMEOUT_ACAO });
  });
});
