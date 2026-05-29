/**
 * ============================================================
 * SUITE MASTER — Dashboard e Navegação (ERP Lollipop)
 * ============================================================
 * Cobertura: Renderização, KPI Cards, Gráficos Recharts, Sidebar,
 *            Alternância de Temas, Responsividade e Navegação
 *            Visual com screenshots de todas as abas.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');
const fs = require('fs');

test.describe('Suíte Master do Dashboard & Navegação', () => {
  // Configura timeout de 3 minutos para permitir a execução completa e fluida
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const TAMANHO_PADRAO = { width: 1400, height: 900 };
  const TAMANHO_PEQUENO = { width: 800, height: 600 };

  test.beforeAll(async () => {
    // Carrega e valida credenciais do ambiente
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Inicializa Electron
    const setup = await iniciarElectron({ slowMo: 500 });
    electronApp = setup.electronApp;
    window = setup.window;

    // Faz login inicial
    await fazerLogin(window, user, pass);
  });

  test.afterAll(async () => {
    if (window && user) {
      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  // ─── GRUPO 1: RENDERING E RESPONSIVIDADE DO DASHBOARD ─────────────────────────

  test('T01 — Estrutura Visual e Textos principais do Dashboard', async () => {
    const h1Texto = await window.textContent('h1');
    expect(h1Texto).toContain('Dashboard');

    const subtituloVisivel = await window.isVisible('p:has-text("Desempenho e indicadores em tempo real")');
    expect(subtituloVisivel).toBe(true);

    expect(await window.isVisible('#btn-atualizar-dados')).toBe(true);
    expect(await window.isVisible('#kpi-cards-grid')).toBe(true);
    expect(await window.isVisible('#grafico-faturamento-30-dias')).toBe(true);
    expect(await window.isVisible('#grafico-mais-vendidos')).toBe(true);
  });

  test('T02 — Responsividade do Layout em 800x600', async () => {
    await window.setViewportSize(TAMANHO_PEQUENO);
    await window.waitForTimeout(1000);

    expect(await window.isVisible('#kpi-cards-grid')).toBe(true);
    expect(await window.isVisible('#grafico-faturamento-30-dias')).toBe(true);
    expect(await window.isVisible('#grafico-mais-vendidos')).toBe(true);
    expect(await window.isVisible('#sidebar-nav')).toBe(true);

    // Retorna ao tamanho padrão
    await window.setViewportSize(TAMANHO_PADRAO);
    await window.waitForTimeout(600);
  });

  test('T03 — Alternância e Persistência do Tema claro ↔ escuro', async () => {
    // 1. Estado inicial deve ser escuro (sem data-theme no html) ou 'dark'
    const temaInicial = await window.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(['dark', null].includes(temaInicial)).toBe(true);

    // 2. Clica para mudar para tema claro
    await window.click('#btn-toggle-tema');
    await window.waitForTimeout(400);
    const temaClaro = await window.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(temaClaro).toBe('light');

    // 3. Volta para o tema escuro
    await window.click('#btn-toggle-tema');
    await window.waitForTimeout(400);
    const temaEscuro = await window.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(['dark', null].includes(temaEscuro)).toBe(true);
  });

  // ─── GRUPO 2: KPI CARDS E GRÁFICOS ──────────────────────────────────────────

  test('T04 — KPIs: Formatos monetários, inteiros e estado do caixa', async () => {
    await window.waitForSelector('#card-kpi-faturamento', { timeout: TIMEOUT_ACAO });
    
    // Faturamento e Ticket Médio em R$ X,XX
    const textoFaturamento = await window.textContent('#card-kpi-faturamento');
    expect(textoFaturamento).toMatch(/R\$\s*\d+[.,]\d{2}/);
    expect(textoFaturamento).not.toContain('NaN');

    const textoTicket = await window.textContent('#card-kpi-ticket-medio');
    expect(textoTicket).toMatch(/R\$\s*\d+[.,]\d{2}/);
    expect(textoTicket).not.toContain('NaN');

    // Estoque crítico (valor inteiro)
    const textoEstoque = await window.textContent('#card-kpi-estoque-critico');
    expect(textoEstoque).toMatch(/\b\d+\b/);
    expect(textoEstoque).not.toMatch(/\d+\.\d/);

    // Status do Caixa
    const textoCaixa = await window.textContent('#card-kpi-status-caixa');
    expect(textoCaixa.includes('Operando') || textoCaixa.includes('Fechado')).toBe(true);
  });

  test('T05 — Gráficos Recharts e Tooltips Interativos', async () => {
    // Gráfico de Faturamento
    await window.waitForSelector('#grafico-faturamento-30-dias svg', { timeout: TIMEOUT_ACAO });
    const svgArea = window.locator('#grafico-faturamento-30-dias svg');
    await svgArea.hover({ position: { x: 300, y: 150 } });
    await window.waitForTimeout(400);
    expect(await window.isVisible('.recharts-tooltip-wrapper')).toBe(true);

    // Gráfico Mais Vendidos
    await window.waitForSelector('#grafico-mais-vendidos svg', { timeout: TIMEOUT_ACAO });
    const svgBarras = window.locator('#grafico-mais-vendidos svg');
    await svgBarras.hover({ position: { x: 200, y: 100 } });
    await window.waitForTimeout(400);
    expect(await window.isVisible('.recharts-tooltip-wrapper')).toBe(true);
  });

  // ─── GRUPO 3: SIDEBAR E IDENTIDADE ──────────────────────────────────────────

  test('T06 — Identidade Visual da Sidebar (Logo, Toggle Lado a Lado, Dados do Usuário)', async () => {
    expect(await window.isVisible('#sidebar-logo-area')).toBe(true);
    expect(await window.isVisible('#sidebar-logo-icone')).toBe(true);
    expect(await window.isVisible('#sidebar-logo-nome')).toBe(true);
    expect(await window.isVisible('#sidebar-logo-subtitulo')).toBe(true);

    // Dados do usuário logado
    const nomeExibido = await window.textContent('#sidebar-usuario-nome');
    expect(nomeExibido.trim().length).toBeGreaterThan(0);

    const perfilExibido = await window.textContent('#sidebar-usuario-perfil');
    expect(['admin', 'gerente', 'vendedor'].some(p => perfilExibido.toLowerCase().includes(p))).toBe(true);
  });

  // ─── GRUPO 4: NAVEGAÇÃO DE ROTAS E SCREENSHOTS (MIGRADO DO MAPA VISUAL) ──────

  test('T07 — Navegação visual em lote de todas as Abas com screenshots', async () => {
    const abas = [
      { nome: 'Dashboard', seletor: '#nav-link-dashboard', titulo: 'Dashboard' },
      { nome: 'PDV', seletor: '#nav-link-pdv', titulo: 'PDV' },
      { nome: 'Produtos', seletor: '#nav-link-produtos', titulo: 'Produtos' },
      { nome: 'Estoque', seletor: '#nav-link-estoque', titulo: 'Estoque' },
      { nome: 'Clientes', seletor: '#nav-link-clientes', titulo: 'Clientes' },
      { nome: 'Fornecedores', seletor: '#nav-link-fornecedores', titulo: 'Fornecedores' },
      { nome: 'Cotacao', seletor: '#nav-link-cotacao', titulo: 'Cotação' },
      { nome: 'Relatorios', seletor: '#nav-link-relatorios', titulo: 'Relatórios' },
      { nome: 'Administracao', seletor: '#nav-link-admin', titulo: 'Administração' }
    ];

    const screenshotsDir = path.join(__dirname, 'screenshots');
    if (!fs.existsSync(screenshotsDir)) {
      fs.mkdirSync(screenshotsDir, { recursive: true });
    }

    for (const aba of abas) {
      console.log(`[DASH-NAV] Clicando na aba: ${aba.nome}`);
      await window.click(aba.seletor);
      await window.waitForTimeout(1000); // Esperar transições e dados de banco
      
      const screenshotPath = path.join(screenshotsDir, `exploracao_${aba.nome.toLowerCase()}.png`);
      await window.screenshot({ path: screenshotPath });
      
      // Valida se estamos de fato na aba clicada através do título ou da URL
      const urlAtual = window.url();
      expect(urlAtual).toContain(aba.nome === 'Dashboard' ? '' : aba.nome.toLowerCase());
    }

    // Retorna ao Dashboard ao final do teste
    await window.click('#nav-link-dashboard');
    await window.waitForSelector('#btn-atualizar-dados', { timeout: TIMEOUT_ACAO });
  });

  test('T08 — Logout Limpo e Redirecionamento', async () => {
    await window.click('#btn-logout');
    await window.waitForSelector('#login-input', { state: 'visible', timeout: TIMEOUT_ACAO });
    expect(await window.isVisible('#sidebar-nav')).toBe(false);

    // Refaz o login para que as Hooks de Cura rodem sem erros no afterAll
    await window.fill('#login-input', user);
    await window.fill('#senha-input', pass);
    await window.click('#login-btn');
    await window.waitForSelector('#sidebar-nav', { state: 'visible', timeout: TIMEOUT_ACAO });
  });
});
