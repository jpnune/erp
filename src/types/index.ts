// Tipos TypeScript do ERP Lollipop

// ─── Perfis de Acesso ────────────────────────────────────────────────────────

export type Perfil = 'admin' | 'gerente' | 'vendedor'

// ─── Usuário ─────────────────────────────────────────────────────────────────

export interface Usuario {
  id: number
  nome: string
  login: string
  cpf?: string
  email?: string
  perfil: Perfil
  ativo: number
  tentativas_falhas?: number
  bloqueado_ate?: string | null
  ultimo_login_online?: string | null
  liberado_offline?: number // 0 ou 1
  senha_offline?: string // Apenas em trânsito/payload
  offline?: boolean // Indica se logou no modo offline
  criado_em: string
  atualizado_em: string
}

// ─── Produto ─────────────────────────────────────────────────────────────────

export interface Produto {
  id: number
  sku: string
  codigo_barras?: string
  nome: string
  categoria?: string
  cor?: string
  tamanho?: string
  marca?: string
  publico?: string
  fornecedor_id?: number | null
  fornecedor_nome?: string
  preco_custo: number
  preco_venda: number
  estoque_atual: number
  estoque_minimo: number
  estoque_alerta: number
  foto_path?: string
  ativo: number
  criado_em: string
  atualizado_em?: string
}

// ─── Venda ───────────────────────────────────────────────────────────────────

export interface Venda {
  id: number
  numero: string
  data_hora: string
  operador_id: number
  operador_nome?: string
  cliente_id?: number | null
  cliente_nome?: string
  cliente_cpf?: string
  subtotal: number
  desconto: number
  total: number
  status: 'concluida' | 'cancelada'
  motivo_cancelamento?: string
  caixa_id: number
  itens?: ItemVenda[]
  pagamentos?: Pagamento[]
}

export interface ItemVenda {
  id: number
  venda_id: number
  produto_id: number
  produto_nome?: string
  sku?: string
  quantidade: number
  preco_unitario: number
  desconto_item: number
  subtotal: number
}

export type FormaPagamento = 'dinheiro' | 'credito' | 'debito' | 'pix' | 'vale'

export interface Pagamento {
  id: number
  venda_id: number
  forma: FormaPagamento
  valor: number
  troco: number
}

// ─── Item do Carrinho (PDV) ──────────────────────────────────────────────────

export interface ItemCarrinho {
  produto_id: number
  produto_nome: string
  sku: string
  preco_unitario: number
  quantidade: number
  desconto_item: number
  subtotal: number
  estoque_disponivel?: number
}

// ─── Caixa ───────────────────────────────────────────────────────────────────

export interface Caixa {
  id: number
  data_abertura: string
  data_fechamento?: string
  operador_id: number
  fundo_troco: number
  total_dinheiro: number
  total_credito: number
  total_debito: number
  total_pix: number
  total_vale: number
  total_vendas: number
  total_sangrias: number
  total_suprimentos: number
  valor_contado?: number
  diferenca?: number
  status: 'aberto' | 'fechado'
}

// ─── Movimentação de Estoque ─────────────────────────────────────────────────

export type TipoMovEstoque = 'entrada' | 'saida' | 'ajuste' | 'inventario'

export interface MovEstoque {
  id: number
  produto_id: number
  produto_nome?: string
  tipo: TipoMovEstoque
  quantidade: number
  saldo_anterior: number
  saldo_posterior: number
  motivo?: string
  referencia_id?: number
  usuario_id: number
  usuario_nome?: string
  criado_em: string
}

// ─── Cliente ─────────────────────────────────────────────────────────────────

export interface Cliente {
  id: number
  nome: string
  cpf?: string
  telefone?: string
  email?: string
  data_nascimento?: string
  endereco?: string
  logradouro?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  estado?: string
  cep?: string
  saldo_vale_troca: number
  saldo_cashback: number
  criado_em: string
}

// ─── Fornecedor ──────────────────────────────────────────────────────────────

export interface Fornecedor {
  id: number
  nome: string
  cnpj?: string
  contato?: string
  telefone?: string
  email?: string
  endereco?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cidade?: string
  estado?: string
  cep?: string
  formas_pagamento?: string
  ativo: number
  criado_em: string
}

// ─── Audit Log ───────────────────────────────────────────────────────────────

export interface AuditLog {
  id: number
  usuario_id?: number
  usuario_nome?: string
  acao: string
  modulo?: string
  descricao?: string
  ip_local?: string
  data_hora: string
  hash_linha?: string
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export interface KPIsDashboard {
  vendas_dia: number
  valor_dia: number
  ticket_medio: number
  estoque_critico: number
  caixa_aberto: boolean
}

// ─── Electron API ────────────────────────────────────────────────────────────

export interface ElectronAPI {
  invoke: (canal: string, dados?: unknown) => Promise<unknown>
  on: (canal: string, callback: (...args: unknown[]) => void) => void
  off: (canal: string, callback: (...args: unknown[]) => void) => void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
