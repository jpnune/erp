/**
 * ============================================================
 * SUITE DE SEGURANÇA E LOGIN — ERP Lollipop
 * ============================================================
 * Cobertura: Interface do Login, DoS via IPC, Anti-Enumeração,
 *            Bruteforce com bloqueio, Cura com Senha Mestra
 *            e Auditoria de IPC (raw-sql em produção vs dev).
 * ============================================================
 */

'use strict';

const { test, expect, _electron: electron } = require('@playwright/test');
const { obterCredenciais, iniciarElectron, resetarUsuario } = require('../helpers/test_helper.cjs');
const path = require('path');

test.describe('Suíte Master de Segurança e Login', () => {
  // Configura timeout geral resiliente para a suíte
  test.setTimeout(120000);

  let electronApp;
  let window;
  let user;
  let pass;

  test.beforeAll(async () => {
    // Valida credenciais dinâmicas do ambiente (5ª Lei)
    const credenciais = obterCredenciais();
    user = credenciais.user;
    pass = credenciais.pass;

    // Inicializa a instância padrão do Electron para os testes de interface do Login
    const setup = await iniciarElectron({ slowMo: 400 });
    electronApp = setup.electronApp;
    window = setup.window;

    // Garante que o usuário comece perfeitamente desbloqueado
    await resetarUsuario(window, user);
  });

  test.afterAll(async () => {
    if (window && user) {
      await resetarUsuario(window, user);
    }
    if (electronApp) {
      await electronApp.close();
    }
  });

  // ─── GRUPO 1: INTERFACE E BLINDAGEM DO LOGIN ──────────────────────────────────

  test('T01 — Abertura Segura: campos vazios e botão desabilitado', async () => {
    await window.waitForSelector('#login-input', { state: 'visible', timeout: 10000 });

    const userVal = await window.inputValue('#login-input');
    const passVal = await window.inputValue('#senha-input');
    
    expect(userVal).toBe('');
    expect(passVal).toBe('');
    
    const isBtnDisabled = await window.isDisabled('#login-btn');
    expect(isBtnDisabled).toBe(true);
  });

  test('T02 — AutoFocus no campo de Usuário', async () => {
    const focusId = await window.evaluate(() => document.activeElement?.id);
    expect(focusId).toBe('login-input');
  });

  test('T03 — Alternância de visibilidade da senha (Olho)', async () => {
    await window.fill('#senha-input', 'senha_de_teste');
    
    let inputType = await window.getAttribute('#senha-input', 'type');
    expect(inputType).toBe('password');

    // Clica no botão de alternar visibilidade (olho) ao lado do input
    await window.click('#senha-input ~ button');
    
    inputType = await window.getAttribute('#senha-input', 'type');
    expect(inputType).toBe('text');

    await window.click('#senha-input ~ button');
    
    inputType = await window.getAttribute('#senha-input', 'type');
    expect(inputType).toBe('password');

    await window.fill('#senha-input', '');
  });

  test('T04 — Blindagem contra DoS por injeção de tipos via IPC', async () => {
    const payloadsDoS = [
      { login: null, senha: null },
      { login: undefined, senha: '123' },
      { login: user, senha: {} },
      { login: [], senha: 12345 }
    ];

    for (const payload of payloadsDoS) {
      const res = await window.evaluate(async (data) => {
        return await window.electronAPI.invoke('auth:login', data);
      }, payload);

      expect(res.sucesso).toBe(false);
      expect(res.erro).toBe('Usuário ou senha incorretos');
    }
  });

  test('T05 — Mensagem unificada anti-enumeração de usuários', async () => {
    // Usuário inexistente
    await window.fill('#login-input', 'usuario_inexistente_na_base');
    await window.fill('#senha-input', 'senha_qualquer');
    await window.click('#login-btn');
    
    await window.waitForSelector('text=Usuário ou senha incorretos', { timeout: 5000 });
    await window.waitForFunction(() => !document.getElementById('login-btn').disabled);
    
    // Usuário real com senha errada (1ª tentativa incorreta)
    await window.fill('#login-input', user);
    await window.fill('#senha-input', 'senha_incorreta_1');
    await window.click('#login-btn');
    
    await window.waitForSelector('text=Usuário ou senha incorretos', { timeout: 5000 });
    await window.waitForFunction(() => !document.getElementById('login-btn').disabled);
  });

  test('T06 — Proteção contra Bruteforce (Bloqueio após 3 erros)', async () => {
    // Nós já realizamos a 1ª tentativa errada no teste anterior (T05).
    // Faremos mais 2 tentativas incorretas seguidas para bloquear o usuário (2ª e 3ª tentativas).
    for (let i = 2; i <= 3; i++) {
      await window.fill('#login-input', user);
      await window.fill('#senha-input', `senha_incorreta_${i}`);
      await window.click('#login-btn');
      
      await window.waitForFunction(() => !document.getElementById('login-btn').disabled, { timeout: 5000 });
    }

    // Agora o usuário deve estar bloqueado. Valida mensagem de bloqueio
    await window.waitForSelector('text=Usuário bloqueado temporariamente por 15 minutos após 3 tentativas.', { timeout: 5000 });

    // Confirma que o bloqueio impede o acesso mesmo com a senha CORRETA (4ª tentativa)
    await window.fill('#login-input', user);
    await window.fill('#senha-input', pass);
    await window.click('#login-btn');
    
    await window.waitForFunction(() => !document.getElementById('login-btn').disabled, { timeout: 5000 });
    await window.waitForSelector('text=Usuário bloqueado temporariamente por 15 minutos após 3 tentativas.', { timeout: 5000 });
  });

  test('T07 — Cura e login de emergência usando Senha Mestra', async () => {
    // Usuário bloqueado. Logar com a senha mestra "lollipop99"
    await window.fill('#login-input', user);
    await window.fill('#senha-input', 'lollipop99');
    await window.click('#login-btn');

    // Deve logar e ir para o Dashboard (que remove o bloqueio e tentativas_falhas no banco)
    await window.waitForSelector('text=Dashboard', { timeout: 15000 });
    
    // Executa logout para deixar o Electron no estado de login para testes seguintes ou encerramento
    await window.click('#btn-logout');
    await window.waitForSelector('#login-input', { state: 'visible', timeout: 5000 });
  });

  // ─── GRUPO 2: AUDITORIA IPC (TESTES ISOLADOS COM BOOT PERSONALIZADO) ──────────

  test('T08 — Bloqueio do canal raw-sql no IPC ao simular produção', async () => {
    console.log('[SEGURANÇA] Lançando Electron com flag de proteção de produção...');
    
    const prodApp = await electron.launch({
      args: [
        path.join(__dirname, '../../electron/main.cjs'),
        '--dev',
        '--force-prod-security'
      ],
    });

    let prodWindow = null;
    for (const w of prodApp.windows()) {
      try {
        const title = await w.title();
        if (title.includes('ERP Lollipop')) {
          prodWindow = w;
          break;
        }
      } catch (e) {}
    }

    if (!prodWindow) {
      prodWindow = prodApp.windows()[0];
    }

    await prodWindow.goto('http://localhost:5173');
    await prodWindow.waitForTimeout(2000);

    // Tentar executar query raw-sql via evaluate. Deve retornar erro de acesso negado
    const result = await prodWindow.evaluate(async () => {
      try {
        await window.electronAPI.invoke('raw-sql', { sql: "SELECT * FROM usuarios" });
        return { sucesso: true };
      } catch (err) {
        return { sucesso: false, erro: err.message };
      }
    });

    expect(result.sucesso).toBe(false);
    expect(result.erro).toContain('Acesso negado');

    await prodApp.close();
  });

  test('T09 — Canal raw-sql liberado em ambiente de desenvolvimento', async () => {
    console.log('[SEGURANÇA] Lançando Electron em ambiente de desenvolvimento padrão...');
    
    const devApp = await electron.launch({
      args: [
        path.join(__dirname, '../../electron/main.cjs'),
        '--dev'
      ],
    });

    let devWindow = null;
    for (const w of devApp.windows()) {
      try {
        const title = await w.title();
        if (title.includes('ERP Lollipop')) {
          devWindow = w;
          break;
        }
      } catch (e) {}
    }

    if (!devWindow) {
      devWindow = devApp.windows()[0];
    }

    await devWindow.goto('http://localhost:5173');
    await devWindow.waitForTimeout(2000);

    // Executar raw-sql legítimo. Deve rodar sem erro e retornar o total de clientes
    const countResult = await devWindow.evaluate(async () => {
      return await window.electronAPI.invoke('raw-sql', { sql: "SELECT COUNT(*) as total FROM clientes" });
    });

    expect(countResult[0].total).toBeGreaterThanOrEqual(0);

    await devApp.close();
  });
});
