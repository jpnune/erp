/**
 * ============================================================
 * SUITE MASTER — Administração do Sistema (ERP Lollipop)
 * ============================================================
 * Cobertura: Ciclo de Vida do Usuário (Criar, Bloquear, Deletar),
 *            Logs de Auditoria do Sistema, Acesso sob Senha de
 *            Segurança, e Alteração/Persistência de E-mail Sec.
 * ============================================================
 */

'use strict';

const { test, expect } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, fazerLogin, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Administração do Sistema', () => {
  // Timeout geral de 3 minutos
  test.setTimeout(180000);

  let electronApp;
  let window;
  let user;
  let pass;

  const TIMEOUT_ACAO = 10000;
  const ts = Date.now();
  const loginUsuarioTeste = `user${ts}`;
  const nomeUsuarioTeste = `Usuário Auto ${ts}`;
  const novoEmailSeguranca = `seguranca_${ts}@admin.com`;

  test.beforeAll(async () => {
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Boot e login
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    await fazerLogin(window, user, pass);

    // Navega para a tela administrativa
    console.log('[ADMIN] Navegando para o módulo de Administração...');
    await window.click('#nav-link-admin');
    await window.waitForURL(/.*admin/);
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
    if (!url.includes('admin')) {
      await window.click('#nav-link-admin');
      await window.waitForURL(/.*admin/);
    }
  });

  // ─── CENÁRIOS DE TESTE E2E ────────────────────────────────────────────────────

  test('T01 — Gestão de Usuários: Criação de novo Operador', async () => {
    await window.click('#btn-admin-usuario-novo');
    await window.waitForSelector('#input-admin-usuario-nome', { timeout: TIMEOUT_ACAO });

    await window.fill('#input-admin-usuario-nome', nomeUsuarioTeste);
    await window.fill('#input-admin-usuario-login', loginUsuarioTeste);
    await window.fill('#input-admin-usuario-senha', '123456');
    await window.selectOption('#select-admin-usuario-perfil', 'vendedor');
    await window.click('#btn-admin-usuario-salvar');

    // Valida que o operador criado aparece na tabela de usuários
    await expect(window.locator(`text=${nomeUsuarioTeste}`)).toBeVisible({ timeout: 15000 });
  });

  test('T02 — Gestão de Usuários: Bloqueio temporário de Operador', async () => {
    const linha = window.locator(`tr:has-text("${loginUsuarioTeste}")`).first();
    await expect(linha).toBeVisible({ timeout: TIMEOUT_ACAO });

    // Clica no botão de bloquear (ícone de cadeado/ban)
    await linha.locator('button[title="Bloquear"]').click();

    // Valida alteração de status na tabela
    await expect(linha.locator('text=Bloqueado')).toBeVisible({ timeout: 10000 });
  });

  test('T03 — Gestão de Usuários: Remoção (Deleção) de Operador', async () => {
    // Configura tratador de diálogo do Playwright específico para aceitar a exclusão nativa
    const dialogHandler = async dialog => {
      console.log(`[ADMIN-DIALOG] Diálogo: ${dialog.message()}`);
      if (dialog.message().includes('deseja excluir')) {
        await dialog.accept();
      } else {
        await dialog.dismiss();
      }
    };
    
    window.on('dialog', dialogHandler);

    const linha = window.locator(`tr:has-text("${loginUsuarioTeste}")`).first();
    await linha.locator('button[title="Excluir Usuário"]').click();

    // Valida que o usuário sumiu da listagem
    await expect(window.locator(`text=${nomeUsuarioTeste}`)).not.toBeVisible({ timeout: 15000 });
    
    // Remove o escutador de diálogos ao fim do teste
    window.off('dialog', dialogHandler);
  });

  test('T04 — Logs de Auditoria do Sistema', async () => {
    await window.click('#tab-admin-audit');
    await window.waitForSelector('table', { timeout: TIMEOUT_ACAO });

    // Garante que há logs de auditoria populados após as ações de criação e bloqueio
    const contagemLinhas = await window.locator('table tbody tr').count();
    expect(contagemLinhas).toBeGreaterThan(0);

    // Retorna para a aba de usuários ao final
    await window.click('#tab-admin-users');
  });

  test('T05 — Blindagem e Configurações de Segurança (Troca de E-mail de Emergência)', async () => {
    // 1. Abre a aba/painel de Configurações
    await window.click('button:has-text("Configurações")');

    // 2. O painel de segurança deve exigir a Senha de Segurança ("123") para abrir
    const inputSenhaSeguranca = window.locator('input[placeholder="Senha de segurança" i]');
    await inputSenhaSeguranca.waitFor({ state: 'visible', timeout: TIMEOUT_ACAO });
    await inputSenhaSeguranca.fill('123');
    await inputSenhaSeguranca.press('Enter');
    await window.waitForTimeout(1500);

    // 3. Altera o e-mail de segurança/recuperação
    const inputEmail = window.locator('input[type="email"]');
    await inputEmail.waitFor({ state: 'visible', timeout: TIMEOUT_ACAO });
    await inputEmail.fill(novoEmailSeguranca);
    await window.click('button:has-text("Atualizar Credenciais de Segurança")');
    await window.waitForTimeout(1000);

    // 4. Navega para fora (Dashboard) para validar persistência
    await window.click('#nav-link-dashboard');
    await window.waitForURL(/.*dashboard/ || /.*/);
    await window.waitForTimeout(1000);

    // 5. Retorna e valida que o novo e-mail persistiu perfeitamente no banco local
    await window.click('#nav-link-admin');
    await window.waitForURL(/.*admin/);
    await window.click('button:has-text("Configurações")');
    
    // Senha de segurança novamente
    const inputSenhaSeguranca2 = window.locator('input[placeholder="Senha de segurança" i]');
    await inputSenhaSeguranca2.fill('123');
    await inputSenhaSeguranca2.press('Enter');
    await window.waitForTimeout(1500);

    const emailAtual = await window.inputValue('input[type="email"]');
    expect(emailAtual).toBe(novoEmailSeguranca);

    // Retorna para a aba principal (Usuários) ao final
    await window.click('#tab-admin-users');
  });
});
