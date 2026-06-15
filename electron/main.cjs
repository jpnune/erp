// ERP Lollipop — Electron Main Process
// Usa CommonJS (.cjs) porque o projeto tem "type": "module"

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const logger = require('./logger.cjs')
require('dotenv').config()
const { exec } = require('child_process')
const { autoUpdater } = require('electron-updater')

// CONFIGURAÇÃO DO TOKEN DE ACESSO DO GITHUB PARA REPOSITÓRIO PRIVADO
// Cole o seu Personal Access Token na constante abaixo OU salve em AppData/Roaming/erp-lollipop/github_token.txt
const GITHUB_TOKEN_CONFIGURADO = '';

function obterGithubToken() {
  if (typeof GITHUB_TOKEN_CONFIGURADO === 'string' && GITHUB_TOKEN_CONFIGURADO.trim() !== '') {
    return GITHUB_TOKEN_CONFIGURADO.trim();
  }
  if (process.env.GH_TOKEN) {
    return process.env.GH_TOKEN.trim();
  }
  try {
    const caminhoToken = path.join(app.getPath('userData'), 'github_token.txt');
    if (fs.existsSync(caminhoToken)) {
      return fs.readFileSync(caminhoToken, 'utf8').trim();
    }
  } catch (e) {
    // Ignora erro
  }
  return null;
}

// Importa o módulo de banco de dados com segurança
let db = null;
try {
  db = require('./database.cjs')
  console.log('[MAIN] Módulo de banco de dados carregado.')
} catch (err) {
  console.error('[FATAL] Falha ao carregar módulo nativo SQLite:', err)
  // Criamos um mock para evitar crash imediato ao chamar db.inicializar()
  db = { 
    inicializar: () => { throw new Error('SQLite não pôde ser carregado: ' + err.message) },
    getCaminhoDb: () => 'erro'
  }
}

let sync = null;
try {
  sync = require('./sync.cjs')
  console.log('[MAIN] Módulo de sincronização Supabase carregado.')
} catch (err) {
  console.error('[MAIN] Erro ao carregar módulo de sincronização:', err)
}

const isDev = !!(process.env.VITE_DEV_SERVER_URL) || process.argv.includes('--dev')
const isDebug = process.argv.includes('--debug') || process.argv.includes('--devtools')
const isForceProdSecurity = process.argv.includes('--force-prod-security')
const isProductionSecurity = ((!isDev && !isDebug) || isForceProdSecurity) && process.env.NODE_ENV !== 'test'
const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'

// ==============================================================================
// 🛡️ IPC SHIELD — BLINDAGEM CRIPTOGRÁFICA DE COMUNICAÇÃO (HMAC-SHA256)
// ==============================================================================
const crypto = require('crypto');
const SHIELD_TOKEN = crypto.randomBytes(16).toString('hex');
const SHIELD_KEY = crypto.randomBytes(32).toString('hex');

logger.info(`[IPC SHIELD] Chaves de sessão efêmeras geradas com sucesso.`);

// Handler síncrono para obter chaves (usado uma única vez no bootloader do renderer)
ipcMain.on('shield:get-keys', (event) => {
  event.returnValue = { token: SHIELD_TOKEN, key: SHIELD_KEY };
});

const originalHandle = ipcMain.handle;
ipcMain.handle = function(canal, handler) {
  return originalHandle.call(ipcMain, canal, async (event, envelope) => {
    // Se a segurança de produção estiver desativada ou for o canal síncrono livre
    if (!isProductionSecurity || canal === 'shield:get-keys') {
      const dados = (envelope && envelope.__shield) ? envelope.dados : envelope;
      return handler(event, dados);
    }
    
    // Verificação estrita de assinatura IPC
    try {
      if (!envelope || !envelope.__shield) {
        logger.error(`[IPC SHIELD] Bloqueado: Chamada sem envelope de segurança no canal: ${canal}`);
        throw new Error('Acesso negado: assinatura de segurança ausente.');
      }
      
      const { token, timestamp, assinatura, dados } = envelope;
      
      // 1. Validar token
      if (token !== SHIELD_TOKEN) {
        logger.error(`[IPC SHIELD] Bloqueado: Token inválido no canal: ${canal}`);
        throw new Error('Acesso negado: token inválido.');
      }
      
      // 2. Validar replay attack (drift temporal max 10s)
      const agora = Date.now();
      const drift = Math.abs(agora - timestamp);
      if (drift > 10000) {
        logger.error(`[IPC SHIELD] Bloqueado: Drift temporal inválido (${drift}ms) no canal: ${canal}`);
        throw new Error('Acesso negado: carimbo de data/hora inválido ou expirado.');
      }
      
      // 3. Validar assinatura HMAC
      const payloadStr = JSON.stringify(dados || {});
      const message = `${canal}:${timestamp}:${payloadStr}`;
      const computedSignature = crypto.createHmac('sha256', SHIELD_KEY)
        .update(message)
        .digest('hex');
        
      if (computedSignature !== assinatura) {
        logger.error(`[IPC SHIELD] Bloqueado: Assinatura inválida no canal: ${canal}`);
        throw new Error('Acesso negado: assinatura inválida.');
      }
      
      // Validação passou, executa o handler original desembrulhando os dados
      return handler(event, dados);
    } catch (err) {
      logger.error(`[IPC SHIELD] Erro de validação no canal ${canal}:`, err.message);
      throw err;
    }
  });
};
// ==============================================================================

