// API helper — abstrai a comunicação com o Electron
// Quando roda no navegador (dev sem Electron), usa mock data

// === TEST SWITCH ===
// Mude para TRUE para forçar o uso do mock data mesmo no Electron
const FORCE_TEST_MODE = false 

const isElectron = typeof window !== 'undefined' && window.electronAPI !== undefined

export async function invoke<T = unknown>(canal: string, dados?: any): Promise<T> {
  if (isElectron && !FORCE_TEST_MODE) {
    return window.electronAPI.invoke(canal, dados) as Promise<T>
  }
  // Mock para desenvolvimento no navegador sem Electron
  console.warn(`[Mock IPC] ${canal}`, dados)
  
  // Pequeno delay para simular rede/banco
  await new Promise(r => setTimeout(r, 100))
  
  return mockHandler(canal, dados) as T
}

// ─── Estado do Mock em Memória (Stateful Mock) ───────────────────────────────

const mockDB = {
  config: { nome_loja: 'Loja Lollipop (Test Mode)', telefone_loja: '(11) 9999-9999', endereco_loja: 'Rua Mock, 123' },
  usuarios: [
    { id: 1, nome: 'Admin (Mock)', login: 'admin', perfil: 'admin', ativo: 1, criado_em: new Date().toISOString() }
  ],
  produtos: [
    { id: 1, nome: 'Camiseta Básica P', sku: 'CB-001', preco_venda: 50, preco_custo: 20, estoque_atual: 45, estoque_minimo: 10, ativo: 1 },
    { id: 2, nome: 'Calça Jeans M', sku: 'CJ-002', preco_venda: 150, preco_custo: 80, estoque_atual: 32, estoque_minimo: 15, ativo: 1 },
  ],
  clientes: [
    { id: 1, nome: 'Cliente VIP', telefone: '(11) 98888-8888', saldo_vale_troca: 100 },
    { id: 2, nome: 'Cliente Comum', telefone: '(11) 97777-7777', saldo_vale_troca: 0 },
  ],
  fornecedores: [
    { id: 1, nome: 'Fornecedor Alpha', cnpj: '11.111.111/0001-11', ativo: 1 },
  ],
  caixa: null as any,
  vendas: [] as any[],
  auditLog: [] as any[]
}

