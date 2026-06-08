/**
 * ============================================================
 * HELPER DE TESTES CENTRALIZADO — ERP Lollipop
 * ============================================================
 * Centraliza as lógicas de boot do Electron, autenticação,
 * validação rigorosa de variáveis de ambiente e curas de banco.
 * ============================================================
 */

'use strict';

const { _electron: electron } = require('@playwright/test');
const path = require('path');

/**
 * Retorna as credenciais de teste das variáveis de ambiente.
 * Lança um erro fatal se as variáveis não estiverem definidas (5ª Lei).
 */
function obterCredenciais() {
  let user = process.env.TEST_USER;
  let pass = process.env.TEST_PASS;

  if (!user || !pass) {
    try {
      const fs = require('fs');
      const path = require('path');
      const envPath = path.join(__dirname, '../../.env');
      if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf8');
        const userMatch = envContent.match(/LOGIN\s*:\s*["']?([^"'\r\n]+)["']?/);
        const passMatch = envContent.match(/SENHA\s*:\s*["']?([^"'\r\n]+)["']?/);
        if (userMatch && passMatch) {
          user = userMatch[1].trim();
          pass = passMatch[1].trim();
        }
      }
    } catch (e) {
      console.warn('[AUTO-HELPER] Falha ao tentar ler fallback do .env:', e.message);
    }
  }

  if (!user || !pass) {
    throw new Error(
      '❌ [FATAL] Variáveis de ambiente TEST_USER e TEST_PASS ausentes. ' +
      'A suíte de testes foi abortada para evitar mascaramento de falhas.'
    );
  }

  return { user, pass };
}

/**
 * Inicializa a aplicação Electron de forma resiliente, localizando a janela principal.
 * @param {Object} options Configurações extras de inicialização (ex: slowMo)
 * @returns {Promise<{electronApp: Object, window: Object}>}
 */
async function iniciarElectron(options = {}) {
  const slowMo = options.slowMo !== undefined ? options.slowMo : 500;
  console.log('[AUTO-HELPER] Iniciando aplicação Electron...');

  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo,
  });

  // Encaminhar logs do Electron para o console
  electronApp.process().stdout.on('data', (d) =>
    console.log(`[ELECTRON-STDOUT] ${d.toString().trim()}`)
  );
  electronApp.process().stderr.on('data', (d) =>
    console.error(`[ELECTRON-STDERR] ${d.toString().trim()}`)
  );

  let window = null;
  // Tenta localizar a janela principal por até 30 segundos (60 iterações de 500ms)
  for (let i = 0; i < 60; i++) {
    for (const w of electronApp.windows()) {
      try {
        const title = await w.title();
        if (title.includes('ERP Lollipop') && !title.includes('Inicializando')) {
          window = w;
          break;
        }
      } catch (e) {
        // Ignora erros de janelas que fecham/inicializam
      }
    }
    if (window) break;
    await new Promise((r) => setTimeout(r, 500));
  }

  if (!window) {
    await electronApp.close();
    throw new Error('❌ [FATAL] A janela principal do ERP Lollipop não foi localizada ou demorou demais para carregar.');
  }

  console.log(`[AUTO-HELPER] Janela principal selecionada: "${await window.title()}"`);
  return { electronApp, window };
}

/**
 * Realiza o login na aplicação simulando perfeitamente a interação de UI de um operador.
 * @param {Object} window Janela do Electron
 * @param {string} usuario Usuário para login
 * @param {string} senha Senha para login
 * @param {number} timeout Timeout de carregamento
 */
async function fazerLogin(window, usuario, senha, timeout = 15000) {
  console.log(`[AUTO-HELPER] Realizando login na UI para o usuário "${usuario}"...`);
  
  await window.waitForSelector('#login-input', { state: 'visible', timeout });
  await window.fill('#login-input', usuario);
  await window.fill('#senha-input', senha);
  await window.click('#login-btn');
  
  // Aguarda que a barra de navegação lateral (sidebar) seja exibida, indicando sucesso no login
  await window.waitForSelector('#sidebar-nav', { state: 'visible', timeout });
  console.log('[AUTO-HELPER] Login efetuado e sidebar de navegação localizada.');
}

/**
 * Restaura o status de tentativas de login do usuário no SQLite local (Cura de segurança restrita).
 * @param {Object} window Janela do Electron
 * @param {string} usuario Login do usuário a ser curado
 */
async function resetarUsuario(window, usuario) {
  console.log(`[AUTO-HELPER] Executando cura no SQLite para desbloquear usuário "${usuario}"...`);
  try {
    await window.evaluate(async (user) => {
      await window.electronAPI.invoke('raw-sql', {
        sql: 'UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE login = ?',
        params: [user],
      });
    }, usuario);
    console.log('[AUTO-HELPER] Cura executada com sucesso.');
  } catch (e) {
    console.warn(`[AUTO-HELPER] Aviso ao executar cura: ${e.message}`);
  }
}

module.exports = {
  obterCredenciais,
  iniciarElectron,
  fazerLogin,
  resetarUsuario,
};