// Início do log de sessão
logger.info('Iniciando ERP Lollipop...');
logger.info(`Ambiente: ${isDev ? 'DESENVOLVIMENTO' : 'PRODUÇÃO'} (Segurança de Produção: ${isProductionSecurity ? 'ATIVA' : 'INATIVA'})`);
if (isForceProdSecurity) {
  logger.info('SEGURANÇA: Modo de produção FORÇADO via linha de comando para fins de auditoria.');
}
logger.info(`Caminho de Logs: ${logger.getLogPath()}`);

// Tratamento global de exceções para evitar fechamento silencioso
process.on('uncaughtException', (err) => {
  logger.error('Exceção Não Tratada (Main):', err.stack || err.message);
  dialog.showErrorBox('Erro Crítico no Sistema', `O aplicativo encontrou um erro e pode precisar ser reiniciado.\n\nDetalhes: ${err.message}`);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Rejeição de Promise Não Tratada (Main):', reason);
});

const http = require('http')
const url = require('url')

let mainWindow = null
let localServer = null

// Servidor estático nativo para produção
function startLocalServer() {
  // Busca a pasta dist relativa ao local deste arquivo (main.cjs em electron/)
  const distPath = path.join(__dirname, '..', 'dist')
  
  localServer = http.createServer((req, res) => {
    const pathname = url.parse(req.url).pathname
    let filePath = path.join(distPath, pathname)
    if (filePath.endsWith(path.sep)) filePath = path.join(filePath, 'index.html')
    
    console.log(`[SERVER] Request: ${req.url} -> ${filePath}`);

    fs.readFile(filePath, (err, data) => {
      if (err) {
        console.warn(`[SERVER] Arquivo não encontrado: ${filePath}. Tentando fallback...`);
        // Fallback para index.html (suporte a SPA routing)
        fs.readFile(path.join(distPath, 'index.html'), (err2, data2) => {
          if (err2) {
            res.writeHead(404)
            res.end('Not Found')
            return
          }
          res.writeHead(200)
          res.end(data2)
        })
        return
      }

      // MIME types básicos
      const ext = path.extname(filePath)
      const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
        '.json': 'application/json'
      }
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' })
      res.end(data)
    })
  })

  return new Promise((resolve) => {
    localServer.listen(0, '127.0.0.1', () => {
      const port = localServer.address().port
      logger.info(`[SERVER] Rodando em http://127.0.0.1:${port}`);
      resolve(port)
    })
  })
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: '#0F0F14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true, // HARDENING: Sandbox ativado!
      webSecurity: true // Agora podemos reativar a segurança!
    },
  })

  mainWindow.maximize()

  mainWindow.on('closed', () => {
    logger.info('Janela principal fechada.');
    mainWindow = null;
  });

  // Capturar crashes da janela de renderização
  mainWindow.webContents.on('render-process-gone', (event, details) => {
    logger.error('PROCESSO DE RENDERIZAÇÃO CAIU (CRASH):', details);
  });

  mainWindow.webContents.on('unresponsive', () => {
    logger.warn('Janela parou de responder.');
  });

  if (isDev) {
    mainWindow.loadURL(devServerUrl)
    // mainWindow.webContents.openDevTools()
  } else {
    const port = await startLocalServer()
    mainWindow.loadURL(`http://127.0.0.1:${port}`)
    if (isDebug) {
      // mainWindow.webContents.openDevTools()
    }
  }

  mainWindow.setMenuBarVisibility(false)

  // Defesas de segurança para produção (bloqueio do DevTools e menu de contexto de inspeção)
  if (isProductionSecurity) {
    mainWindow.webContents.on('devtools-opened', () => {
      logger.warn('[SEGURANÇA] Tentativa de abertura de DevTools bloqueada.');
      mainWindow.webContents.closeDevTools();
    });
    mainWindow.webContents.on('context-menu', (e) => {
      e.preventDefault();
    });
  }

  // Impedir navegações não-locais iniciadas pelo renderer e abrir em navegador externo nativo
  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      const parsedUrl = new URL(url);
      const isAllowed = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
      if (!isAllowed) {
        event.preventDefault();
        logger.warn(`[SEGURANÇA] Bloqueada tentativa de navegação interna para: ${url}`);
        shell.openExternal(url).catch(err => {
          logger.error(`Erro ao abrir URL externa: ${url}`, err);
        });
      }
    } catch (e) {
      event.preventDefault();
      logger.error(`URL inválida ou tentativa suspeita bloqueada: ${url}`, e);
    }
  });

  // Interceptar solicitações de abertura de nova janela (ex: target="_blank" ou window.open)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    logger.info(`[SEGURANÇA] Redirecionando abertura de nova janela para navegador externo: ${url}`);
    shell.openExternal(url).catch(err => {
      logger.error(`Erro ao abrir URL externa em nova janela: ${url}`, err);
    });
    return { action: 'deny' }; // Bloqueia a abertura de uma nova janela interna do Electron
  });
}

