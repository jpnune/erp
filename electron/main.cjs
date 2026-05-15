// ERP Lollipop — Electron Main Process
// Usa CommonJS (.cjs) porque o projeto tem "type": "module"

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs = require('fs')

// Importa o módulo de banco de dados
const db = require('./database.cjs')
const mockSeeder = require('./mock-seeder.cjs')

const isDev = !!(process.env.VITE_DEV_SERVER_URL) || process.argv.includes('--dev')
const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#0F0F14',
    titleBarStyle: 'default',
    title: 'ERP Lollipop',
    icon: path.join(__dirname, '../public/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
  })

  console.log('[APP] isDev:', isDev, '| URL:', devServerUrl)

  // Carrega a URL de dev ou o build estático
  if (isDev) {
    mainWindow.loadURL(devServerUrl)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  // Remove o menu padrão do Electron
  mainWindow.setMenuBarVisibility(false)

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// ─── Inicialização do App ────────────────────────────────────────────────────

app.whenReady().then(() => {
  // Inicializa o banco de dados antes de abrir a janela
  db.inicializar()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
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

ipcMain.handle('estoque:historico', async (_, { produtoId, limit }) => {
  return db.historicoEstoque(produtoId, limit)
})

// ─── IPC Handlers — Clientes ─────────────────────────────────────────────────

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

// ─── IPC Handlers — Fornecedores ─────────────────────────────────────────────

ipcMain.handle('fornecedores:listar', async () => {
  return db.listarFornecedores()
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

// ─── IPC Handlers — Audit Log ────────────────────────────────────────────────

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