function mockHandler(canal: string, dados?: any): unknown {
  switch (canal) {
    case 'auth:login':
      const user = mockDB.usuarios.find(u => u.login === dados?.login)
      if (user) {
        if (dados?.login === 'admin' && dados?.senha === 'admin123') {
          return { sucesso: true, usuario: user }
        } else if (dados?.login !== 'admin' && dados?.senha === '123') {
          return { sucesso: true, usuario: user }
        }
      }
      return { sucesso: false, mensagem: 'Usuário ou senha inválidos' }
    // Produtos
    case 'produtos:listar':
    case 'produtos:buscar':
      return [...mockDB.produtos]
    case 'produtos:buscar-barras':
      return mockDB.produtos[0]
    case 'produtos:criar':
      const np = { id: Date.now(), ...dados, ativo: 1 }
      mockDB.produtos.push(np)
      return { sucesso: true, id: np.id }
    case 'produtos:atualizar':
      const pIdx = mockDB.produtos.findIndex(p => p.id === dados.id)
      if (pIdx >= 0) mockDB.produtos[pIdx] = { ...mockDB.produtos[pIdx], ...dados.dados }
      return { sucesso: true }
    
    // Clientes
    case 'clientes:listar':
      return [...mockDB.clientes]
    case 'clientes:criar':
      const nc = { id: Date.now(), ...dados, saldo_vale_troca: 0 }
      mockDB.clientes.push(nc)
      return { sucesso: true, id: nc.id }
    case 'clientes:atualizar':
      const cIdx = mockDB.clientes.findIndex(c => c.id === dados.id)
      if (cIdx >= 0) mockDB.clientes[cIdx] = { ...mockDB.clientes[cIdx], ...dados.dados }
      return { sucesso: true }
    case 'clientes:historico-compras':
      return mockDB.vendas.filter((v: any) => v.cliente_id === dados).map((v: any) => ({ id: v.id, numero: v.numero, data_hora: v.data_hora, total: v.total, status: v.status }))

    // Fornecedores
    case 'fornecedores:listar':
      return [...mockDB.fornecedores]
    case 'fornecedores:criar':
      const nf = { id: Date.now(), ...dados, ativo: 1 }
      mockDB.fornecedores.push(nf)
      return { sucesso: true, id: nf.id }
    case 'fornecedores:atualizar':
      const fIdx = mockDB.fornecedores.findIndex(f => f.id === dados.id)
      if (fIdx >= 0) mockDB.fornecedores[fIdx] = { ...mockDB.fornecedores[fIdx], ...dados.dados }
      return { sucesso: true }

    // Caixa e Vendas
    case 'caixa:status':
      return mockDB.caixa
    case 'caixa:abrir':
      mockDB.caixa = { id: 1, data_abertura: new Date().toISOString(), fundo_troco: dados.fundoTroco, status: 'aberto' }
      return { sucesso: true, caixaId: 1 }
    case 'caixa:fechar':
      mockDB.caixa = null
      return { sucesso: true, diferenca: 0 }
    case 'caixa:sangria':
    case 'caixa:suprimento':
      return { sucesso: true }
    
    case 'vendas:criar':
      const nVenda = {
        id: Date.now(), numero: `VND-${Math.floor(Math.random() * 10000)}`, data_hora: new Date().toISOString(),
        ...dados, status: 'concluida'
      }
      mockDB.vendas.push(nVenda)
      return { sucesso: true, numero: nVenda.numero, vendaId: nVenda.id }
    case 'vendas:listar-hoje':
      return [...mockDB.vendas]
    case 'vendas:buscar':
      return mockDB.vendas.find((v: any) => v.id === dados.vendaId)
    case 'vendas:cancelar':
      const vIdx = mockDB.vendas.findIndex((v: any) => v.id === dados.vendaId)
      if (vIdx >= 0) mockDB.vendas[vIdx].status = 'cancelada'
      return { sucesso: true }
    case 'vendas:relatorio':
      return mockDB.vendas.map((v: any) => ({ ...v, operador_nome: 'Admin (Mock)' }))

    // Dashboard e Config
    case 'dashboard:kpis':
      return { vendas_dia: mockDB.vendas.length, valor_dia: mockDB.vendas.reduce((s: number, v: any) => s + v.total, 0), ticket_medio: 150, estoque_critico: 0, caixa_aberto: !!mockDB.caixa }
    case 'dashboard:vendas-30-dias':
      return Array.from({ length: 30 }, (_, i) => ({ data: `2026-04-${String(i + 1).padStart(2, '0')}`, total: Math.floor(Math.random() * 15) + 5, valor: Math.floor(Math.random() * 3000) + 500 }))
    case 'dashboard:top-produtos':
      return mockDB.produtos.map(p => ({ nome: p.nome, sku: p.sku, total_vendido: 10, total_valor: 500 }))
    case 'relatorios:estoque':
      return mockDB.produtos.map(p => ({ ...p, valor_custo: p.preco_custo * p.estoque_atual, valor_venda: p.preco_venda * p.estoque_atual }))
    case 'relatorios:fluxo-caixa':
      return []
    
    case 'config:todos':
      return mockDB.config
    case 'config:set':
      (mockDB.config as any)[dados.chave] = dados.valor
      return { sucesso: true }
      
    case 'usuarios:listar':
      return [...mockDB.usuarios]
    case 'usuarios:criar':
      const nu = { id: Date.now(), ...dados, ativo: 1 }
      mockDB.usuarios.push(nu)
      return { sucesso: true }
    case 'usuarios:alterar-status':
      const uIdx = mockDB.usuarios.findIndex(u => u.id === dados.id)
      if (uIdx >= 0) mockDB.usuarios[uIdx].ativo = dados.ativo ? 1 : 0
      return { sucesso: true }

    case 'audit:listar':
      return [...mockDB.auditLog]
    
    default:
      console.warn(`Nenhum mock definido para ${canal}`)
      return null
  }
}