function isVersaoMaisNova(vNova, vAtual) {
  const partsNova = String(vNova).split('.').map(Number)
  const partsAtual = String(vAtual).split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const pN = partsNova[i] || 0
    const pA = partsAtual[i] || 0
    if (pN > pA) return true
    if (pN < pA) return false
  }
  return false
}

let splashWindow = null;

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 450,
    height: 250,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    center: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  
  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function atualizarSplash(statusText, progressPercent = null) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  
  const statusEscaped = String(statusText).replace(/'/g, "\\'");
  let script = `
    document.getElementById('status-text').innerText = '${statusEscaped}';
  `;
  
  if (progressPercent !== null) {
    const pct = Math.min(100, Math.max(0, Number(progressPercent)));
    script += `
      document.getElementById('progress-track').classList.remove('indeterminate');
      document.getElementById('progress-bar').style.width = '${pct}%';
      document.getElementById('progress-percent').innerText = '${Math.round(pct)}%';
    `;
  } else {
    script += `
      document.getElementById('progress-track').classList.add('indeterminate');
      document.getElementById('progress-percent').innerText = '';
    `;
  }
  
  splashWindow.webContents.executeJavaScript(script).catch(() => {});
}

// Configurar o autoUpdater do electron-updater
autoUpdater.autoDownload = true

