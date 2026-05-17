import { useState, useEffect, useRef } from 'react'
import { invoke } from '@/utils/api'
import { useAuthStore } from '@/store/authStore'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'
import type { ItemCarrinho, Caixa, Cliente, Venda } from '@/types'
import { ShoppingCart, Search, Plus, Minus, Trash2, CreditCard, DollarSign, QrCode, Wallet, X, Package, Users, User, RefreshCcw, Settings, ArrowUpCircle, ArrowDownCircle, Lock, Printer, ShieldCheck, Check, Shield } from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
import { Cupom } from '@/components/Cupom'

interface ProdutoBusca {
  id: number; nome: string; sku: string; preco_venda: number; estoque_atual: number; codigo_barras?: string
}

export default function PDV() {
  const { usuario } = useAuthStore()
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([])
  const [termoBusca, setTermoBusca] = useState('')
  const [resultados, setResultados] = useState<ProdutoBusca[]>([])
  const [buscou, setBuscou] = useState(false)
  const [showPagamento, setShowPagamento] = useState(false)
  const [fundoTroco, setFundoTroco] = useState('')
  const [descontoGlobal, setDescontoGlobal] = useState(0)

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null)
  const [isConsumidorFinal, setIsConsumidorFinal] = useState(false)
  const [termoBuscaCliente, setTermoBuscaCliente] = useState('')
  const [showBuscaCliente, setShowBuscaCliente] = useState(false)
  
  // Estados para pagamentos específicos
  const [formaSelecionada, setFormaSelecionada] = useState<string | null>(null)
  const [valorRecebidoDinheiro, setValorRecebidoDinheiro] = useState('')

  // Estados para o Menu do Caixa
  const [showMenuCaixa, setShowMenuCaixa] = useState(false)
  const [menuCaixaAcao, setMenuCaixaAcao] = useState<'sangria' | 'suprimento' | 'fechamento' | 'historico' | 'resumo' | 'conferencia' | null>(null)
  const [resumoCaixa, setResumoCaixa] = useState<any>(null)
  const [conferenciaFechamento, setConferenciaFechamento] = useState<any>(null)
  const [acaoValor, setAcaoValor] = useState('')
  const [acaoMotivo, setAcaoMotivo] = useState('')
  const [vendasHoje, setVendasHoje] = useState<Venda[]>([])
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authForm, setAuthForm] = useState({ login: '', senha: '' })
  const [authCallback, setAuthCallback] = useState<(() => void) | null>(null)

  // Impressão
  const cupomRef = useRef<HTMLDivElement>(null)
  const [vendaParaImprimir, setVendaParaImprimir] = useState<Venda | null>(null)
  const handlePrint = useReactToPrint({
    contentRef: cupomRef,
    documentTitle: 'Cupom',
    onAfterPrint: () => setVendaParaImprimir(null)
  })

  useEffect(() => { 
    if (vendaParaImprimir) {
      handlePrint()
    }
  }, [vendaParaImprimir])

  useEffect(() => { 
    checkCaixa()
    loadClientes()
  }, [])

  useEffect(() => {
    if (termoBusca === '') {
      setResultados([])
      setBuscou(false)
    } else {
      setBuscou(false)
    }
  }, [termoBusca])

  async function loadClientes() {
    const res = await invoke<Cliente[]>('clientes:listar', {})
    setClientes(res || [])
  }

  async function checkCaixa() {
    const cx = await invoke<Caixa | null>('caixa:status')
    setCaixa(cx)
  }

  async function abrirCaixa() {
    const valor = parseFloat(fundoTroco) || 0
    const res = await invoke<{ sucesso: boolean; caixaId?: number; erro?: string }>('caixa:abrir', { fundoTroco: valor, operadorId: usuario?.id })
    if (res.sucesso) {
      checkCaixa()
    } else {
      alert('Erro ao abrir caixa: ' + (res.erro || 'Erro desconhecido'))
    }
  }

  async function executarAcaoCaixa() {
    if (!caixa || !menuCaixaAcao) return
    const valor = parseFloat(acaoValor) || 0

    if (menuCaixaAcao === 'sangria' || menuCaixaAcao === 'suprimento') {
      if (valor <= 0 || !acaoMotivo.trim()) return alert('Informe valor e motivo')
      const endpoint = menuCaixaAcao === 'sangria' ? 'caixa:sangria' : 'caixa:suprimento'
      const res = await invoke<{ sucesso: boolean; erro?: string }>(endpoint, {
        caixa_id: caixa.id, valor, motivo: acaoMotivo, usuario_id: usuario?.id
      })
      if (res.sucesso) {
        alert(`${menuCaixaAcao === 'sangria' ? 'Sangria' : 'Suprimento'} realizada!`)
        checkCaixa()
        setShowMenuCaixa(false)
        setMenuCaixaAcao(null)
        setAcaoValor('')
        setAcaoMotivo('')
      } else {
        alert('Erro: ' + res.erro)
      }
    } else if (menuCaixaAcao === 'fechamento') {
      if (valor <= 0) return alert('Informe o valor contado em caixa')
      const resumo = await invoke<any>('caixa:resumo', { caixaId: caixa.id })
      setConferenciaFechamento({
        ...resumo,
        contado: valor,
        diferenca: valor - resumo.saldo_dinheiro
      })
      setMenuCaixaAcao('conferencia')
    }
  }

  async function finalizarFechamentoCaixa() {
    if (!caixa || !conferenciaFechamento) return
    const res = await invoke<{ sucesso: boolean; esperado?: number; diferenca?: number; erro?: string }>('caixa:fechar', {
      caixaId: caixa.id, valorContado: conferenciaFechamento.contado, operadorId: usuario?.id
    })
    if (res.sucesso) {
      alert(`Caixa Encerrado com Sucesso!`)
      setCaixa(null)
      setShowMenuCaixa(false)
      setMenuCaixaAcao(null)
      setConferenciaFechamento(null)
      setAcaoValor('')
      setAcaoMotivo('')
    } else {
      alert('Erro ao fechar caixa: ' + res.erro)
    }
  }
  
  async function abrirResumoGerencial() {
    if (!caixa) return
    const res = await invoke<any>('caixa:resumo', { caixaId: caixa.id })
    setResumoCaixa(res)
    setMenuCaixaAcao('resumo')
  }

  async function abrirSangriaComSenha() {
    setAuthForm({ login: '', senha: '' })
    setAuthCallback(() => () => setMenuCaixaAcao('sangria'))
    setShowAuthModal(true)
  }

  async function confirmarAutorizacao() {
    if (!authForm.login || !authForm.senha) return alert('Informe login e senha')
    const res = await invoke<{ sucesso: boolean; usuario?: any; erro?: string }>('auth:login', { login: authForm.login, senha: authForm.senha })
    console.log('Resultado Autorização:', res)
    
    if (res && res.sucesso) {
      if (res.usuario && (res.usuario.perfil === 'admin' || res.usuario.perfil === 'gerente')) {
        setShowAuthModal(false)
        if (authCallback) authCallback()
      } else {
        alert('Este usuário não tem permissão de Gerente ou Administrador.')
      }
    } else {
      const msgErro = res?.erro || 'Usuário não encontrado ou senha incorreta'
      alert('Falha na autorização: ' + msgErro)
    }
  }

  async function loadVendasHoje() {
    const res = await invoke<Venda[]>('vendas:listar-hoje')
    setVendasHoje(res || [])
    setMenuCaixaAcao('historico')
  }

  async function cancelarVendaHistorico(vendaId: number) {
    const motivo = prompt('Motivo do cancelamento:')
    if (!motivo) return
    const res = await invoke<{ sucesso: boolean; erro?: string }>('vendas:cancelar', { vendaId, motivo, usuarioId: usuario?.id })
    if (res.sucesso) {
      alert('Venda cancelada')
      loadVendasHoje()
    } else {
      alert('Erro: ' + res.erro)
    }
  }

  async function reimprimirVenda(vendaId: number) {
    const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId })
    if (vendaCompleta) setVendaParaImprimir(vendaCompleta)
  }

  async function buscarProduto() {
    if (!termoBusca.trim()) return
    const res = await invoke<ProdutoBusca[]>('produtos:buscar', { termo: termoBusca })
    setResultados(res || [])
    setBuscou(true)
  }

  function adicionarAoCarrinho(prod: ProdutoBusca) {
    setCarrinho(prev => {
      const existe = prev.find(i => i.produto_id === prod.id)
      if (existe) {
        return prev.map(i => i.produto_id === prod.id ? { ...i, quantidade: i.quantidade + 1, subtotal: i.preco_unitario * (i.quantidade + 1) } : i)
      }
      return [...prev, { produto_id: prod.id, produto_nome: prod.nome, sku: prod.sku, preco_unitario: prod.preco_venda, quantidade: 1, desconto_item: 0, subtotal: prod.preco_venda }]
    })
    setTermoBusca('')
    setResultados([])
  }

  function alterarQuantidade(prodId: number, delta: number) {
    setCarrinho(prev => prev.map(i => {
      if (i.produto_id !== prodId) return i
      const novaQtd = Math.max(1, i.quantidade + delta)
      return { ...i, quantidade: novaQtd, subtotal: i.preco_unitario * novaQtd - i.desconto_item }
    }))
  }

  function removerItem(prodId: number) {
    setCarrinho(prev => prev.filter(i => i.produto_id !== prodId))
  }

  const subtotal = carrinho.reduce((s, i) => s + i.subtotal, 0)
  const total = subtotal - descontoGlobal

  async function finalizarVenda(forma: string, troco: number = 0) {
    if (carrinho.length === 0 || !caixa) return
    const res = await invoke<{ sucesso: boolean; numero?: string; erro?: string; vendaId?: number }>('vendas:criar', {
      itens: carrinho, subtotal, total, pagamentos: [{ forma, valor: total, troco }],
      operador_id: usuario?.id, cliente_id: clienteSelecionado?.id || null, caixa_id: caixa.id, desconto: descontoGlobal,
    })
    if (res.sucesso) {
      setCarrinho([])
      setDescontoGlobal(0)
      setClienteSelecionado(null)
      setIsConsumidorFinal(false)
      setTermoBuscaCliente('')
      setShowBuscaCliente(false)
      setShowPagamento(false)
      setFormaSelecionada(null)
      setValorRecebidoDinheiro('')
      loadClientes() // Recarrega clientes caso tenha gasto vale
      
      // Busca a venda completa recém criada para imprimir
      if (res.vendaId) {
        const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId: res.vendaId })
        if (vendaCompleta) setVendaParaImprimir(vendaCompleta)
      } else {
        alert(`Venda ${res.numero} realizada com sucesso!`)
      }
    } else {
      alert(`Erro ao finalizar venda: ${res.erro}`)
    }
  }

  function handleFormaPagamento(forma: string) {
    if (forma === 'dinheiro') {
      setFormaSelecionada('dinheiro')
      setValorRecebidoDinheiro(total.toString())
    } else if (forma === 'vale') {
      if (!clienteSelecionado) {
        alert('Selecione um cliente para usar o Vale-Troca')
        return
      }
      if (clienteSelecionado.saldo_vale_troca < total) {
        alert(`Saldo insuficiente! O cliente tem ${formatarMoeda(clienteSelecionado.saldo_vale_troca)}`)
        return
      }
      finalizarVenda('vale')
    } else {
      finalizarVenda(forma)
    }
  }

  // Tela de abertura de caixa
  if (!caixa) {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div className="bg-bg-sidebar border border-accent/20 rounded-2xl p-10 max-w-md w-full text-center shadow-xl animate-in fade-in zoom-in-95 duration-300">
          <div className="relative w-16 h-16 mx-auto mb-6">
            <div className="w-full h-full rounded-2xl bg-accent/10 flex items-center justify-center">
              <Wallet size={28} className="text-accent-light" />
            </div>
          </div>
          
          <h2 className="text-2xl font-bold text-text-primary mb-2">Caixa Fechado</h2>
          <p className="text-sm font-medium text-text-secondary mb-8">Informe o Fundo de Troco inicial para iniciar suas vendas hoje.</p>
          
          <div className="relative mb-6">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-text-muted">R$</span>
            <input 
              type="number" 
              value={fundoTroco} 
              onChange={e => setFundoTroco(e.target.value)} 
              placeholder="0,00" 
              className="w-full h-14 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-text-primary text-center text-2xl font-bold focus:border-accent outline-none transition-colors" 
            />
          </div>
          
          <button 
            onClick={abrirCaixa} 
            className="w-full h-12 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-base rounded-xl transition-colors"
          >
            Abrir Caixa Agora
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-6 h-[calc(100vh-5rem)] relative">
      {/* Lado esquerdo — busca + carrinho */}
      <div className="flex-1 flex flex-col">
        <div className="flex items-center gap-3 mb-4">
          <div className="relative flex-1">
            <Search size={20} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${termoBusca ? 'text-accent' : 'text-text-muted'}`} />
            <input
              value={termoBusca} onChange={e => setTermoBusca(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && buscarProduto()}
              placeholder="Código de Barras, SKU ou Nome do Produto..."
              className={`w-full h-14 pl-12 pr-4 bg-bg-sidebar border rounded-xl text-text-primary text-base font-medium outline-none transition-colors placeholder:text-text-muted ${termoBusca ? 'border-accent/50 bg-accent/5' : 'border-border focus:border-accent/30'}`}
              autoFocus
            />
          </div>
          <button 
            onClick={buscarProduto} 
            className="h-14 px-8 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-sm font-bold transition-colors flex items-center gap-2"
          >
            <Search size={16} /> Buscar
          </button>
        </div>

        {/* Resultados da busca */}
        {resultados.length > 0 ? (
          <div className="bg-bg-sidebar border border-border rounded-xl mb-4 max-h-56 overflow-y-auto divide-y divide-border shadow-xl">
            {resultados.map(p => (
              <button 
                key={p.id} 
                onClick={() => adicionarAoCarrinho(p)} 
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/5 transition-all text-left group"
              >
                <div>
                  <p className="text-base font-bold text-white group-hover:text-accent-light transition-colors">{p.nome}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-mono text-white/40">{p.sku}</span>
                    <span className="w-1 h-1 rounded-full bg-white/20"></span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${p.estoque_atual > 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                      {p.estoque_atual} em Estoque
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-lg font-black text-accent-light">{formatarMoeda(p.preco_venda)}</span>
                  <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center text-success group-hover:scale-110 group-hover:bg-success group-hover:text-[#1B5E20] transition-all">
                    <Plus size={18} />
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : buscou && termoBusca.trim() !== '' && (
          <div className="bg-bg-sidebar border border-warning/20 rounded-xl mb-4 p-5 flex items-center gap-4 text-warning shadow-xl animate-in fade-in slide-in-from-top-1 duration-300">
            <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center shrink-0">
              <Package size={20} className="opacity-80" />
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-wide">Nenhum produto encontrado</p>
              <p className="text-xs opacity-60 font-medium">Não encontramos resultados para "{termoBusca}"</p>
            </div>
          </div>
        )}

        {/* Carrinho */}
        <div className="flex-1 bg-bg-sidebar border border-border rounded-xl overflow-hidden flex flex-col shadow-sm">
          <div className="px-6 py-4 bg-bg-input border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-accent/10 p-2 rounded-lg text-accent-light">
                <ShoppingCart size={18} />
              </div>
              <span className="text-base font-bold text-text-primary">Carrinho de Compras</span>
            </div>
            <div className="bg-bg-sidebar px-3 py-1 rounded-full border border-border">
              <span className="text-xs font-bold text-text-secondary">{carrinho.length} itens</span>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto divide-y divide-border p-2">
            {carrinho.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-text-muted">
                <Package size={48} className="mb-4 opacity-30" />
                <p className="text-base font-medium">Seu carrinho está vazio</p>
                <p className="text-xs mt-1">Busque um produto acima para iniciar a venda</p>
              </div>
            ) : carrinho.map((item, index) => (
              <div key={item.produto_id} className="flex items-center justify-between p-4 hover:bg-bg-hover rounded-xl transition-colors group">
                <div className="flex-1 min-w-0 flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-bg-input flex items-center justify-center text-xs font-bold text-text-muted">
                    {index + 1}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-text-primary truncate">{item.produto_nome}</p>
                    <p className="text-xs text-text-secondary font-mono mt-0.5">{formatarMoeda(item.preco_unitario)} un.</p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  {/* Controle de Quantidade */}
                  <div className="flex items-center gap-1 bg-bg-input rounded-xl p-1 border border-border">
                    <button 
                      onClick={() => alterarQuantidade(item.produto_id, -1)} 
                      className="w-8 h-8 rounded-lg hover:bg-bg-hover flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-10 text-center text-sm font-black text-text-primary">{item.quantidade}</span>
                    <button 
                      onClick={() => alterarQuantidade(item.produto_id, 1)} 
                      className="w-8 h-8 rounded-lg bg-bg-hover hover:bg-accent/10 hover:text-accent-light flex items-center justify-center text-text-primary transition-colors"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  
                  {/* Subtotal e Lixeira */}
                  <div className="flex items-center gap-4">
                    <span className="text-base font-black text-text-primary w-24 text-right">
                      {formatarMoeda(item.subtotal)}
                    </span>
                    <button 
                      onClick={() => removerItem(item.produto_id)} 
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                      title="Remover do carrinho"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lado direito — resumo + pagamento */}
      <div className="w-[340px] flex flex-col gap-4">
        {/* Opções de Gerenciamento */}
        <div className="bg-bg-sidebar border border-white/5 rounded-2xl p-2 shadow-lg flex gap-2">
          <button 
            onClick={() => setShowMenuCaixa(true)} 
            className="flex-1 h-12 bg-white/5 hover:bg-accent/20 text-white rounded-xl flex items-center justify-center gap-2 text-sm font-bold transition-all hover:text-accent-light border border-transparent hover:border-accent/30"
          >
            <Settings size={18} /> Menu do Caixa
          </button>
        </div>

        {/* Seleção de Cliente */}
        <div className="bg-bg-sidebar border border-white/5 rounded-2xl p-5 shadow-lg relative">
          <label className="text-xs font-bold text-white/50 uppercase tracking-wider flex items-center gap-2 mb-3">
            <Users size={14} /> Cliente da Venda
          </label>
          
          <div className="relative group">
            <div className="relative">
              <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" />
              <input 
                type="text"
                placeholder="PESQUISAR CLIENTE..."
                value={clienteSelecionado ? clienteSelecionado.nome : (isConsumidorFinal ? 'Consumidor Final' : termoBuscaCliente)}
                onChange={(e) => {
                  setTermoBuscaCliente(e.target.value)
                  if (clienteSelecionado) setClienteSelecionado(null)
                  if (isConsumidorFinal) setIsConsumidorFinal(false)
                  setShowBuscaCliente(true)
                }}
                onFocus={() => setShowBuscaCliente(true)}
                className={`w-full h-12 pl-10 pr-10 bg-black/40 border ${!clienteSelecionado && !isConsumidorFinal && carrinho.length > 0 ? 'border-warning/50 bg-warning/5' : 'border-white/10'} rounded-xl text-sm font-bold ${clienteSelecionado || isConsumidorFinal || carrinho.length === 0 ? 'text-white' : 'text-warning'} focus:outline-none transition-all placeholder:text-white/10`}
              />
              {!clienteSelecionado && !isConsumidorFinal && !showBuscaCliente && carrinho.length > 0 && (
                <div className="absolute -bottom-5 left-0 flex items-center gap-1 text-[9px] font-black text-warning uppercase tracking-tighter">
                  <Plus size={8} /> Seleção Obrigatória
                </div>
              )}
              {(clienteSelecionado || isConsumidorFinal || termoBuscaCliente) && (
                <button 
                  onClick={() => {
                    setClienteSelecionado(null)
                    setIsConsumidorFinal(false)
                    setTermoBuscaCliente('')
                    setShowBuscaCliente(false)
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/10 text-white/30 hover:text-white transition-all"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Dropdown de Busca de Clientes */}
            {showBuscaCliente && termoBuscaCliente && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowBuscaCliente(false)} />
                <div className="absolute left-0 right-0 top-full mt-2 bg-bg-sidebar border border-accent/30 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
                  <div className="max-h-60 overflow-y-auto divide-y divide-white/5">
                    <button 
                      onClick={() => {
                        setClienteSelecionado(null)
                        setIsConsumidorFinal(true)
                        setTermoBuscaCliente('')
                        setShowBuscaCliente(false)
                      }}
                      className="w-full px-4 py-3 text-left hover:bg-accent/10 transition-colors flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/40 group-hover:bg-accent/20 group-hover:text-accent-light transition-all">
                          <Users size={14} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white group-hover:text-accent-light">Consumidor Final</p>
                          <p className="text-[10px] text-white/30 uppercase font-black">Cliente sem cadastro</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-black text-white/20 uppercase tracking-tighter bg-white/5 px-2 py-1 rounded">Default</span>
                    </button>

                    {clientes
                      .filter(c => 
                        termoBuscaCliente && (
                          c.nome.toLowerCase().includes(termoBuscaCliente.toLowerCase()) || 
                          (c.cpf && c.cpf.includes(termoBuscaCliente))
                        )
                      )
                      .map(c => (
                        <button 
                          key={c.id}
                          onClick={() => {
                            setClienteSelecionado(c)
                            setIsConsumidorFinal(false)
                            setTermoBuscaCliente('')
                            setShowBuscaCliente(false)
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-white/5 transition-colors flex items-center justify-between group"
                        >
                          <div>
                            <p className="text-sm font-bold text-white group-hover:text-accent-light transition-colors">{c.nome}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {c.cpf && <p className="text-[10px] text-white/30 font-mono">{c.cpf}</p>}
                              {c.saldo_vale_troca > 0 && (
                                <span className="text-[9px] font-black bg-accent/20 text-accent-light px-1.5 py-0.5 rounded uppercase">
                                  Vale: {formatarMoeda(c.saldo_vale_troca)}
                                </span>
                              )}
                              {c.saldo_cashback > 0 && (
                                <span className="text-[9px] font-black bg-success/20 text-success px-1.5 py-0.5 rounded uppercase">
                                  Cashback: {formatarMoeda(c.saldo_cashback)}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    
                    {clientes.filter(c => 
                        !termoBuscaCliente || 
                        c.nome.toLowerCase().includes(termoBuscaCliente.toLowerCase()) || 
                        (c.cpf && c.cpf.includes(termoBuscaCliente))
                      ).length === 0 && termoBuscaCliente && (
                      <div className="px-4 py-8 text-center opacity-30">
                        <p className="text-xs font-bold uppercase tracking-widest">Nenhum cliente encontrado</p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Resumo Financeiro */}
        <div className="bg-bg-sidebar border border-border rounded-xl p-6 shadow-sm flex-1 flex flex-col relative overflow-hidden">
          <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-4">Resumo da Compra</h3>
          
          <div className="space-y-3 mb-auto">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-text-secondary">Subtotal</span>
              <span className="text-sm font-bold text-text-primary">{formatarMoeda(subtotal)}</span>
            </div>
            {descontoGlobal > 0 && (
              <div className="flex justify-between items-center text-danger bg-danger/5 p-2 rounded-lg border border-danger/10">
                <span className="text-sm font-bold">Desconto</span>
                <span className="text-sm font-black">-{formatarMoeda(descontoGlobal)}</span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-border">
            <p className="text-xs font-bold text-text-muted uppercase mb-1">Total a Pagar</p>
            <p className="text-2xl font-black text-success leading-none mb-6">
              {formatarMoeda(total)}
            </p>
            
            <button 
              disabled={carrinho.length === 0 || (!clienteSelecionado && !isConsumidorFinal)}
              onClick={() => setShowPagamento(true)}
              className="w-full py-4 bg-white/5 disabled:text-white/20 text-bg-sidebar rounded-xl font-black text-lg shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95 group enabled:bg-accent enabled:hover:bg-accent-light enabled:text-bg-sidebar enabled:shadow-accent/20"
            >
              <Check size={24} className="group-hover:scale-125 transition-transform" />
              {carrinho.length === 0 
                ? 'CARRINHO VAZIO' 
                : (!clienteSelecionado && !isConsumidorFinal 
                  ? 'SELECIONE O CLIENTE' 
                  : 'FINALIZAR VENDA (F8)')}
            </button>
          </div>
        </div>
      </div>

      {/* Modal de pagamento */}
      {showPagamento && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-sidebar border border-border rounded-2xl p-8 w-full max-w-md animate-in fade-in zoom-in-95 duration-200 shadow-2xl">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold text-text-primary flex items-center gap-2">
                <CreditCard size={20} className="text-accent-light" /> Forma de Pagamento
              </h3>
              <button onClick={() => {
                setShowPagamento(false)
                setFormaSelecionada(null)
              }} className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted hover:text-text-primary transition-colors"><X size={18} /></button>
            </div>
            
            <div className="bg-bg-input border border-border rounded-xl p-4 mb-8 text-center">
              <p className="text-xs font-bold text-text-muted uppercase mb-1">Total a Pagar</p>
              <p className="text-3xl font-black text-accent-light leading-none">{formatarMoeda(total)}</p>
            </div>
            
            {!formaSelecionada ? (
              <div className="grid grid-cols-2 gap-4">
                {[
                  { forma: 'dinheiro', label: 'Dinheiro', icon: <DollarSign size={24} />, color: 'text-success' },
                  { forma: 'credito', label: 'Crédito', icon: <CreditCard size={24} />, color: 'text-accent-light' },
                  { forma: 'debito', label: 'Débito', icon: <CreditCard size={24} />, color: 'text-info' },
                  { forma: 'pix', label: 'PIX', icon: <QrCode size={24} />, color: 'text-[#32BCAD]' }, // Cor padrão do PIX
                  { forma: 'vale', label: 'Vale-Troca', icon: <RefreshCcw size={24} />, color: 'text-warning' },
                ].map(p => (
                  <button 
                    key={p.forma} 
                    onClick={() => handleFormaPagamento(p.forma)} 
                    className="flex flex-col items-center justify-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/50 transition-colors group"
                  >
                    <span className={`${p.color} group-hover:scale-110 transition-transform`}>{p.icon}</span>
                    <span className="text-sm font-bold text-text-primary">{p.label}</span>
                  </button>
                ))}
              </div>
            ) : formaSelecionada === 'dinheiro' ? (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-text-secondary uppercase mb-2">Valor Recebido (R$)</label>
                  <input 
                    type="number" step="0.01" autoFocus
                    value={valorRecebidoDinheiro} 
                    onChange={e => setValorRecebidoDinheiro(e.target.value)} 
                    className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-2xl font-bold focus:border-accent outline-none transition-colors" 
                  />
                </div>
                {parseFloat(valorRecebidoDinheiro || '0') >= total && (
                  <div className="p-4 bg-success/10 border border-success/20 rounded-xl text-center">
                    <p className="text-xs font-bold text-success uppercase mb-1">Troco a devolver</p>
                    <p className="text-2xl font-black text-success leading-none">{formatarMoeda(parseFloat(valorRecebidoDinheiro || '0') - total)}</p>
                  </div>
                )}
                <div className="flex gap-3 pt-4 border-t border-border">
                  <button onClick={() => setFormaSelecionada(null)} className="flex-1 h-12 bg-bg-input hover:bg-bg-hover text-text-secondary hover:text-text-primary font-bold rounded-xl transition-colors">Voltar</button>
                  <button 
                    id="btn-confirmar-pagamento"
                    onClick={() => finalizarVenda('dinheiro', parseFloat(valorRecebidoDinheiro || '0') - total)}
                    disabled={parseFloat(valorRecebidoDinheiro || '0') < total}
                    className="flex-1 h-12 bg-success hover:bg-success/80 text-[#1B5E20] font-bold rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Confirmar Pagamento
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Modal Menu do Caixa */}
      {showMenuCaixa && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-sidebar border border-border rounded-2xl p-8 w-full max-w-lg animate-in fade-in zoom-in-95 duration-200 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold text-text-primary flex items-center gap-2">
                <Settings size={20} className="text-accent-light" /> Opções do Caixa
              </h3>
              <button onClick={() => {
                setShowMenuCaixa(false)
                setMenuCaixaAcao(null)
                setAcaoValor('')
                setAcaoMotivo('')
              }} className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted hover:text-text-primary transition-colors"><X size={18} /></button>
            </div>

            {!menuCaixaAcao ? (
              <div className="grid grid-cols-2 gap-4">
                <button onClick={abrirSangriaComSenha} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-warning/50 transition-colors group">
                  <ArrowUpCircle size={28} className="text-warning group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-text-primary">Sangria</span>
                </button>
                <button onClick={() => setMenuCaixaAcao('suprimento')} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-info/50 transition-colors group">
                  <ArrowDownCircle size={28} className="text-info group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-text-primary">Suprimento</span>
                </button>
                <button onClick={loadVendasHoje} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/50 transition-colors group">
                  <ShoppingCart size={28} className="text-accent-light group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-text-primary">Histórico do Dia</span>
                </button>
                <button onClick={() => setMenuCaixaAcao('fechamento')} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-danger/20 rounded-xl hover:bg-danger/10 hover:border-danger/50 transition-colors group">
                  <Lock size={28} className="text-danger group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-danger">Fechar Caixa</span>
                </button>
                <button onClick={abrirResumoGerencial} className="col-span-2 flex items-center justify-center gap-3 p-4 bg-accent/10 border border-accent/20 rounded-xl hover:bg-accent/20 transition-colors group">
                  <ShieldCheck size={20} className="text-accent-light" /> <span className="text-sm font-bold text-accent-light">Resumo Gerencial</span>
                </button>
              </div>
            ) : menuCaixaAcao === 'resumo' ? (
              <div className="space-y-6">
                <div className="flex justify-between items-center mb-2 pb-4 border-b border-border">
                  <h4 className="text-lg font-bold text-text-primary">Resumo do Dia</h4>
                  <button onClick={() => { setMenuCaixaAcao(null); setResumoCaixa(null); }} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Voltar</button>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-bg-input border border-border rounded-xl">
                    <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Fundo Inicial</p>
                    <p className="text-lg font-black text-text-primary">{formatarMoeda(resumoCaixa?.fundo_inicial || 0)}</p>
                  </div>
                  <div className="p-4 bg-bg-input border border-border rounded-xl">
                    <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Total Vendas (Geral)</p>
                    <p className="text-lg font-black text-accent-light">{formatarMoeda(resumoCaixa?.vendas_total || 0)}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center p-4 bg-bg-input border border-border rounded-xl">
                    <span className="text-sm font-medium text-text-secondary flex items-center gap-2"><DollarSign size={14} className="text-success" /> Vendas em Dinheiro</span>
                    <span className="text-base font-bold text-text-primary">{(resumoCaixa?.vendas_dinheiro || 0) >= 0 ? '+' : ''} {formatarMoeda(resumoCaixa?.vendas_dinheiro || 0)}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 bg-bg-input border border-border rounded-xl">
                    <span className="text-sm font-medium text-text-secondary flex items-center gap-2"><ArrowDownCircle size={14} className="text-info" /> Suprimentos</span>
                    <span className="text-base font-bold text-text-primary">{(resumoCaixa?.suprimentos || 0) >= 0 ? '+' : ''} {formatarMoeda(resumoCaixa?.suprimentos || 0)}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 bg-bg-input border border-border rounded-xl">
                    <span className="text-sm font-medium text-text-secondary flex items-center gap-2"><ArrowUpCircle size={14} className="text-warning" /> Sangrias</span>
                    <span className="text-base font-bold text-text-primary">{(resumoCaixa?.sangrias || 0) > 0 ? '-' : ''} {formatarMoeda(resumoCaixa?.sangrias || 0)}</span>
                  </div>
                </div>

                <div className="p-5 bg-accent/10 border border-accent/20 rounded-2xl text-center">
                  <p className="text-xs font-bold text-accent-light uppercase mb-1">Saldo em Gaveta (Dinheiro)</p>
                  <p className="text-3xl font-black text-white">{formatarMoeda(resumoCaixa?.saldo_dinheiro || 0)}</p>
                </div>
              </div>
            ) : menuCaixaAcao === 'historico' ? (
              <div className="flex-1 overflow-y-auto space-y-3 max-h-[60vh] pr-2">
                <div className="flex justify-between items-center mb-4 pb-4 border-b border-border">
                  <h4 className="text-lg font-bold text-text-primary">Vendas de Hoje</h4>
                  <button onClick={() => { setMenuCaixaAcao(null); setAcaoValor(''); setAcaoMotivo(''); }} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Voltar</button>
                </div>
                {vendasHoje.length === 0 ? <p className="text-sm text-text-muted text-center py-8">Nenhuma venda hoje.</p> : null}
                {vendasHoje.map(v => (
                  <div key={v.id} className={`p-4 rounded-xl border ${v.status === 'cancelada' ? 'bg-danger/5 border-danger/20' : 'bg-bg-input border-border'} flex justify-between items-center`}>
                    <div>
                      <p className="font-mono text-accent-light text-xs font-bold mb-1">{v.numero}</p>
                      <p className="text-xs font-medium text-text-muted mb-1">{formatarDataHora(v.data_hora)}</p>
                      <p className="text-base font-black text-text-primary">{formatarMoeda(v.total)}</p>
                    </div>
                    {v.status === 'concluida' ? (
                      <div className="flex flex-col gap-2">
                        <button onClick={() => reimprimirVenda(v.id)} title="Reimprimir Cupom" className="flex items-center justify-center gap-2 h-9 px-3 bg-bg-hover text-text-primary hover:bg-accent/10 hover:text-accent-light font-bold rounded-lg transition-colors"><Printer size={14} /> Reimprimir</button>
                        <button onClick={() => cancelarVendaHistorico(v.id)} className="flex items-center justify-center gap-2 h-9 px-3 bg-danger/10 text-danger hover:bg-danger hover:text-white font-bold rounded-lg transition-colors text-sm">Cancelar</button>
                      </div>
                    ) : (
                      <span className="text-xs font-black text-danger uppercase px-3 py-1.5 bg-danger/10 rounded-lg">Cancelada</span>
                    )}
                  </div>
                ))}
              </div>
            ) : menuCaixaAcao === 'conferencia' ? (
              <div className="space-y-6">
                <div className="flex justify-between items-center mb-2 pb-4 border-b border-border">
                  <h4 className="text-lg font-bold text-text-primary">Conferência Final</h4>
                  <button onClick={() => setMenuCaixaAcao('fechamento')} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Corrigir Valor</button>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-bg-input border border-border rounded-xl">
                      <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Esperado em Gaveta</p>
                      <p className="text-xl font-black text-text-primary">{formatarMoeda(conferenciaFechamento?.saldo_dinheiro || 0)}</p>
                    </div>
                    <div className="p-4 bg-bg-input border border-border rounded-xl">
                      <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Valor Contado</p>
                      <p className="text-xl font-black text-accent-light">{formatarMoeda(conferenciaFechamento?.contado || 0)}</p>
                    </div>
                  </div>

                  <div className={`p-5 rounded-2xl text-center border-2 ${
                    Math.abs(conferenciaFechamento?.diferenca || 0) < 0.01 
                    ? 'bg-success/10 border-success/30' 
                    : 'bg-danger/10 border-danger/30'
                  }`}>
                    <p className="text-xs font-bold uppercase mb-1">
                      {conferenciaFechamento?.diferenca > 0 ? 'Sobra de Caixa' : conferenciaFechamento?.diferenca < 0 ? 'Falta de Caixa' : 'Caixa Batido'}
                    </p>
                    <p className={`text-3xl font-black ${
                      Math.abs(conferenciaFechamento?.diferenca || 0) < 0.01 
                      ? 'text-success' 
                      : 'text-danger'
                    }`}>
                      {formatarMoeda(conferenciaFechamento?.diferenca || 0)}
                    </p>
                  </div>

                  <div className="p-4 bg-bg-input/50 border border-white/5 rounded-xl space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-text-muted">Fundo Inicial:</span>
                      <span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.fundo_inicial || 0)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-text-muted">Vendas (Dinheiro):</span>
                      <span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_dinheiro || 0)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-text-muted">Vendas (Crédito):</span>
                      <span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_credito || 0)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-text-muted">Vendas (Débito):</span>
                      <span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_debito || 0)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-text-muted">Vendas (PIX):</span>
                      <span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_pix || 0)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-text-muted">Suprimentos/Sangrias:</span>
                      <span className="text-text-primary font-bold">{formatarMoeda((conferenciaFechamento?.suprimentos || 0) - (conferenciaFechamento?.sangrias || 0))}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => { setShowMenuCaixa(false); setMenuCaixaAcao(null); }} 
                    className="flex-1 h-14 bg-bg-hover text-text-primary font-bold rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    id="btn-finalizar-encerramento"
                    onClick={finalizarFechamentoCaixa} 
                    className="flex-[2] h-14 bg-success hover:bg-success/80 text-[#1B5E20] font-black text-lg rounded-xl transition-colors shadow-lg shadow-success/20"
                  >
                    Encerrar e Fechar Caixa
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex justify-between items-center mb-2 pb-4 border-b border-border">
                  <h4 className="text-lg font-bold text-text-primary capitalize">{menuCaixaAcao}</h4>
                  <button onClick={() => { setMenuCaixaAcao(null); setAcaoValor(''); setAcaoMotivo(''); }} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Voltar</button>
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-secondary uppercase mb-2">{menuCaixaAcao === 'fechamento' ? 'Valor Físico em Caixa (R$)' : 'Valor (R$)'}</label>
                  <input 
                    id="input-valor-contado"
                    type="number" 
                    step="0.01" 
                    value={acaoValor} 
                    onChange={e => setAcaoValor(e.target.value)} 
                    className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-xl font-bold focus:border-accent outline-none transition-colors" 
                  />
                </div>
                {menuCaixaAcao !== 'fechamento' && (
                  <div>
                    <label className="block text-xs font-bold text-text-secondary uppercase mb-2">Motivo / Justificativa</label>
                    <input type="text" value={acaoMotivo} onChange={e => setAcaoMotivo(e.target.value)} className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none transition-colors" />
                  </div>
                )}
                <button 
                  id="btn-verificar-conferencia"
                  onClick={executarAcaoCaixa} 
                  disabled={!acaoValor} 
                  className="w-full h-14 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-lg rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors mt-4"
                >
                  {menuCaixaAcao === 'fechamento' ? 'Analisar Fechamento' : `Confirmar ${menuCaixaAcao}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Componente Oculto para Impressão */}
      <div className="hidden">
        <Cupom ref={cupomRef} venda={vendaParaImprimir} />
      </div>
      {/* Modal de Autenticação de Gerente */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100]">
          <div className="bg-bg-card border border-border rounded-3xl p-8 w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center mb-8">
              <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mb-4">
                <Shield size={32} className="text-accent-light" />
              </div>
              <h3 className="text-xl font-bold text-text-primary">Autorização Necessária</h3>
              <p className="text-sm text-text-muted mt-1">Um Gerente ou Administrador deve autorizar esta operação.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-text-secondary uppercase mb-2 ml-1">Login do Gerente</label>
                <div className="relative">
                  <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
                  <input 
                    type="text"
                    autoFocus
                    value={authForm.login}
                    onChange={e => setAuthForm(p => ({ ...p, login: e.target.value }))}
                    className="w-full h-12 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none transition-colors"
                    placeholder="Digite o login..."
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-text-secondary uppercase mb-2 ml-1">Senha</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
                  <input 
                    type="password"
                    value={authForm.senha}
                    onChange={e => setAuthForm(p => ({ ...p, senha: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && confirmarAutorizacao()}
                    className="w-full h-12 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none transition-colors"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 mt-8">
              <button 
                onClick={confirmarAutorizacao}
                className="h-12 bg-accent hover:bg-accent-hover text-bg-sidebar font-bold rounded-xl transition-all shadow-lg shadow-accent/20"
              >
                Confirmar Autorização
              </button>
              <button 
                onClick={() => setShowAuthModal(false)}
                className="h-12 text-text-muted hover:text-text-primary font-bold transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
