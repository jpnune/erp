// ERP Lollipop — Electron Preload Script
// Expõe APIs seguras para o renderer via contextBridge
// NUNCA expor o objeto inteiro do Node.js — apenas o necessário

const { contextBridge, ipcRenderer } = require('electron')

// Lista de canais IPC permitidos (allowlist de segurança)
const CANAIS_PERMITIDOS = [
  'auth:login',
  'auth:verificar-bloqueio',
  'usuarios:listar',
  'usuarios:criar',
  'usuarios:atualizar',
  'usuarios:alterar-status',
  'usuarios:redefinir-senha',
  'usuarios:enviar-reset-senha',
  'usuarios:deletar',
  'produtos:listar',
  'produtos:buscar',
  'produtos:buscar-barras',
  'produtos:criar',
  'produtos:atualizar',
  'produtos:estoque-minimo',
  'tamanhos:listar',
  'tamanhos:criar',
  'tamanhos:atualizar',
  'tamanhos:deletar',
  'cores:listar',
  'cores:criar',
  'cores:atualizar',
  'cores:deletar',
  'categorias:listar',
  'categorias:criar',
  'categorias:atualizar',
  'categorias:deletar',
  'marcas:listar',
  'marcas:criar',
  'marcas:atualizar',
  'marcas:deletar',
  'estoque:movimentar',
  'estoque:historico',
  'clientes:listar',
  'clientes:criar',
  'clientes:atualizar',
  'clientes:historico-compras',
  'clientes:adicionarVale',
  'clientes:historico-vale',
  'fornecedores:listar',
  'fornecedores:criar',
  'fornecedores:atualizar',
  'caixa:status',
  'caixa:abrir',
  'caixa:fechar',
  'caixa:sangria',
  'caixa:suprimento',
  'caixa:resumo',
  'vendas:criar',
  'vendas:cancelar',
  'vendas:listar-hoje',
  'vendas:buscar',
  'vendas:relatorio',
  'dashboard:kpis',
  'dashboard:vendas-30-dias',
  'dashboard:top-produtos',
  'relatorios:fluxo-caixa',
  'relatorios:estoque',
  'audit:listar',
  'audit:registrar',
  'config:get',
  'config:set',
  'config:todos',
  'backup:criar',
  'backup:escolher-pasta',
  'backup:restaurar',
  'backup:escolher-arquivo',
  'app:versao',
  'app:dados-path',
  'dev:seed-database',
  'raw-sql',
  'seguranca:verificar-senha-config',
  'seguranca:atualizar',
  'seguranca:obter-email',
  'seguranca:obter-smtp',
  'seguranca:redefinir-via-email',
  'sync:agora',
  'sync:testar',
  'sync:status',
  'sync:obter-pendencias',
  'shield:get-keys',
  'imprimir:cupom'
]

let keysRetrieved = false

// Expõe a API de forma segura ao renderer
contextBridge.exposeInMainWorld('electronAPI', {
  /**
   * Obtém as chaves de segurança dinâmicas (auto-destrutivo após a primeira chamada)
   */
  getShieldKeys: () => {
    if (keysRetrieved) {
      return null
    }
    keysRetrieved = true
    return ipcRenderer.sendSync('shield:get-keys')
  },

  /**
   * Invoca um canal IPC e aguarda a resposta do main process
   * @param {string} canal - Nome do canal IPC
   * @param {any} dados - Dados enviados ao main process
   * @returns {Promise<any>} - Resposta do main process
   */
  invoke: (canal, dados) => {
    if (!CANAIS_PERMITIDOS.includes(canal)) {
      throw new Error(`Canal IPC não permitido: ${canal}`)
    }
    return ipcRenderer.invoke(canal, dados)
  },

  /**
   * Escuta eventos enviados do main process para o renderer
   * @param {string} canal - Nome do canal
   * @param {Function} callback - Função chamada ao receber evento
   */
  on: (canal, callback) => {
    if (!CANAIS_PERMITIDOS.includes(canal)) return
    ipcRenderer.on(canal, (_, ...args) => callback(...args))
  },

  /**
   * Envia uma mensagem unidirecional para o main process
   */
  send: (canal, dados) => {
    // Permitir log-message mesmo fora da allowlist principal
    if (canal === 'log-message' || CANAIS_PERMITIDOS.includes(canal)) {
      ipcRenderer.send(canal, dados)
    }
  },

  /**
   * Remove listener de um canal
   */
  off: (canal, callback) => {
    ipcRenderer.removeListener(canal, callback)
  },
})
