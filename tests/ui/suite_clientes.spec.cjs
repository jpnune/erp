/**
 * ============================================================
 * SUITE MASTER — Gestão de Clientes (ERP Lollipop)
 * ============================================================
 * Cobertura: Cadastro de Cliente, Busca e Filtragem de Dados,
 *            Edição Cadastral, e Inclusão de Vale-Troca.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Gestão de Clientes', () => {
  // Timeout geral de 3 minutos
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const ts = Date.now();
  const nomeClienteTeste = `CLIENTE-AUTO-${ts}`;
  const cpfClienteTeste = ts.toString().substring(0, 11).padStart(11, '0');

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login resiliente
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // Navega para a tela de clientes
    console.log('[CLIENTES] Navegando para o módulo de Clientes...');
    await window.click('#nav-link-clientes');
    await window.waitForURL(/.*clientes/);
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
    if (!url.includes('clientes')) {
      await window.click('#nav-link-clientes');
      await window.waitForURL(/.*clientes/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Cadastro de Novo Cliente com Sucesso', async () => {
    await window.click('button:has-text("Novo Cliente")');
    await window.waitForSelector('#input-cliente-nome', { timeout: TIMEOUT_ACAO });

    // Preenche dados do cliente
    await window.fill('#input-cliente-nome', nomeClienteTeste);
    await window.fill('#input-cliente-cpf', cpfClienteTeste);
    await window.fill('#input-cliente-telefone-0', '11999998888');
    await window.fill('#input-cliente-data-nasc', '1990-01-01');
    await window.fill('input[type="email"]', `auto_${ts}@teste.com`);
    
    // Endereço
    await window.fill('label:has-text("Logradouro") + input', 'Rua das Orquídeas');
    await window.fill('label:has-text("Número") + input', '500');
    await window.fill('label:has-text("Bairro") + input', 'Jardim Florido');
    await window.fill('label:has-text("Cidade") + input', 'Campinas');
    await window.fill('input[placeholder="00000000"]', '13087000');

    await window.click('#btn-cliente-salvar');

    // Valida se o modal fechou com sucesso
    await expect(window.locator('h3:has-text("Novo Cliente")')).not.toBeVisible({ timeout: 15000 });
  });

  test('T02 — Busca de Cliente e Validação na Tabela', async () => {
    const inputBusca = window.locator('input[placeholder*="Buscar por nome" i]');
    await inputBusca.fill(nomeClienteTeste);
    await window.waitForTimeout(1000);

    const linha = window.locator(`tr:has-text("${nomeClienteTeste}")`).first();
    await expect(linha).toBeVisible({ timeout: TIMEOUT_ACAO });
    await expect(linha.locator('text=Jardim Florido')).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T03 — Edição Cadastral de Cliente', async () => {
    const inputBusca = window.locator('input[placeholder*="Buscar por nome" i]');
    await inputBusca.fill(nomeClienteTeste);
    await window.waitForTimeout(500);

    const linha = window.locator(`tr:has-text("${nomeClienteTeste}")`).first();
    await linha.locator('button[title="Editar Cliente"]').click({ force: true });

    // Modifica o bairro do cliente
    await window.waitForSelector('label:has-text("Bairro") + input', { timeout: TIMEOUT_ACAO });
    await window.fill('label:has-text("Bairro") + input', 'Bairro Atualizado Auto');
    await window.click('button:has-text("Confirmar e Salvar")');

    await expect(window.locator('h3:has-text("Editar Cliente")')).not.toBeVisible({ timeout: TIMEOUT_ACAO });

    // Valida persistência da edição
    await inputBusca.fill('');
    await inputBusca.fill(nomeClienteTeste);
    await window.waitForTimeout(500);
    await expect(window.locator(`tr:has-text("Bairro Atualizado Auto")`)).toBeVisible({ timeout: TIMEOUT_ACAO });
  });

  test('T04 — Adição e Gerenciamento de Saldo de Vale-Troca', async () => {
    const inputBusca = window.locator('input[placeholder*="Buscar por nome" i]');
    await inputBusca.fill(nomeClienteTeste);
    await window.waitForTimeout(500);

    const linha = window.locator(`tr:has-text("${nomeClienteTeste}")`).first();
    // Abre o modal de histórico e vale-troca
    await linha.locator('button[title*="Histórico"]').click({ force: true });

    await window.waitForSelector('text=Saldo Vale-Troca', { timeout: TIMEOUT_ACAO });
    await window.fill('input[placeholder="0.00"]', '50.00');
    await window.click('button:has-text("Add")');

    // Valida que o saldo atualizou no modal
    await expect(window.locator('#saldo-vale-troca-modal')).toContainText('50,00', { timeout: 15000 });

    // Fecha o modal clicando no X
    await window.click('button >> svg.lucide-x');
    await window.waitForTimeout(1000);

    // Valida que o saldo de vale-troca atualizou na listagem principal da tabela
    await expect(window.locator(`tr:has-text("${nomeClienteTeste}") >> text=R$ 50,00`)).toBeVisible({ timeout: TIMEOUT_ACAO });
  });
});
