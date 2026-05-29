import { useState, useEffect, useRef } from 'react'
import { invoke } from '@/utils/api'
import { useAuthStore } from '@/store/authStore'
import { usePDVStore } from '@/store/pdvStore'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'
import type { Caixa, Cliente, Venda } from '@/types'
import { ShoppingCart, Search, Plus, Minus, Trash2, CreditCard, DollarSign, QrCode, Wallet, X, Package, Users, User, RefreshCcw, Settings, ArrowUpCircle, ArrowDownCircle, Lock, Printer, ShieldCheck, Check, Shield } from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
import { Cupom } from '@/components/Cupom'
import { toast } from 'react-hot-toast'

interface ProdutoBusca {
  id: number; nome: string; sku: string; preco_venda: number; estoque_atual: number; codigo_barras?: string
}

export default function PDV() {
  const { usuario } = useAuthStore()
  const {
    carrinho,
    setCarrinho,
    clienteSelecionado,
    setClienteSelecionado,
    isConsumidorFinal,
    setIsConsumidorFinal,
    descontoGlobal,
    setDescontoGlobal,
    limparPDV
  } = usePDVStore()

  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [termoBusca, setTermoBusca] = useState('')
  const [resultados, setResultados] = useState<ProdutoBusca[]>([])
  const [buscou, setBuscou] = useState(false)
  const [showPagamento, setShowPagamento] = useState(false)
  const [fundoTroco, setFundoTroco] = useState('')

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [termoBuscaCliente, setTermoBuscaCliente] = useState('')
  const [showBuscaCliente, setShowBuscaCliente] = useState(false)
  const buscaClienteRef = useRef<HTMLDivElement>(null)
  
  // Estados para pagamentos específicos
  const [formaSelecionada, setFormaSelecionada] = useState<string | null>(null)
  const [valorRecebidoDinheiro, setValorRecebidoDinheiro] = useState('')

  // Estados para pagamentos múltiplos
  const [isMultiplosPagamentos, setIsMultiplosPagamentos] = useState(false)
  const [pagamentosLancados, setPagamentosLancados] = useState<{ forma: string; valor: number; troco: number }[]>([])
  const [valorPagamentoParcial, setValorPagamentoParcial] = useState('')
  const [valorDinheiroRecebido, setValorDinheiroRecebido] = useState('')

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
  const [vendaVisualizar, setVendaVisualizar] = useState<Venda | null>(null)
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
    function handleClickOutside(event: MouseEvent) {
      if (buscaClienteRef.current && !buscaClienteRef.current.contains(event.target as Node)) {
        setShowBuscaCliente(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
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
    const valor = parseFloat(fundoTroco.replace(',', '.')) || 0
    const res = await invoke<{ sucesso: boolean; caixaId?: number; erro?: string }>('caixa:abrir', { fundoTroco: valor, operadorId: usuario?.id })
    if (res.sucesso) {
      setFundoTroco('')
      checkCaixa()
    } else {
      toast.error('Erro ao abrir caixa: ' + (res.erro || 'Erro desconhecido'))
    }
  }

  async function executarAcaoCaixa() {
    if (!caixa || !menuCaixaAcao) return
    const valor = parseFloat(acaoValor.replace(',', '.')) || 0

    if (menuCaixaAcao === 'sangria' || menuCaixaAcao === 'suprimento') {
      if (valor <= 0 || !acaoMotivo.trim()) return toast.error('Informe valor e motivo')
      const endpoint = menuCaixaAcao === 'sangria' ? 'caixa:sangria' : 'caixa:suprimento'
      const res = await invoke<{ sucesso: boolean; erro?: string }>(endpoint, {
        caixa_id: caixa.id, valor, motivo: acaoMotivo, usuario_id: usuario?.id
      })
      if (res.sucesso) {
        toast.success(`${menuCaixaAcao === 'sangria' ? 'Sangria' : 'Suprimento'} realizada!`)
        checkCaixa()
        setShowMenuCaixa(false)
        setMenuCaixaAcao(null)
        setAcaoValor('')
        setAcaoMotivo('')
      } else {
        toast.error('Erro: ' + res.erro)
      }
    } else if (menuCaixaAcao === 'fechamento') {
      if (valor <= 0) return toast.error('Informe o valor contado em caixa')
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
      toast.success('Caixa Encerrado com Sucesso!')
      setCaixa(null)
      setFundoTroco('')
      setShowMenuCaixa(false)
      setMenuCaixaAcao(null)
      setConferenciaFechamento(null)
      setAcaoValor('')
      setAcaoMotivo('')
    } else {
      toast.error('Erro ao fechar caixa: ' + res.erro)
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
    if (!authForm.login || !authForm.senha) return toast.error('Informe login e senha')
    const res = await invoke<{ sucesso: boolean; usuario?: any; erro?: string }>('auth:login', { login: authForm.login, senha: authForm.senha })
    console.log('Resultado Autorização:', res)
    
    if (res && res.sucesso) {
      if (res.usuario && (res.usuario.perfil === 'admin' || res.usuario.perfil === 'gerente')) {
        setShowAuthModal(false)
        if (authCallback) authCallback()
      } else {
        toast.error('Este usuário não tem permissão de Gerente ou Administrador.')
      }
    } else {
      const msgErro = res?.erro || 'Usuário não encontrado ou senha incorreta'
      toast.error('Falha na autorização: ' + msgErro)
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
      toast.success('Venda cancelada')
      loadVendasHoje()
    } else {
      toast.error('Erro: ' + res.erro)
    }
  }

  async function reimprimirVenda(vendaId: number) {
    const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId })
    if (vendaCompleta) setVendaVisualizar(vendaCompleta)
  }

  async function buscarProduto() {
    if (!termoBusca.trim()) return
    const res = await invoke<ProdutoBusca[]>('produtos:buscar', { termo: termoBusca })
    setResultados(res || [])
    setBuscou(true)
  }

  function adicionarAoCarrinho(prod: ProdutoBusca) {
    if (prod.estoque_atual <= 0) {
      toast.error(`Produto "${prod.nome}" está esgotado no estoque!`)
      return
    }
    
    let estoqueExcedido = false;
    
    setCarrinho(prev => {
      const existe = prev.find(i => i.produto_id === prod.id)
      if (existe) {
        if (existe.quantidade >= prod.estoque_atual) {
          estoqueExcedido = true;
          return prev;
        }
        return prev.map(i => i.produto_id === prod.id ? { ...i, quantidade: i.quantidade + 1, subtotal: i.preco_unitario * (i.quantidade + 1) } : i)
      }
      return [...prev, { 
        produto_id: prod.id, 
        produto_nome: prod.nome, 
        sku: prod.sku, 
        preco_unitario: prod.preco_venda, 
        quantidade: 1, 
        desconto_item: 0, 
        subtotal: prod.preco_venda,
        estoque_disponivel: prod.estoque_atual
      }]
    })
    
    if (estoqueExcedido) {
      toast.error(`Quantidade excede o estoque disponível de ${prod.estoque_atual} unidades!`)
      return
    }
    
    setTermoBusca('')
    setResultados([])
  }

  function alterarQuantidade(prodId: number, delta: number) {
    let estoqueExcedido = false;
    let estoqueMax = 0;
    
    setCarrinho(prev => prev.map(i => {
      if (i.produto_id !== prodId) return i
      const novaQtd = Math.max(1, i.quantidade + delta)
      const maxDisponivel = i.estoque_disponivel ?? 99999
      if (delta > 0 && novaQtd > maxDisponivel) {
        estoqueExcedido = true;
        estoqueMax = maxDisponivel;
        return i
      }
      return { ...i, quantidade: novaQtd, subtotal: i.preco_unitario * novaQtd - i.desconto_item }
    }))
    
    if (estoqueExcedido) {
      toast.error(`Limite de estoque atingido! Estoque máximo disponível: ${estoqueMax} unidades.`)
    }
  }

  function removerItem(prodId: number) {
    setCarrinho(prev => prev.filter(i => i.produto_id !== prodId))
  }

  const subtotal = carrinho.reduce((sum, item) => sum + item.subtotal, 0)
  const total = Math.max(0, subtotal - descontoGlobal)

  const totalAbatido = pagamentosLancados.reduce((s, p) => s + (p.valor - p.troco), 0)
  const saldoRestante = Math.max(0, total - totalAbatido)

  async function finalizarVenda(forma: string, troco: number = 0) {
    if (carrinho.length === 0 || !caixa) return
    const valorPago = forma === 'dinheiro' ? (total + troco) : total
    const res = await invoke<{ sucesso: boolean; numero?: string; erro?: string; vendaId?: number }>('vendas:criar', {
      itens: carrinho, subtotal, total, pagamentos: [{ forma, valor: valorPago, troco }],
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
      setIsMultiplosPagamentos(false)
      setPagamentosLancados([])
      setValorPagamentoParcial('')
      setValorDinheiroRecebido('')
      loadClientes() // Recarrega clientes caso tenha gasto vale
      
      // Busca a venda completa recém criada para visualizar na tela
      if (res.vendaId) {
        const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId: res.vendaId })
        if (vendaCompleta) setVendaVisualizar(vendaCompleta)
      } else {
        toast.success(`Venda ${res.numero} realizada com sucesso!`)
      }
    } else {
      toast.error(`Erro ao finalizar venda: ${res.erro}`)
    }
  }

  async function finalizarVendaMultipla(pagamentos: { forma: string; valor: number; troco: number }[]) {
    if (carrinho.length === 0 || !caixa) return
    const res = await invoke<{ sucesso: boolean; numero?: string; erro?: string; vendaId?: number }>('vendas:criar', {
      itens: carrinho, subtotal, total, pagamentos,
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
      setIsMultiplosPagamentos(false)
      setPagamentosLancados([])
      setValorPagamentoParcial('')
      setValorDinheiroRecebido('')
      loadClientes() // Recarrega clientes caso tenha gasto vale
      
      // Busca a venda completa recém criada para visualizar na tela
      if (res.vendaId) {
        const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId: res.vendaId })
        if (vendaCompleta) setVendaVisualizar(vendaCompleta)
      } else {
        toast.success(`Venda ${res.numero} realizada com sucesso!`)
      }
    } else {
      toast.error(`Erro ao finalizar venda: ${res.erro}`)
    }
  }

  function handleFormaPagamento(forma: string) {
    if (forma === 'dinheiro') {
      setFormaSelecionada('dinheiro')
      setValorRecebidoDinheiro(total.toString())
    } else if (forma === 'vale') {
      if (!clienteSelecionado) {
        toast.error('Selecione um cliente para usar o Vale-Troca')
        return
      }
      if (clienteSelecionado.saldo_vale_troca < total) {
        toast.error(`Saldo insuficiente! O cliente tem ${formatarMoeda(clienteSelecionado.saldo_vale_troca)}`)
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
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-text-muted select-none pointer-events-none">R$</span>
            <input 
              type="text" 
              value={fundoTroco} 
              onChange={e => {
                const val = e.target.value.replace(/[^0-9.,]/g, '')
                setFundoTroco(val)
              }} 
              onFocus={e => e.target.select()}
              autoFocus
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
                className={`w-full flex items-center justify-between px-5 py-4 transition-all text-left group ${p.estoque_atual > 0 ? 'hover:bg-white/5' : 'opacity-50 cursor-not-allowed bg-danger/5'}`}
              >
                <div className="min-w-0 pr-4 flex-1">
                  <p className={`text-base font-bold transition-colors truncate ${p.estoque_atual > 0 ? 'text-white group-hover:text-accent-light' : 'text-text-muted line-through'}`} title={p.nome}>{p.nome}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-mono text-white/40">{p.sku}</span>
                    <span className="w-1 h-1 rounded-full bg-white/20"></span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${p.estoque_atual > 0 ? 'bg-success/10 text-success' : 'bg-danger/25 text-danger font-black'}`}>
                      {p.estoque_atual <= 0 ? 'ESGOTADO' : `${p.estoque_atual} em Estoque`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-lg font-black text-accent-light">{formatarMoeda(p.preco_venda)}</span>
                  {p.estoque_atual > 0 ? (
                    <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center text-success group-hover:scale-110 group-hover:bg-success group-hover:text-[#1B5E20] transition-all">
                      <Plus size={18} />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-danger/20 flex items-center justify-center text-danger">
                      <X size={18} />
                    </div>
                  )}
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
            <div className="flex items-center gap-3">
              {carrinho.length > 0 && (
                <button
                  id="btn-limpar-caixa"
                  onClick={() => {
                    if (confirm('Deseja realmente limpar todo o carrinho e a frente de caixa?')) {
                      limparPDV()
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-danger/10 hover:bg-danger/20 text-danger transition-colors text-xs font-bold active:scale-95 border border-danger/20"
                >
                  <Trash2 size={12} />
                  Limpar Caixa
                </button>
              )}
              <div className="bg-bg-sidebar px-3 py-1 rounded-full border border-border">
                <span className="text-xs font-bold text-text-secondary">{carrinho.length} itens</span>
              </div>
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
        <div className="bg-bg-sidebar border border-border rounded-2xl p-5 shadow-lg relative">
          <label className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-2 mb-3">
            <Users size={14} /> Cliente da Venda
          </label>
          
          <div className="relative group" ref={buscaClienteRef}>
            <div className="relative">
              {/* Ícone muda conforme estado */}
              {clienteSelecionado ? (
                <Check size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-success" />
              ) : isConsumidorFinal ? (
                <Users size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary" />
              ) : (
                <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted animate-pulse" />
              )}
              <input 
                type="text"
                placeholder="PESQUISAR CLIENTE..."
                value={clienteSelecionado ? clienteSelecionado.nome : (isConsumidorFinal ? 'Consumidor Final' : termoBuscaCliente)}
                readOnly={!!clienteSelecionado || isConsumidorFinal}
                onChange={(e) => {
                  if (clienteSelecionado || isConsumidorFinal) return
                  setTermoBuscaCliente(e.target.value)
                  setShowBuscaCliente(true)
                }}
                onFocus={() => {
                  if (!clienteSelecionado && !isConsumidorFinal) {
                    setShowBuscaCliente(true)
                  }
                }}
                className={`w-full h-12 pl-10 pr-10 bg-bg-input border ${
                  clienteSelecionado
                    ? 'border-success/60 bg-success/8 text-success cursor-default'
                    : isConsumidorFinal
                    ? 'border-border text-text-primary cursor-default'
                    : !clienteSelecionado && !isConsumidorFinal && carrinho.length > 0 
                      ? 'border-warning/50 bg-warning/5 focus:border-warning cursor-text' 
                      : 'border-border hover:border-accent/40 focus:border-accent cursor-text'
                } rounded-xl text-sm font-bold focus:outline-none transition-all placeholder:text-text-muted`}
              />
              {!clienteSelecionado && !isConsumidorFinal && !showBuscaCliente && carrinho.length > 0 && (
                <div className="absolute -bottom-5 left-0 flex items-center gap-1 text-[9px] font-black text-warning uppercase tracking-tighter">
                  <Plus size={8} /> Seleção Obrigatória
                </div>
              )}
              {(clienteSelecionado || isConsumidorFinal || termoBuscaCliente) && (
                <button 
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setClienteSelecionado(null)
                    setIsConsumidorFinal(false)
                    setTermoBuscaCliente('')
                    setShowBuscaCliente(false)
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full hover:bg-danger/10 text-text-muted hover:text-danger transition-all"
                  title="Remover cliente"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Card do cliente selecionado - aparece abaixo do input */}
            {clienteSelecionado && (
              <div className="mt-3 p-3 bg-success/5 border border-success/25 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="w-9 h-9 rounded-full bg-success/15 flex items-center justify-center shrink-0">
                  <User size={16} className="text-success" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-success truncate leading-tight" title={clienteSelecionado.nome}>
                    {clienteSelecionado.nome}
                  </p>
                  {clienteSelecionado.cpf && (
                    <p className="text-[10px] text-text-muted font-mono mt-0.5">{clienteSelecionado.cpf}</p>
                  )}
                  {(clienteSelecionado.saldo_vale_troca > 0 || clienteSelecionado.saldo_cashback > 0) && (
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {clienteSelecionado.saldo_vale_troca > 0 && (
                        <span className="text-[9px] font-black bg-accent/20 text-accent-light px-1.5 py-0.5 rounded uppercase">
                          Vale: {formatarMoeda(clienteSelecionado.saldo_vale_troca)}
                        </span>
                      )}
                      {clienteSelecionado.saldo_cashback > 0 && (
                        <span className="text-[9px] font-black bg-success/20 text-success px-1.5 py-0.5 rounded uppercase">
                          Cashback: {formatarMoeda(clienteSelecionado.saldo_cashback)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="w-7 h-7 rounded-full bg-success/20 flex items-center justify-center shrink-0">
                  <Check size={13} className="text-success" />
                </div>
              </div>
            )}

            {/* Card do consumidor final selecionado */}
            {isConsumidorFinal && (
              <div className="mt-3 p-3 bg-bg-input border border-border rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="w-9 h-9 rounded-full bg-bg-hover flex items-center justify-center shrink-0">
                  <Users size={16} className="text-text-secondary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-text-primary leading-tight">Consumidor Final</p>
                  <p className="text-[10px] text-text-muted font-medium mt-0.5">Venda sem cadastro de cliente</p>
                </div>
                <div className="w-7 h-7 rounded-full bg-bg-hover flex items-center justify-center shrink-0">
                  <Check size={13} className="text-text-secondary" />
                </div>
              </div>
            )}

            {/* Dropdown de Busca de Clientes */}
            {showBuscaCliente && !clienteSelecionado && !isConsumidorFinal && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-bg-sidebar border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="max-h-60 overflow-y-auto divide-y divide-border/40">
                  <button 
                    onMouseDown={(e) => {
                      e.preventDefault()
                      setClienteSelecionado(null)
                      setIsConsumidorFinal(true)
                      setTermoBuscaCliente('')
                      setShowBuscaCliente(false)
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-bg-hover transition-colors flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted group-hover:bg-accent/10 group-hover:text-accent transition-all">
                        <Users size={14} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors">Consumidor Final</p>
                        <p className="text-[10px] text-text-muted uppercase font-black">Cliente sem cadastro</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-tighter bg-bg-hover px-2 py-1 rounded">Default</span>
                  </button>

                  {clientes
                    .filter(c => 
                      !termoBuscaCliente || (
                        c.nome.toLowerCase().includes(termoBuscaCliente.toLowerCase()) || 
                        (c.cpf && c.cpf.includes(termoBuscaCliente))
                      )
                    )
                    .slice(0, 30)
                    .map(c => (
                      <button 
                        key={c.id}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          setClienteSelecionado(c)
                          setIsConsumidorFinal(false)
                          setTermoBuscaCliente('')
                          setShowBuscaCliente(false)
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-bg-hover transition-colors flex items-center justify-between group"
                      >
                        <div className="min-w-0 pr-4 flex-1">
                          <p className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors truncate" title={c.nome}>{c.nome}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {c.cpf && <p className="text-[10px] text-text-muted font-mono">{c.cpf}</p>}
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
                    <div className="px-4 py-8 text-center text-text-muted opacity-60">
                      <p className="text-xs font-bold uppercase tracking-widest">Nenhum cliente encontrado</p>
                    </div>
                  )}
                </div>
              </div>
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
              className="w-full py-4 disabled:bg-bg-hover disabled:text-text-muted rounded-xl font-black text-lg shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95 group enabled:bg-accent enabled:hover:bg-accent-light enabled:text-white enabled:shadow-accent/20"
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
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-text-primary flex items-center gap-2">
                <CreditCard size={20} className="text-accent-light" /> 
                {isMultiplosPagamentos ? 'Dividir Pagamento' : 'Forma de Pagamento'}
              </h3>
              <button onClick={() => {
                setShowPagamento(false)
                setFormaSelecionada(null)
                setIsMultiplosPagamentos(false)
                setPagamentosLancados([])
                setValorPagamentoParcial('')
                setValorDinheiroRecebido('')
              }} className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted hover:text-text-primary transition-colors"><X size={18} /></button>
            </div>
            
            {/* Resumo de Valores */}
            {isMultiplosPagamentos ? (
              <div className="grid grid-cols-3 gap-2 mb-6 text-center">
                <div className="bg-bg-input border border-border rounded-xl p-2">
                  <p className="text-[10px] font-bold text-text-muted uppercase">Total</p>
                  <p className="text-sm font-black text-text-primary">{formatarMoeda(total)}</p>
                </div>
                <div className="bg-bg-input border border-border rounded-xl p-2">
                  <p className="text-[10px] font-bold text-text-muted uppercase">Lançado</p>
                  <p className="text-sm font-black text-info">{formatarMoeda(totalAbatido)}</p>
                </div>
                <div className={`border rounded-xl p-2 ${saldoRestante === 0 ? 'bg-success/10 border-success/30' : 'bg-bg-input border-border'}`}>
                  <p className="text-[10px] font-bold text-text-muted uppercase">Restante</p>
                  <p className={`text-sm font-black ${saldoRestante === 0 ? 'text-success' : 'text-accent-light'}`}>{formatarMoeda(saldoRestante)}</p>
                </div>
              </div>
            ) : (
              <div className="bg-bg-input border border-border rounded-xl p-4 mb-6 text-center">
                <p className="text-xs font-bold text-text-muted uppercase mb-1">Total a Pagar</p>
                <p className="text-3xl font-black text-accent-light leading-none">{formatarMoeda(total)}</p>
              </div>
            )}

            {/* Lista de Pagamentos Lançados (apenas no modo múltiplo) */}
            {isMultiplosPagamentos && pagamentosLancados.length > 0 && (
              <div className="mb-6 space-y-2 max-h-40 overflow-y-auto border border-border rounded-xl p-3 bg-black/20">
                {pagamentosLancados.map((p, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs font-bold text-text-primary bg-bg-input p-2 rounded-lg border border-border">
                    <div className="flex flex-col">
                      <span className="uppercase text-accent-light text-[10px]">
                        {p.forma === 'pix' ? 'PIX' : p.forma === 'credito' ? 'CARTÃO CRÉDITO' : p.forma === 'debito' ? 'CARTÃO DÉBITO' : p.forma === 'vale' ? 'VALE-TROCA' : 'DINHEIRO'}
                      </span>
                      {p.forma === 'dinheiro' && p.troco > 0 && (
                        <span className="text-[9px] text-text-muted">
                          Recebido: {formatarMoeda(p.valor)} | Troco: {formatarMoeda(p.troco)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span>{formatarMoeda(p.forma === 'dinheiro' ? (p.valor - p.troco) : p.valor)}</span>
                      <button 
                        onClick={() => {
                          setPagamentosLancados(prev => prev.filter((_, i) => i !== idx))
                        }} 
                        className="text-text-muted hover:text-danger transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Conteúdo do Modal — Pagamento Simples vs Múltiplo */}
            {!isMultiplosPagamentos ? (
              // MODO SIMPLES
              <>
                {!formaSelecionada ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { forma: 'dinheiro', label: 'Dinheiro', icon: <DollarSign size={24} />, color: 'text-success' },
                        { forma: 'credito', label: 'Crédito', icon: <CreditCard size={24} />, color: 'text-accent-light' },
                        { forma: 'debito', label: 'Débito', icon: <CreditCard size={24} />, color: 'text-info' },
                        { forma: 'pix', label: 'PIX', icon: <QrCode size={24} />, color: 'text-[#32BCAD]' },
                        { forma: 'vale', label: 'Vale-Troca', icon: <RefreshCcw size={24} />, color: 'text-warning' },
                      ].map(p => (
                        <button 
                          key={p.forma} 
                          onClick={() => handleFormaPagamento(p.forma)} 
                          className="flex flex-col items-center justify-center gap-3 p-5 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/50 transition-colors group"
                        >
                          <span className={`${p.color} group-hover:scale-110 transition-transform`}>{p.icon}</span>
                          <span className="text-sm font-bold text-text-primary">{p.label}</span>
                        </button>
                      ))}
                    </div>
                    <button 
                      onClick={() => {
                        setIsMultiplosPagamentos(true)
                        setFormaSelecionada(null)
                      }}
                      className="w-full h-12 border border-dashed border-accent/40 hover:border-accent hover:bg-accent/5 text-accent-light font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                      <Plus size={16} /> Dividir Pagamento (Múltiplas Formas)
                    </button>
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
              </>
            ) : (
              // MODO MULTIPLO
              <div className="space-y-4">
                {saldoRestante > 0 ? (
                  <>
                    {!formaSelecionada ? (
                      <div className="space-y-3">
                        <p className="text-xs font-bold text-text-secondary uppercase">Escolha a forma para adicionar:</p>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { forma: 'dinheiro', label: 'Dinheiro', icon: <DollarSign size={16} />, color: 'text-success' },
                            { forma: 'credito', label: 'Crédito', icon: <CreditCard size={16} />, color: 'text-accent-light' },
                            { forma: 'debito', label: 'Débito', icon: <CreditCard size={16} />, color: 'text-info' },
                            { forma: 'pix', label: 'PIX', icon: <QrCode size={16} />, color: 'text-[#32BCAD]' },
                            { forma: 'vale', label: 'Vale', icon: <RefreshCcw size={16} />, color: 'text-warning' },
                          ].map(p => (
                            <button 
                              key={p.forma} 
                              onClick={() => {
                                setFormaSelecionada(p.forma)
                                if (p.forma === 'dinheiro') {
                                  setValorDinheiroRecebido(saldoRestante.toFixed(2))
                                } else {
                                  setValorPagamentoParcial(saldoRestante.toFixed(2))
                                }
                              }} 
                              className="flex flex-col items-center gap-2 p-3 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/40 transition-colors group"
                            >
                              <span className={`${p.color} group-hover:scale-110 transition-transform`}>{p.icon}</span>
                              <span className="text-[11px] font-bold text-text-primary">{p.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 bg-bg-input p-4 rounded-xl border border-border">
                        <h4 className="text-xs font-bold text-accent-light uppercase">
                          Lançar {formaSelecionada === 'dinheiro' ? 'Dinheiro' : formaSelecionada === 'credito' ? 'Crédito' : formaSelecionada === 'debito' ? 'Débito' : formaSelecionada === 'pix' ? 'PIX' : 'Vale-Troca'}
                        </h4>
                        
                        {formaSelecionada === 'dinheiro' ? (
                          <div className="space-y-3">
                            <div>
                              <label className="block text-[10px] font-bold text-text-secondary uppercase mb-1">Valor Recebido (R$)</label>
                              <input 
                                type="number" step="0.01" autoFocus
                                value={valorDinheiroRecebido} 
                                onChange={e => setValorDinheiroRecebido(e.target.value)} 
                                className="w-full h-11 px-3 bg-bg-sidebar border border-border rounded-lg text-text-primary text-lg font-bold focus:border-accent outline-none transition-colors" 
                              />
                            </div>
                            
                            <div className="flex justify-between text-xs font-bold text-text-secondary">
                              <span>Valor a abater:</span>
                              <span className="text-text-primary">{formatarMoeda(Math.min(parseFloat(valorDinheiroRecebido || '0'), saldoRestante))}</span>
                            </div>
                            
                            {parseFloat(valorDinheiroRecebido || '0') > saldoRestante && (
                              <div className="flex justify-between text-xs font-bold text-success">
                                <span>Troco a devolver:</span>
                                <span>{formatarMoeda(parseFloat(valorDinheiroRecebido || '0') - saldoRestante)}</span>
                              </div>
                            )}

                            <div className="flex gap-2 pt-2 border-t border-border">
                              <button onClick={() => setFormaSelecionada(null)} className="flex-1 h-9 bg-bg-sidebar hover:bg-bg-hover text-text-secondary font-bold text-xs rounded-lg transition-colors">Voltar</button>
                              <button 
                                onClick={() => {
                                  const recebido = parseFloat(valorDinheiroRecebido || '0')
                                  if (recebido > 0) {
                                    const troco = recebido > saldoRestante ? recebido - saldoRestante : 0
                                    setPagamentosLancados(prev => [...prev, { forma: 'dinheiro', valor: recebido, troco }])
                                    setFormaSelecionada(null)
                                    setValorDinheiroRecebido('')
                                  }
                                }}
                                disabled={parseFloat(valorDinheiroRecebido || '0') <= 0}
                                className="flex-1 h-9 bg-success hover:bg-success/80 text-[#1B5E20] font-bold text-xs rounded-lg disabled:opacity-40 transition-colors"
                              >
                                Adicionar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div>
                              <label className="block text-[10px] font-bold text-text-secondary uppercase mb-1">Valor do Pagamento (R$)</label>
                              <input 
                                type="number" step="0.01" autoFocus
                                value={valorPagamentoParcial} 
                                onChange={e => setValorPagamentoParcial(e.target.value)} 
                                className="w-full h-11 px-3 bg-bg-sidebar border border-border rounded-lg text-text-primary text-lg font-bold focus:border-accent outline-none transition-colors" 
                              />
                            </div>

                            {formaSelecionada === 'vale' && clienteSelecionado && (
                              <div className="p-2 bg-warning/10 border border-warning/20 rounded-lg text-[10px] font-bold text-warning text-center">
                                Saldo de Vale do Cliente: {formatarMoeda(clienteSelecionado.saldo_vale_troca)}
                              </div>
                            )}

                            <div className="flex gap-2 pt-2 border-t border-border">
                              <button onClick={() => setFormaSelecionada(null)} className="flex-1 h-9 bg-bg-sidebar hover:bg-bg-hover text-text-secondary font-bold text-xs rounded-lg transition-colors">Voltar</button>
                              <button 
                                onClick={() => {
                                  const v = parseFloat(valorPagamentoParcial || '0')
                                  if (formaSelecionada === 'vale') {
                                    if (!clienteSelecionado) {
                                      toast.error('Selecione um cliente para usar o vale')
                                      return
                                    }
                                    const valeGasto = pagamentosLancados.filter(p => p.forma === 'vale').reduce((s, p) => s + p.valor, 0)
                                    if (clienteSelecionado.saldo_vale_troca - valeGasto < v) {
                                      toast.error('Saldo de Vale-Troca insuficiente')
                                      return
                                    }
                                  }
                                  if (v > 0 && v <= (saldoRestante + 0.001)) {
                                    setPagamentosLancados(prev => [...prev, { forma: formaSelecionada!, valor: v, troco: 0 }])
                                    setFormaSelecionada(null)
                                    setValorPagamentoParcial('')
                                  } else {
                                    toast.error('Valor inválido ou acima do saldo restante!')
                                  }
                                }}
                                disabled={parseFloat(valorPagamentoParcial || '0') <= 0 || parseFloat(valorPagamentoParcial || '0') > (saldoRestante + 0.01)}
                                className="flex-1 h-9 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-xs rounded-lg disabled:opacity-40 transition-colors"
                              >
                                Adicionar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 bg-success/10 border border-success/20 rounded-xl text-center">
                      <p className="text-sm font-black text-success">PAGAMENTO CONCLUÍDO!</p>
                      <p className="text-xs text-text-muted mt-1">Todos os valores foram liquidados.</p>
                    </div>
                    <button 
                      id="btn-confirmar-pagamento"
                      onClick={() => finalizarVendaMultipla(pagamentosLancados)}
                      className="w-full h-14 bg-success hover:bg-success/80 text-[#1B5E20] text-lg font-black rounded-xl transition-all shadow-lg shadow-success/20 flex items-center justify-center gap-2"
                    >
                      <Check size={20} /> CONCLUIR COMPRA
                    </button>
                  </div>
                )}
                
                {/* Botão de Cancelar Tudo e voltar */}
                <button 
                  onClick={() => {
                    setIsMultiplosPagamentos(false)
                    setFormaSelecionada(null)
                    setPagamentosLancados([])
                    setValorPagamentoParcial('')
                    setValorDinheiroRecebido('')
                  }}
                  className="w-full py-2 hover:bg-bg-hover text-text-muted hover:text-text-primary text-xs font-bold rounded-lg transition-colors border border-dashed border-border mt-2"
                >
                  Voltar para Pagamento Rápido
                </button>
              </div>
            )}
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
                    type="text" 
                    value={acaoValor} 
                    onChange={e => {
                      const val = e.target.value.replace(/[^0-9.,]/g, '')
                      setAcaoValor(val)
                    }} 
                    onBlur={() => {
                      if (acaoValor) {
                        const num = parseFloat(acaoValor.replace(',', '.'))
                        if (!isNaN(num)) {
                          setAcaoValor(num.toFixed(2).replace('.', ','))
                        }
                      }
                    }}
                    placeholder="0,00"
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

      {/* Componente Oculto para Impressão (fora da tela física para evitar className hidden que quebra iframe no react-to-print) */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
        <Cupom ref={cupomRef} venda={vendaParaImprimir} />
      </div>

      {/* Modal de Visualização de Cupom Não Fiscal (Bobina Térmica) */}
      {vendaVisualizar && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1C162E] border border-white/10 p-6 rounded-3xl max-w-sm w-full flex flex-col gap-5 shadow-2xl animate-in zoom-in-95 duration-200">
            
            <div className="flex justify-between items-center pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center text-accent-light">
                  <Printer size={16} />
                </div>
                <h3 className="text-lg font-bold text-text-primary">Recibo de Venda</h3>
              </div>
              <button 
                onClick={() => setVendaVisualizar(null)}
                className="text-text-muted hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Bobina de Papel Térmico */}
            <div className="bg-[#FCFAF2] text-stone-900 border-l border-r border-stone-200 shadow-inner p-5 max-h-[55vh] overflow-y-auto mx-auto w-full rounded-sm font-mono text-[11px] leading-relaxed relative selection:bg-amber-200/50">
              <div className="text-center font-bold text-sm tracking-tight border-b border-dashed border-stone-400 pb-2 mb-2 uppercase text-black">
                ERP Lollipop
              </div>
              <div className="text-center text-[10px] text-stone-600 mb-2 leading-tight">
                Rua das Flores, 123<br />
                Fone: (00) 0000-0000<br />
                CNPJ: 00.000.000/0001-00
              </div>
              
              <div className="border-b border-dashed border-stone-400 pb-2 mb-2 text-[10px] text-stone-800">
                <div className="flex justify-between">
                  <span>CUPOM Nº:</span>
                  <span className="font-bold">{vendaVisualizar.numero}</span>
                </div>
                <div className="flex justify-between">
                  <span>DATA/HORA:</span>
                  <span>{new Date(vendaVisualizar.data_hora).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>OPERADOR:</span>
                  <span className="capitalize">{vendaVisualizar.operador_nome || 'Caixa'}</span>
                </div>
                {vendaVisualizar.cliente_id && vendaVisualizar.cliente_cpf && (
                  <div className="flex flex-col border-t border-dotted border-stone-300 mt-1 pt-1 text-[10px] text-stone-800">
                    <div className="flex justify-between">
                      <span>CPF:</span>
                      <span className="font-bold">{vendaVisualizar.cliente_cpf}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Itens */}
              <div className="mb-2 text-stone-850">
                <div className="flex justify-between font-bold border-b border-dotted border-stone-450 pb-1 mb-1 text-[10px]">
                  <span>DESCRIÇÃO</span>
                  <span>TOTAL</span>
                </div>
                <div className="space-y-2">
                  {vendaVisualizar.itens?.map((item, idx) => (
                    <div key={item.id || idx} className="text-[10px]">
                      <div className="flex justify-between font-bold">
                        <span className="max-w-[200px] truncate">{idx + 1 < 10 ? `0${idx + 1}` : idx + 1} {item.sku} - {item.produto_nome}</span>
                        <span>{formatarMoeda(item.subtotal)}</span>
                      </div>
                      <div className="text-stone-500 pl-4">
                        {item.quantidade} un x {formatarMoeda(item.preco_unitario)}
                        {item.desconto_item > 0 && ` (-${formatarMoeda(item.desconto_item)})`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totais */}
              <div className="border-t border-dashed border-stone-400 pt-2 mt-2 space-y-1 text-[10px] text-stone-850">
                <div className="flex justify-between">
                  <span>SUBTOTAL:</span>
                  <span>{formatarMoeda(vendaVisualizar.subtotal)}</span>
                </div>
                {vendaVisualizar.desconto > 0 && (
                  <div className="flex justify-between text-danger">
                    <span>(-) DESCONTO:</span>
                    <span>{formatarMoeda(vendaVisualizar.desconto)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-[12px] border-t border-dotted border-stone-300 pt-1 mt-1 text-black">
                  <span>TOTAL GERAL:</span>
                  <span>{formatarMoeda(vendaVisualizar.total)}</span>
                </div>
              </div>

              {/* Pagamentos */}
              <div className="border-t border-dashed border-stone-400 pt-2 mt-2 space-y-0.5 text-[10px] text-stone-800">
                {vendaVisualizar.pagamentos?.map((p, idx) => (
                  <div key={p.id || idx} className="space-y-0.5">
                    <div className="flex justify-between">
                      <span className="uppercase">
                        {p.forma === 'pix' ? 'PIX' : p.forma === 'credito' ? 'CARTÃO CRÉDITO' : p.forma === 'debito' ? 'CARTÃO DÉBITO' : p.forma === 'vale' ? 'VALE-TROCA' : 'DINHEIRO'}:
                      </span>
                      <span>{formatarMoeda(p.valor)}</span>
                    </div>
                    {p.forma === 'dinheiro' && p.troco > 0 && (
                      <div className="flex justify-between text-stone-500 pl-2 text-[9px]">
                        <span>(-) TROCO DINHEIRO:</span>
                        <span>{formatarMoeda(p.troco)}</span>
                      </div>
                    )}
                  </div>
                ))}
                {vendaVisualizar.pagamentos && vendaVisualizar.pagamentos.some(p => p.forma === 'dinheiro' && p.troco > 0) && (
                  <div className="flex justify-between font-bold border-t border-dotted border-stone-300 pt-1 mt-1 text-black">
                    <span>TROCO TOTAL:</span>
                    <span>{formatarMoeda(vendaVisualizar.pagamentos.filter(p => p.forma === 'dinheiro').reduce((sum, p) => sum + p.troco, 0))}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-stone-400 pt-3 mt-3 text-center text-[10px] text-stone-500 italic">
                Obrigado pela preferência!<br />
                Volte Sempre!
              </div>
            </div>

            {/* Ações */}
            <div className="flex flex-col gap-3 mt-2">
              <button 
                id="btn-imprimir-cupom-tela"
                onClick={() => {
                  setVendaParaImprimir(vendaVisualizar);
                }}
                className="h-12 bg-success hover:bg-success-hover text-[#1B5E20] font-black rounded-xl transition-all shadow-lg shadow-success/20 flex items-center justify-center gap-2"
              >
                <Printer size={18} />
                Imprimir Cupom
              </button>
              <button 
                onClick={() => setVendaVisualizar(null)}
                className="h-12 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-colors"
              >
                Fechar Visualização
              </button>
            </div>
          </div>
        </div>
      )}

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