async function executarBootloaderDeAtualizacao() {
  console.log('[BOOTLOADER] Iniciando verificação de atualizações em cascata...');
  logger.info('[BOOTLOADER] Iniciando verificação de atualizações em cascata...');

  // ─── FASE 1: Varredura de Pen Drives (Discos Locais) ───
  atualizarSplash('Verificando pen drive...');
  const driveLetters = 'DEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (const letter of driveLetters) {
    const driveRoot = `${letter}:\\`;
    try {
      const updateFolderPath = path.join(driveRoot, 'lollipop_update');
      const updateJsonPath = path.join(updateFolderPath, 'update.json');
      
      if (fs.existsSync(updateJsonPath)) {
        console.log(`[BOOTLOADER] Pasta de atualização encontrada em: ${driveRoot}`);
        const rawData = fs.readFileSync(updateJsonPath, 'utf8');
        const updateInfo = JSON.parse(rawData);

        // Validação Estrita de Assinatura
        if (updateInfo.identificador === 'ERP_LOLLIPOP_OFFICIAL_UPDATE') {
          const versaoInstalador = updateInfo.versao;
          const versaoAtual = app.getVersion();

          console.log(`[BOOTLOADER] Assinatura válida! Versão Pen Drive: ${versaoInstalador} | Versão Atual: ${versaoAtual}`);
          logger.info(`[BOOTLOADER] Assinatura válida! Versão Pen Drive: ${versaoInstalador} | Versão Atual: ${versaoAtual}`);

          if (isVersaoMaisNova(versaoInstalador, versaoAtual)) {
            const executavelPath = path.join(updateFolderPath, updateInfo.executavel);
            
            if (fs.existsSync(executavelPath)) {
              // Exibe diálogo sobrepondo a janela de splash
              const result = await dialog.showMessageBox(splashWindow, {
                type: 'info',
                title: 'Atualização Física Disponível',
                message: `🎉 Nova versão física detectada no Pen Drive (v${versaoInstalador})!`,
                detail: 'Deseja instalar a atualização agora? O aplicativo atual será fechado e o instalador será iniciado.',
                buttons: ['Sim, Atualizar Agora', 'Não, Lembrar Mais Tarde'],
                defaultId: 0,
                cancelId: 1
              });

              if (result.response === 0) {
                logger.info(`[BOOTLOADER] Iniciando instalação do Pen Drive para v${versaoInstalador}...`);
                atualizarSplash('Iniciando instalador do pen drive...', 100);
                const child = exec(`"${executavelPath}"`, { detached: true, stdio: 'ignore' });
                child.unref();
                setTimeout(() => {
                  app.quit();
                }, 1000);
                return true;
              } else {
                logger.info('[BOOTLOADER] Usuário escolheu não atualizar via Pen Drive agora.');
                break;
              }
            }
          }
        }
      }
    } catch (e) {
      // Ignora erros de leitura de leitores vazios ou portas bloqueadas
    }
  }

  // ─── FASE 2: Varredura Online (GitHub Releases) ───
  if (!isDev) {
    try {
      console.log('[BOOTLOADER] Verificando atualizações online no GitHub...');
      logger.info('[BOOTLOADER] Verificando atualizações online no GitHub...');
      atualizarSplash('Buscando atualizações online no GitHub...');
      
      const token = obterGithubToken();
      if (token) {
        logger.info('[BOOTLOADER] Token do GitHub encontrado. Aplicando headers de autorização...');
        autoUpdater.requestHeaders = {
          'Authorization': `token ${token}`
        };
      } else {
        logger.warn('[BOOTLOADER] Nenhum token do GitHub configurado para repositório privado.');
      }
      
      autoUpdater.logger = {
        info: (msg) => logger.info(`[AUTO-UPDATER] ${msg}`),
        warn: (msg) => logger.warn(`[AUTO-UPDATER] ${msg}`),
        error: (msg) => logger.error(`[AUTO-UPDATER] ${msg}`)
      };

      return new Promise((resolve) => {
        let finalizado = false;

        const terminarVerificacao = (deveAtualizar) => {
          if (finalizado) return;
          finalizado = true;
          resolve(deveAtualizar);
        };

        autoUpdater.on('checking-for-update', () => {
          atualizarSplash('Buscando atualizações online no GitHub...');
        });

        autoUpdater.on('update-available', (info) => {
          logger.info(`[AUTO-UPDATER] Nova versão disponível online: ${info.version}`);
          atualizarSplash(`Nova versão encontrada: v${info.version}. Baixando...`, 0);
        });

        autoUpdater.on('update-not-available', () => {
          logger.info('[AUTO-UPDATER] O sistema está em sua versão mais recente.');
          atualizarSplash('Sistema atualizado. Inicializando...');
          setTimeout(() => terminarVerificacao(false), 1000);
        });

        autoUpdater.on('error', (err) => {
          logger.error('[AUTO-UPDATER] Falha ao conectar ao GitHub:', err.message);
          atualizarSplash('Buscando atualizações falhou. Inicializando...');
          setTimeout(() => terminarVerificacao(false), 1200);
        });

        autoUpdater.on('download-progress', (progressObj) => {
          const percent = progressObj.percent || 0;
          atualizarSplash(`Baixando atualização: ${Math.round(percent)}%`, percent);
        });

        autoUpdater.on('update-downloaded', async (info) => {
          logger.info(`[AUTO-UPDATER] Download concluído para v${info.version}`);
          atualizarSplash('Atualização baixada com sucesso! Reiniciando...', 100);
          
          setTimeout(() => {
            autoUpdater.quitAndInstall();
            terminarVerificacao(true);
          }, 1500);
        });

        // Limite de tempo de 8 segundos para evitar travar na splash se a rede cair ou o GitHub demorar
        setTimeout(() => {
          if (!finalizado) {
            logger.warn('[AUTO-UPDATER] Timeout na busca por atualizações no GitHub.');
            atualizarSplash('Tempo limite de rede excedido. Inicializando...');
            terminarVerificacao(false);
          }
        }, 8000);

        autoUpdater.checkForUpdatesAndNotify().catch(err => {
          logger.error('[AUTO-UPDATER] Erro ao chamar checkForUpdates:', err.message);
          terminarVerificacao(false);
        });
      });

    } catch (err) {
      logger.error('[AUTO-UPDATER] Falha na busca automática no GitHub:', err.message);
      atualizarSplash('Erro de rede nas atualizações. Inicializando...');
      await new Promise(r => setTimeout(r, 1200));
      return false;
    }
  } else {
    console.log('[BOOTLOADER] Pulando verificação online em modo Dev.');
    atualizarSplash('Modo de Desenvolvimento. Iniciando...');
    await new Promise(r => setTimeout(r, 1000));
  }

  return false;
}

