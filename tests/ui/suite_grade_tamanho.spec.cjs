/**
 * ============================================================
 * SUITE — Grade de Tamanhos & Quantidades (ERP Lollipop)
 * ============================================================
 */

"use strict";

const { test, expect } = require("@playwright/test");
const {
  obterCredenciais,
  iniciarElectron,
  fazerLogin,
  resetarUsuario,
} = require("../helpers/test_helper.cjs");

test.describe("Suíte E2E — Grade de Múltiplos Tamanhos e Quantidades", () => {
  test.setTimeout(420000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 500;
  const nomeProdutoGrade = `GRADE-AUTO-${Math.floor(Math.random() * 9000) + 1000}`;

  test.beforeAll(async () => {
    test.setTimeout(120000);
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login
    const setup = await iniciarElectron({ slowMo: 1000 });
    electronApp = setup.electronApp;
    window = setup.window;

    // Fazer login de forma lenta para acompanhamento visual
    await window.waitForSelector("#login-input", {
      state: "visible",
      timeout: 1000,
    });
    await window.fill("#login-input", user);
    await window.waitForTimeout(500);
    await window.fill("#senha-input", pass);
    await window.waitForTimeout(500);
    await window.click("#login-btn");
    await window.waitForTimeout(500);

    // Aguarda que a barra de navegação lateral (sidebar) seja exibida
    await window.waitForSelector("#sidebar-nav", {
      state: "visible",
      timeout: 1000,
    });

    // Navega para a tela de produtos
    await window.click("#nav-link-produtos");
    await window.waitForTimeout(500);
    await window.waitForURL(/.*produtos/);
  }, 120000);

  test.afterAll(async () => {
    if (window && user) {
      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  test("Deve cadastrar produto com múltiplos tamanhos e quantidades", async () => {
    test.setTimeout(420000);
    const delay = async () => await window.waitForTimeout(1000);

    await window.click("#btn-novo-produto");
    await delay();
    const modal = window
      .locator("h3, h2")
      .filter({ hasText: "Novo Produto" })
      .first();
    await modal.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });

    // Preenche dados básicos
    await window.fill("#prod-nome", nomeProdutoGrade);
    await delay();

    // Seleciona categoria "Infantil" (ou a primeira disponível)
    const selectCat = window.locator("#prod-categoria");
    await selectCat.selectOption({ label: "Infantil" });
    await delay();

    await window.fill("#prod-custo", "25.00");
    await delay();
    await window.fill("#prod-venda", "60.00");
    await delay();

    // Seleciona tamanho "36" no dropdown
    const selectTam = window.locator("#prod-tamanho");
    await selectTam.selectOption({ label: "36" });
    await delay();

    // Clica no botão "+" verde (adicionar tamanho)
    const btnAddTamanho = window.locator(
      'button[title*="Adicionar tamanho" i]',
    );
    await btnAddTamanho.click();
    await delay();

    // Seleciona outro tamanho "38" no dropdown
    await selectTam.selectOption({ label: "38" });
    await delay();
    await btnAddTamanho.click();
    await delay();

    // Preenche a quantidade para o tamanho "36" (primeiro input na lista de grade)
    const inputQtd36 = window.locator(
      'div:has(> span:has-text("TAM. 36")) input[type="number"]',
    );
    await inputQtd36.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });
    await inputQtd36.fill("10");
    await delay();

    // Preenche a quantidade para o tamanho "38" (segundo input na lista de grade)
    const inputQtd38 = window.locator(
      'div:has(> span:has-text("TAM. 38")) input[type="number"]',
    );
    await inputQtd38.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });
    await inputQtd38.fill("15");
    await delay();

    // O campo padrão "Qtd Estoque" deve exibir a mensagem "Definido por tamanho na lista acima"
    const txtQtdEstoque = window
      .locator('div:has-text("Definido por tamanho na lista acima")')
      .first();
    await expect(txtQtdEstoque).toBeVisible();

    // Salva o produto
    await window.click("#btn-salvar-produto");
    await delay();
    await modal.waitFor({ state: "hidden", timeout: TIMEOUT_ACAO });

    // Aguarda carregar produtos e realiza busca
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBusca.fill(nomeProdutoGrade);
    await delay();

    // Clica na linha do grupo do produto para expandir os tamanhos (fadedown)
    const trGrupoProd = window
      .locator(`tr:has-text("${nomeProdutoGrade}")`)
      .first();
    await trGrupoProd.click();
    await delay();

    // Verifica que ambas as variações de tamanho estão visíveis no painel de fadedown
    const btnProdTam36 = window.locator('button:has-text("Tam. 36")').first();
    await expect(btnProdTam36).toBeVisible({ timeout: TIMEOUT_ACAO });

    const btnProdTam38 = window.locator('button:has-text("Tam. 38")').first();
    await expect(btnProdTam38).toBeVisible({ timeout: TIMEOUT_ACAO });

    // Navega para estoque para verificar as quantidades
    await window.click("#nav-link-estoque");
    await delay();
    await window.waitForURL(/.*estoque/);

    const inputBuscaEstoque = window.locator(
      'input[placeholder*="Nome, SKU" i]',
    );
    await inputBuscaEstoque.fill(nomeProdutoGrade);
    await delay();

    // No estoque, expandimos o grupo para ver as variações
    const trGrupo = window
      .locator(`tr:has-text("${nomeProdutoGrade}")`)
      .first();
    await trGrupo.click();
    await delay();

    // Verifica que os botões de tamanhos e quantidades corretos estão visíveis
    const btnTam36 = window.locator('button:has-text("TAM. 36")').first();
    await expect(btnTam36).toBeVisible({ timeout: TIMEOUT_ACAO });
    expect(await btnTam36.textContent()).toContain("10 un");

    const btnTam38 = window.locator('button:has-text("TAM. 38")').first();
    await expect(btnTam38).toBeVisible({ timeout: TIMEOUT_ACAO });
    expect(await btnTam38.textContent()).toContain("15 un");

    // --- EXCLUSÃO EM LOTE ---
    // Volta para a tela de produtos
    await window.click("#nav-link-produtos");
    await delay();
    await window.waitForURL(/.*produtos/);
    await delay();

    // Pesquisa pelo produto
    await inputBusca.fill(nomeProdutoGrade);
    await delay();

    // Clica na linha do grupo para expandir
    await trGrupoProd.click();
    await delay();

    // Clica no botão de tamanho 36 para abrir o modal de edição
    await btnProdTam36.click();
    await delay();

    // Clica em "Excluir este produto"
    await window.click('button:has-text("Excluir este produto")');
    await delay();

    // Preenche as confirmações usando seletores precisos a partir dos labels
    const inputConfNome = window.locator(
      'div:has(> label:has-text("Confirme o Nome do Produto")) input',
    );
    await inputConfNome.fill(nomeProdutoGrade);
    await delay();

    const inputConfQtd = window.locator(
      'div:has(> label:has-text("Confirme a Quantidade em Estoque para Deletar")) input',
    );
    await inputConfQtd.fill("25");
    await delay();

    // Confirma exclusão
    await window.click('button:has-text("Confirmar Exclusão")');
    await delay();

    // Limpa e pesquisa de novo
    await inputBusca.fill("");
    await delay();
    await inputBusca.fill(nomeProdutoGrade);
    await delay();

    // Valida que o grupo e o produto não são exibidos na listagem
    const linhaProdExcluido = window.locator(
      `tr:has-text("${nomeProdutoGrade}")`,
    );
    await expect(linhaProdExcluido).toHaveCount(0);
  });

  test("Deve adicionar novos tamanhos via edição de produto existente", async () => {
    test.setTimeout(420000);
    const delay = async () => await window.waitForTimeout(1000);
    const nomeProdutoEdicao = `GRADE-ED-AUTO-${Math.floor(Math.random() * 9000) + 1000}`;

    // 1. Cadastra um produto com apenas 1 tamanho (36)
    await window.click("#nav-link-produtos");
    await window.waitForTimeout(1000);
    await window.click("#btn-novo-produto");
    await delay();

    const modal = window
      .locator("h3, h2")
      .filter({ hasText: "Novo Produto" })
      .first();
    await modal.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });

    await window.fill("#prod-nome", nomeProdutoEdicao);
    await delay();

    const selectCat = window.locator("#prod-categoria");
    await selectCat.selectOption({ label: "Infantil" });
    await delay();

    await window.fill("#prod-custo", "30.00");
    await delay();
    await window.fill("#prod-venda", "70.00");
    await delay();

    const selectTam = window.locator("#prod-tamanho");
    await selectTam.selectOption({ label: "36" });
    await delay();

    const btnAddTamanho = window.locator(
      'button[title*="Adicionar tamanho" i]',
    );
    await btnAddTamanho.click();
    await delay();

    const inputQtd36 = window.locator(
      'div:has(> span:has-text("TAM. 36")) input[type="number"]',
    );
    await inputQtd36.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });
    await inputQtd36.fill("12");
    await delay();

    await window.click("#btn-salvar-produto");
    await delay();
    await modal.waitFor({ state: "hidden", timeout: TIMEOUT_ACAO });

    // 2. Pesquisa e clica em editar o produto recém criado
    const inputBusca = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBusca.fill(nomeProdutoEdicao);
    await delay();

    const btnEditar = window
      .locator(
        `tr:has-text("${nomeProdutoEdicao}") button[title*="Editar Produto" i]`,
      )
      .first();
    await btnEditar.click();
    await delay();

    const modalEdicao = window
      .locator("h3, h2")
      .filter({ hasText: "Editar Produto" })
      .first();
    await modalEdicao.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });

    // 3. Adiciona um novo tamanho (38) na grade durante a edição
    await selectTam.selectOption({ label: "38" });
    await delay();
    await btnAddTamanho.click();
    await delay();

    const inputQtd38 = window.locator(
      'div:has(> span:has-text("TAM. 38")) input[type="number"]',
    );
    await inputQtd38.waitFor({ state: "visible", timeout: TIMEOUT_ACAO });
    await inputQtd38.fill("18");
    await delay();

    await window.click("#btn-salvar-produto");
    await delay();
    await modalEdicao.waitFor({ state: "hidden", timeout: TIMEOUT_ACAO });

    // 4. Limpa a busca e pesquisa novamente para atualizar a visualização
    await inputBusca.fill("");
    await delay();
    await inputBusca.fill(nomeProdutoEdicao);
    await delay();

    // 5. Clica na linha do grupo do produto para expandir os tamanhos (fadedown)
    const trGrupoProd = window
      .locator(`tr:has-text("${nomeProdutoEdicao}")`)
      .first();
    await trGrupoProd.click();
    await delay();

    // Verifica que ambas as variações de tamanho estão visíveis no painel de fadedown
    const btnProdTam36 = window.locator('button:has-text("Tam. 36")').first();
    await expect(btnProdTam36).toBeVisible({ timeout: TIMEOUT_ACAO });

    const btnProdTam38 = window.locator('button:has-text("Tam. 38")').first();
    await expect(btnProdTam38).toBeVisible({ timeout: TIMEOUT_ACAO });

    // 6. Navega para estoque e valida as quantidades de cada variação
    await window.click("#nav-link-estoque");
    await delay();
    await window.waitForURL(/.*estoque/);

    const inputBuscaEstoque = window.locator(
      'input[placeholder*="Nome, SKU" i]',
    );
    await inputBuscaEstoque.fill(nomeProdutoEdicao);
    await delay();

    const trGrupo = window
      .locator(`tr:has-text("${nomeProdutoEdicao}")`)
      .first();
    await trGrupo.click();
    await delay();

    const btnTam36 = window.locator('button:has-text("TAM. 36")').first();
    await expect(btnTam36).toBeVisible({ timeout: TIMEOUT_ACAO });
    expect(await btnTam36.textContent()).toContain("12 un");

    const btnTam38 = window.locator('button:has-text("TAM. 38")').first();
    await expect(btnTam38).toBeVisible({ timeout: TIMEOUT_ACAO });
    expect(await btnTam38.textContent()).toContain("18 un");

    // --- EXCLUSÃO EM LOTE ---
    // Volta para a tela de produtos
    await window.click("#nav-link-produtos");
    await delay();
    await window.waitForURL(/.*produtos/);
    await delay();

    // Pesquisa pelo produto
    const inputBuscaProd = window.locator('input[placeholder*="Pesquisar" i]');
    await inputBuscaProd.fill(nomeProdutoEdicao);
    await delay();

    // Clica na linha do grupo para expandir
    const trGrupoProdEd = window
      .locator(`tr:has-text("${nomeProdutoEdicao}")`)
      .first();
    await trGrupoProdEd.click();
    await delay();

    // Clica no botão de tamanho 36 para abrir o modal de edição
    const btnProdTam36Ed = window.locator('button:has-text("Tam. 36")').first();
    await btnProdTam36Ed.click();
    await delay();

    // Clica em "Excluir este produto"
    await window.click('button:has-text("Excluir este produto")');
    await delay();

    // Preenche as confirmações usando seletores precisos a partir dos labels
    const inputConfNomeEd = window.locator(
      'div:has(> label:has-text("Confirme o Nome do Produto")) input',
    );
    await inputConfNomeEd.fill(nomeProdutoEdicao);
    await delay();

    const inputConfQtdEd = window.locator(
      'div:has(> label:has-text("Confirme a Quantidade em Estoque para Deletar")) input',
    );
    await inputConfQtdEd.fill("30");
    await delay();

    // Confirma exclusão
    await window.click('button:has-text("Confirmar Exclusão")');
    await delay();

    // Limpa e pesquisa de novo
    await inputBuscaProd.fill("");
    await delay();
    await inputBuscaProd.fill(nomeProdutoEdicao);
    await delay();

    // Valida que o grupo e o produto não são exibidos
    const linhaProdExcluidoEd = window.locator(
      `tr:has-text("${nomeProdutoEdicao}")`,
    );
    await expect(linhaProdExcluidoEd).toHaveCount(0);
  });
});
