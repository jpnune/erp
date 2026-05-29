/**
 * ============================================================
 * SUITE MASTER — Gestão de Produtos (ERP Lollipop)
 * ============================================================
 * Cobertura: Renderização Inicial, Cadastro, Tratamento de Erros,
 *            Buscas e Filtros, Edições Simples/Avançadas,
 *            e Deleção Segura com Trava de Confirmação por UI.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Gestão de Produtos', () => {
  // Timeout geral de 3 minutos para permitir todos os fluxos sequenciais
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  // Nome único gerado por execução para evitar conflito de concorrência ou cache de banco
  const nomeProdutoTeste = `PROD-AUTO-${Math.floor(Math.random() * 9000) + 1000}`;

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login resiliente
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // Navega para a tela de produtos
    console.log('[PROD] Navegando para o módulo de Produtos...');
    await window.click('#nav-link-produtos');
    await window.waitForURL(/.*produtos/);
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
    // Garante que estamos na aba correta antes de cada teste
    const url = window.url();
    if (!url.includes('produtos')) {
      await window.click('#nav-link-produtos');
      await window.waitForURL(/.*produtos/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Renderização Inicial da Tela de Produtos', async () => {
    await window.waitForSelector('#btn-novo-produto', { state: 'visible', timeout: TIMEOUT_ACAO });
    
    // Verifica presença da barra de pesquisa e elementos de listagem
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    expect(await inputBusca.isVisible()).toBe(true);

    const tabela = window.locator('table');
    expect(await tabela.isVisible()).toBe(true);
  });

  test('T02 — Tratamento de Erros e Validações de Formulário', async () => {
    await window.click('#btn-novo-produto');
    const modal = window.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
    await modal.waitFor({ state: 'visible', timeout: TIMEOUT_ACAO });

    // Clica em cadastrar com campos em branco para engatilhar as validações nativas do React Hook Form/Zod
    const btnSalvar = window.locator('button:has-text("Cadastrar Produto"), #btn-save-prod');
    await btnSalvar.click();

    // Valida que o modal de formulário continua aberto por erro de submissão
    expect(await modal.isVisible()).toBe(true);

    // Clica no botão de fechar modal (X ou Cancelar)
    const btnFechar = window.locator('button:has-text("Cancelar"), button:has-text("Fechar")').first();
    await btnFechar.click();
    await modal.waitFor({ state: 'hidden', timeout: TIMEOUT_ACAO });
  });

  test('T03 — Cadastro de Novo Produto com Sucesso', async () => {
    await window.click('#btn-novo-produto');
    const modal = window.locator('h3, h2').filter({ hasText: 'Novo Produto' }).first();
    await modal.waitFor({ state: 'visible', timeout: TIMEOUT_ACAO });

    // Preenchimento dos dados do produto simulando interação humana
    await window.fill('#prod-nome', nomeProdutoTeste);
    await window.fill('#prod-categoria', 'ROUPAS-AUTO');
    await window.fill('#prod-custo', '50.00');
    await window.fill('#prod-venda', '120.00');
    await window.fill('#prod-estoque', '15');
    
    // Campo Marca (dinâmico)
    const labelMarca = window.locator('div:has(> label:has-text("Marca")) input');
    if (await labelMarca.count() > 0) {
      await labelMarca.fill('MARCA-TESTE');
    }

    // Clicar em salvar
    await window.click('button:has-text("Cadastrar Produto"), #btn-save-prod');

    // Aguarda o fechamento automático do modal indicando sucesso
    await modal.waitFor({ state: 'hidden', timeout: TIMEOUT_ACAO });
  });

  test('T04 — Busca, Filtragem e Validação na Tabela', async () => {
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBusca.fill(nomeProdutoTeste);
    await window.waitForTimeout(1000);

    const linha = window.locator(`tr:has-text("${nomeProdutoTeste}")`).first();
    await expect(linha).toBeVisible({ timeout: TIMEOUT_ACAO });

    // Confirma que os valores inseridos coincidem com a tabela
    const textoLinha = await linha.textContent();
    expect(textoLinha).toContain('ROUPAS-AUTO');
    expect(textoLinha).toContain('120,00'); // Formatação monetária pt-BR
    expect(textoLinha).toContain('15');
  });

  test('T05 — Edição de Produto (Simples e Avançada)', async () => {
    // Busca o produto criado para editar
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBusca.fill(nomeProdutoTeste);
    await window.waitForTimeout(1000);

    const linha = window.locator(`tr:has-text("${nomeProdutoTeste}")`).first();
    await expect(linha).toBeVisible({ timeout: TIMEOUT_ACAO });

    // Clica no botão de edição (lápis)
    await linha.locator('button[title*="Editar"], .btn-edit').first().click();

    // Aguarda abertura do modal de edição
    await window.waitForSelector('#prod-nome', { timeout: TIMEOUT_ACAO });
    
    // Modifica preço de venda e categoria
    await window.fill('#prod-venda', '150.00');
    await window.fill('#prod-categoria', 'MODA-EDITADA');

    await window.click('button:has-text("Salvar"), #btn-save-edit');
    await window.waitForTimeout(1000);

    // Valida se as alterações foram gravadas na tabela
    await inputBusca.fill(nomeProdutoTeste);
    await window.waitForTimeout(500);
    const textoLinhaEditado = await linha.textContent();
    expect(textoLinhaEditado).toContain('MODA-EDITADA');
    expect(textoLinhaEditado).toContain('150,00');
  });

  test('T06 — Exclusão Segura com Trava de Segurança por UI', async () => {
    // Busca o produto
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBusca.fill(nomeProdutoTeste);
    await window.waitForTimeout(1000);

    const linha = window.locator(`tr:has-text("${nomeProdutoTeste}")`).first();
    await expect(linha).toBeVisible({ timeout: TIMEOUT_ACAO });

    // Abre edição para acessar botão excluir
    await linha.locator('button[title*="Editar"]').first().click();
    
    const btnExcluir = window.locator('button:has-text("Excluir este produto"), button:has-text("Excluir")');
    await btnExcluir.scrollIntoViewIfNeeded();
    await btnExcluir.click();

    // Modal de Trava de Segurança
    // 1. Exige digitar o nome do produto exato
    const inputConfirmaNome = window.locator('input[placeholder*="Digite o nome" i], input[placeholder*="nome aqui" i]');
    await inputConfirmaNome.fill(nomeProdutoTeste);

    // 2. Se houver estoque, o sistema exige digitar a quantidade atual para segurança
    const inputConfirmaQtd = window.locator('input[placeholder*="15"], input[placeholder*="quantidade" i]');
    if (await inputConfirmaQtd.isVisible()) {
      await inputConfirmaQtd.fill('15');
    }

    // Confirma exclusão
    await window.click('button:has-text("Confirmar Exclusão")');
    await window.waitForTimeout(2000);

    // Confirma exclusão na listagem da tabela
    await inputBusca.fill(nomeProdutoTeste);
    await window.waitForTimeout(1000);
    const linhaExiste = await window.isVisible(`tr:has-text("${nomeProdutoTeste}")`);
    expect(linhaExiste).toBe(false);
  });
});