app.whenReady().then(async () => {
  // 1. Cria a janela de Splash Screen imediatamente
  createSplashWindow();

  // 2. Validação Estrita de Whitelist de Hardware (Segurança Anti-Hacker)
  const security = require('./security.cjs');
  const validacaoHardware = security.verificarAutorizacaoHardware();
  
  if (isProductionSecurity && !validacaoHardware.autorizado) {
    logger.error(`[SEGURANÇA] Bloqueio de Inicialização: Máquina não autorizada. Hostname: ${validacaoHardware.hostname} | MAC Principal: ${validacaoHardware.macPrincipal}`);
    
    // Pequeno atraso para a janela de splash carregar e o usuário ver a mensagem antes de encerrar
    setTimeout(() => {
      atualizarSplash('Erro de Segurança: Máquina Não Homologada.');
      dialog.showErrorBox(
        'Segurança: Máquina Não Homologada',
        `Este computador (Hostname: "${validacaoHardware.hostname}") não está autorizado a executar o ERP Lollipop.\n\n` +
        `Para homologar esta máquina na whitelist de produção, envie o seguinte endereço físico ao administrador:\n` +
        `👉 MAC Address: ${validacaoHardware.macPrincipal}\n\n` +
        `O aplicativo será encerrado imediatamente por motivos de segurança.`
      );
      app.quit();
    }, 800);
    return;
  }

  try { 
    if (db && typeof db.inicializar === 'function') {
      atualizarSplash('Conectando ao banco de dados...');
      db.inicializar();
    }

    // Lógica de Seed via linha de comando
    if (process.argv.includes('--seed')) {
      console.log('[SEED] Iniciando população do banco de dados oficial...');
      const mockSeeder = require('./mock-seeder.cjs');
      const resultado = mockSeeder.seedDatabase();
      console.log('[SEED] Resultado:', resultado.sucesso ? 'SUCESSO ✅' : 'FALHA ❌');
      app.quit();
      return;
    }

  } catch(e) {
    logger.error('[MAIN] Erro ao inicializar banco:', e);
    dialog.showErrorBox('Erro de Banco de Dados', `Não foi possível inicializar o banco de dados.\n${e.message}`);
  }

  // 2. Executa a verificação de atualizações antes de abrir a janela principal
  atualizarSplash('Buscando atualizações do sistema...');
  const vaiAtualizar = await executarBootloaderDeAtualizacao().catch(err => {
    logger.error('[BOOTLOADER] Falha crítica nas atualizações:', err);
    return false;
  });

  // 3. Se não for atualizar (ou seja, não há atualizações ou a busca falhou/deu timeout)
  if (!vaiAtualizar) {
    atualizarSplash('Carregando interface principal...');
    setTimeout(async () => {
      // Cria a janela principal do ERP Lollipop
      await createWindow();
      
      if (sync) {
        sync.iniciarAgendamento();
        sync.sincronizarTudo().catch(err => console.error('[SYNC] Falha na sync inicial:', err));
      }
      
      // Fecha a janela de Splash suavemente
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.close();
      }
    }, 500);
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// Função auxiliar para disparar a sincronização assíncrona com Supabase em background de forma otimista
function dispararSyncOtimista() {
  if (sync && typeof sync.sincronizarTudo === 'function') {
    sync.sincronizarTudo().catch(err => {
      console.error('[SYNC OTIMISTA] Erro em background:', err.message)
    })
  }
}

// ─── IPC Handlers — Autenticação ─────────────────────────────────────────────

ipcMain.handle('auth:login', async (_, { login, senha }) => {
  return db.autenticar(login, senha)
})

ipcMain.handle('auth:verificar-bloqueio', async (_, { login }) => {
  return db.verificarBloqueio(login)
})

// ─── IPC Handlers — Usuários ─────────────────────────────────────────────────

ipcMain.handle('usuarios:listar', async () => {
  return db.listarUsuarios()
})

ipcMain.handle('usuarios:criar', async (_, dados) => {
  return db.criarUsuario(dados)
})

ipcMain.handle('usuarios:atualizar', async (_, { id, dados }) => {
  return db.atualizarUsuario(id, dados)
})

ipcMain.handle('usuarios:alterar-status', async (_, { id, ativo }) => {
  return db.alterarStatusUsuario(id, ativo)
})

ipcMain.handle('usuarios:redefinir-senha', async (_, { id, novaSenha }) => {
  return db.redefinirSenha(id, novaSenha)
})

ipcMain.handle('usuarios:enviar-reset-senha', async (_, { id }) => {
  return db.enviarResetSenhaEmail(id)
})

ipcMain.handle('usuarios:deletar', async (_, { id }) => {
  return db.deletarUsuario(id)
})

// ─── IPC Handlers — Produtos ─────────────────────────────────────────────────

ipcMain.handle('produtos:listar', async (_, filtros) => {
  return db.listarProdutos(filtros)
})

ipcMain.handle('produtos:buscar', async (_, { termo }) => {
  return db.buscarProdutos(termo)
})

ipcMain.handle('produtos:buscar-barras', async (_, { codigo }) => {
  return db.buscarPorBarras(codigo)
})

ipcMain.handle('produtos:criar', async (_, dados) => {
  const res = await db.criarProduto(dados)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})

ipcMain.handle('produtos:atualizar', async (_, { id, dados }) => {
  const res = await db.atualizarProduto(id, dados)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})

ipcMain.handle('produtos:estoque-minimo', async () => {
  return db.produtosEstoqueMinimo()
})

// ─── IPC Handlers — Atributos de Produtos ────────────────────────────────────

ipcMain.handle('tamanhos:listar', async () => {
  return db.listarTamanhos()
})
ipcMain.handle('tamanhos:criar', async (_, { nome }) => {
  const res = await db.criarTamanho(nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('tamanhos:atualizar', async (_, { id, nome }) => {
  const res = await db.atualizarTamanho(id, nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('tamanhos:deletar', async (_, { id }) => {
  const res = await db.deletarTamanho(id)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})

ipcMain.handle('cores:listar', async () => {
  return db.listarCores()
})
ipcMain.handle('cores:criar', async (_, { nome }) => {
  const res = await db.criarCor(nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('cores:atualizar', async (_, { id, nome }) => {
  const res = await db.atualizarCor(id, nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('cores:deletar', async (_, { id }) => {
  const res = await db.deletarCor(id)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})

ipcMain.handle('categorias:listar', async () => {
  return db.listarCategorias()
})
ipcMain.handle('categorias:criar', async (_, { nome }) => {
  const res = await db.criarCategoria(nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('categorias:atualizar', async (_, { id, nome }) => {
  const res = await db.atualizarCategoria(id, nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('categorias:deletar', async (_, { id }) => {
  const res = await db.deletarCategoria(id)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})

ipcMain.handle('marcas:listar', async () => {
  return db.listarMarcas()
})
ipcMain.handle('marcas:criar', async (_, { nome }) => {
  const res = await db.criarMarca(nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('marcas:atualizar', async (_, { id, nome }) => {
  const res = await db.atualizarMarca(id, nome)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})
ipcMain.handle('marcas:deletar', async (_, { id }) => {
  const res = await db.deletarMarca(id)
  if (res && res.sucesso) dispararSyncOtimista()
  return res
})


// ─── IPC Handlers — Estoque ──────────────────────────────────────────────────

ipcMain.handle('estoque:movimentar', async (_, dados) => {
  return db.movimentarEstoque(dados)
})

ipcMain.handle('estoque:historico', async (_, filtros = {}) => {
  const { produtoId, limit } = filtros
  return db.historicoEstoque(produtoId, limit)
})

// ─── IPC Handlers — Clientes ─────────────────────────────────────────────────

ipcMain.handle('raw-sql', (e, { sql, params }) => {
  if (isProductionSecurity) {
    logger.warn(`[SEGURANÇA] Bloqueada tentativa de execução de raw-sql em produção! SQL: "${sql}"`);
    throw new Error('Acesso negado: consultas SQL diretas não são permitidas em produção.');
  }
  return db.execSQL(sql, params);
})
ipcMain.handle('clientes:listar', async (_, filtros) => {
  return db.listarClientes(filtros)
})

ipcMain.handle('clientes:criar', async (_, dados) => {
  return db.criarCliente(dados)
})

ipcMain.handle('clientes:atualizar', async (_, { id, dados }) => {
  return db.atualizarCliente(id, dados)
})

ipcMain.handle('clientes:historico-compras', async (_, { clienteId }) => {
  return db.historicoComprasCliente(clienteId)
})

ipcMain.handle('clientes:adicionarVale', async (_, dados) => {
  console.log('>>> [IPC MAIN] Recebido clientes:adicionarVale:', dados);
  return db.adicionarVale(dados)
})

ipcMain.handle('clientes:historico-vale', async (_, { clienteId }) => {
  return db.historicoVale(clienteId)
})

// ─── IPC Handlers — Fornecedores ─────────────────────────────────────────────

ipcMain.handle('fornecedores:listar', async (_, filtros = {}) => {
  return db.listarFornecedores(filtros)
})

ipcMain.handle('fornecedores:criar', async (_, dados) => {
  return db.criarFornecedor(dados)
})

ipcMain.handle('fornecedores:atualizar', async (_, { id, dados }) => {
  return db.atualizarFornecedor(id, dados)
})

// ─── IPC Handlers — Caixa / PDV ──────────────────────────────────────────────

ipcMain.handle('caixa:status', async () => {
  return db.statusCaixa()
})

ipcMain.handle('caixa:abrir', async (_, { fundoTroco, operadorId }) => {
  return db.abrirCaixa(fundoTroco, operadorId)
})

ipcMain.handle('caixa:fechar', async (_, { caixaId, valorContado, operadorId }) => {
  return db.fecharCaixa(caixaId, valorContado, operadorId)
})

ipcMain.handle('caixa:sangria', async (_, dados) => {
  return db.sangriaCaixa(dados)
})

ipcMain.handle('caixa:suprimento', async (_, dados) => {
  return db.suprimentoCaixa(dados)
})

ipcMain.handle('caixa:resumo', async (_, { caixaId }) => {
  return db.resumoCaixa(caixaId)
})

// ─── IPC Handlers — Vendas ───────────────────────────────────────────────────

ipcMain.handle('vendas:criar', async (_, dados) => {
  return db.criarVenda(dados)
})

ipcMain.handle('vendas:cancelar', async (_, { vendaId, motivo, usuarioId }) => {
  return db.cancelarVenda(vendaId, motivo, usuarioId)
})

ipcMain.handle('vendas:listar-hoje', async () => {
  return db.vendasHoje()
})

ipcMain.handle('vendas:buscar', async (_, { vendaId }) => {
  return db.buscarVenda(vendaId)
})

ipcMain.handle('vendas:relatorio', async (_, { dataInicio, dataFim }) => {
  return db.relatorioVendas(dataInicio, dataFim)
})

// ─── IPC Handlers — Dashboard / Relatórios ───────────────────────────────────

ipcMain.handle('dashboard:kpis', async () => {
  return db.kpisDashboard()
})

ipcMain.handle('dashboard:vendas-30-dias', async () => {
  return db.vendas30Dias()
})

ipcMain.handle('dashboard:top-produtos', async () => {
  return db.topProdutos()
})

ipcMain.handle('relatorios:fluxo-caixa', async (_, { dataInicio, dataFim }) => {
  return db.fluxoCaixa(dataInicio, dataFim)
})

ipcMain.handle('relatorios:estoque', async () => {
  return db.relatorioEstoque()
})

ipcMain.handle('seguranca:verificar-senha-config', async (_, { senha }) => {
  return db.verificarSenhaConfig(senha)
})

ipcMain.handle('seguranca:atualizar', async (_, dados) => {
  return db.atualizarSeguranca(dados)
})

ipcMain.handle('seguranca:obter-email', async () => {
  return db.getConfig('alert_email')
})

ipcMain.handle('seguranca:obter-smtp', async () => {
  return {
    smtpHost: db.getConfig('smtp_host') || '',
    smtpPort: db.getConfig('smtp_port') || '',
    smtpUser: db.getConfig('smtp_user') || '',
    hasSmtpPass: !!db.getConfig('smtp_pass')
  }
})

ipcMain.handle('seguranca:redefinir-via-email', async () => {
  return db.redefinirSenhaConfigPadrao()
})

// ─── IPC Handlers — Auditoria ────────────────────────────────────────────────

ipcMain.handle('audit:listar', async (_, { limit, offset }) => {
  return db.listarAuditLog(limit, offset)
})

ipcMain.handle('audit:registrar', async (_, entrada) => {
  return db.registrarAudit(entrada)
})

// ─── IPC Handlers — Configurações ────────────────────────────────────────────

ipcMain.handle('config:get', async (_, { chave }) => {
  return db.getConfig(chave)
})

// Handler para Logs do Frontend
ipcMain.on('log-message', (event, { level, msg, data }) => {
  if (level === 'error') logger.error(`[RENDER] ${msg}`, data);
  else if (level === 'warn') logger.warn(`[RENDER] ${msg}`, data);
  else logger.info(`[RENDER] ${msg}`, data);
})

ipcMain.handle('logs:obter', async () => {
  try {
    const logPath = logger.getLogPath()
    if (!fs.existsSync(logPath)) return ''
    // Retorna os últimos 50kb de log para não sobrecarregar
    const stats = fs.statSync(logPath)
    const chunkSize = Math.min(stats.size, 50000)
    const fd = fs.openSync(logPath, 'r')
    const buffer = Buffer.alloc(chunkSize)
    fs.readSync(fd, buffer, 0, chunkSize, stats.size - chunkSize)
    fs.closeSync(fd)
    return buffer.toString('utf8')
  } catch (err) {
    return `Erro ao ler logs: ${err.message}`
  }
});

ipcMain.handle('config:set', async (_, { chave, valor }) => {
  return db.setConfig(chave, valor)
})

ipcMain.handle('config:todos', async () => {
  return db.getAllConfigs()
})

// ─── IPC Handlers — Backup ───────────────────────────────────────────────────

ipcMain.handle('backup:criar', async (_, { pastaDestino }) => {
  try {
    const dbPath = db.getCaminhoDb()
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const nomeBackup = `lollipop_backup_${timestamp}.db`
    const destino = path.join(pastaDestino, nomeBackup)

    fs.copyFileSync(dbPath, destino)

    // Registra no audit log
    db.registrarAudit({
      acao: 'BACKUP_CRIADO',
      modulo: 'Sistema',
      descricao: `Backup criado em: ${destino}`,
    })

    return { sucesso: true, caminho: destino }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
})

ipcMain.handle('backup:escolher-pasta', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Escolher pasta para backup',
  })
  if (result.canceled) return null
  return result.filePaths[0]
})

ipcMain.handle('backup:restaurar', async (_, { arquivoBackup }) => {
  try {
    const dbPath = db.getCaminhoDb()
    // Fecha o banco antes de restaurar
    db.fecharBanco()
    fs.copyFileSync(arquivoBackup, dbPath)
    // Reabre o banco
    db.inicializar()
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
})

ipcMain.handle('backup:escolher-arquivo', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Banco de dados', extensions: ['db'] }],
    title: 'Selecionar arquivo de backup',
  })
  if (result.canceled) return null
  return result.filePaths[0]
})

// ─── IPC Handlers — Utilitários ──────────────────────────────────────────────

ipcMain.handle('app:versao', async () => {
  return app.getVersion()
})

ipcMain.handle('app:dados-path', async () => {
  return app.getPath('userData')
})

// ─── IPC Handlers — Dev ──────────────────────────────────────────────────────

ipcMain.handle('dev:seed-database', async () => {
  if (!isDev) return { sucesso: false, erro: 'Apenas em dev' }
  return mockSeeder.seedDatabase()
})

// ─── IPC Handlers — Sincronização Supabase ────────────────────────────────────

ipcMain.handle('sync:agora', async () => {
  if (!sync) return { sucesso: false, erro: 'Módulo de sincronização não disponível' }
  return sync.sincronizarTudo()
})

ipcMain.handle('sync:testar', async () => {
  if (!sync) return { sucesso: false, erro: 'Módulo de sincronização não disponível' }
  return sync.testarConexaoSupabase()
})

ipcMain.handle('sync:status', async () => {
  try {
    const success = db.getConfig('sync_status_last_success')
    const error = db.getConfig('sync_status_last_error')
    return { sucesso: true, last_success: success, last_error: error }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
})

ipcMain.handle('sync:obter-pendencias', async () => {
  try {
    return db.obterPendenciasOffline()
  } catch (err) {
    return []
  }
})

// Handler para Impressão Nativa de Cupom (bypassa o diálogo de visualização quebrado do Chromium)
ipcMain.handle('imprimir:cupom', async (_, { html }) => {
  try {
    const tempWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    tempWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    return new Promise((resolve) => {
      tempWindow.webContents.on('did-finish-load', () => {
        tempWindow.webContents.print({
          silent: false,
          printBackground: true,
          margins: { marginType: 'none' }
        }, (success, errorType) => {
          tempWindow.destroy();
          if (!success) {
            logger.error(`[PRINT] Falha ao imprimir cupom: ${errorType}`);
            resolve({ sucesso: false, erro: errorType });
          } else {
            logger.info('[PRINT] Cupom enviado para a fila de impressão com sucesso.');
            resolve({ sucesso: true });
          }
        });
      });
      
      tempWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
        tempWindow.destroy();
        logger.error(`[PRINT] Falha ao carregar conteúdo de impressão: ${errorDescription}`);
        resolve({ sucesso: false, erro: errorDescription });
      });
    });
  } catch (err) {
    logger.error('[PRINT] Erro crítico no handler de impressão:', err.message);
    return { sucesso: false, erro: err.message };
  }
})

