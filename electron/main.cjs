// ERP Lollipop — Electron Main Process
// Usa CommonJS (.cjs) porque o projeto tem "type": "module"

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const logger = require('./logger.cjs')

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

const isDev = !!(process.env.VITE_DEV_SERVER_URL) || process.argv.includes('--dev')
const isDebug = process.argv.includes('--debug') || process.argv.includes('--devtools')
const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'

// Início do log de sessão
logger.info('Iniciando ERP Lollipop...');
logger.info(`Ambiente: ${isDev ? 'DESENVOLVIMENTO' : 'PRODUÇÃO'}`);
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
      sandbox: false,
      webSecurity: true // Agora podemos reativar a segurança!
    },
  })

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
}

app.whenReady().then(async () => {
  try { 
    if (db && typeof db.inicializar === 'function') {
      db.inicializar() 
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
    dialog.showErrorBox('Erro de Banco de Dados', `Não foi possível inicializar o banco de dados.\n${e.message}`)
  }
  await createWindow()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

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
  return db.criarProduto(dados)
})

ipcMain.handle('produtos:atualizar', async (_, { id, dados }) => {
  return db.atualizarProduto(id, dados)
})

ipcMain.handle('produtos:estoque-minimo', async () => {
  return db.produtosEstoqueMinimo()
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

ipcMain.handle('raw-sql', (e, { sql, params }) => db.execSQL(sql, params))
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
