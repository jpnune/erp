import { useState, useEffect, useMemo, Fragment } from 'react'
import { invoke } from '@/utils/api'
import { useSync } from '@/hooks/useSync'
import { toast } from 'react-hot-toast'
import type { Produto, MovEstoque } from '@/types'
import {
  Search, ArrowUp, ArrowDown, ArrowUpDown,
  Package, ClipboardList, FilterX,
  Warehouse, ArrowDownCircle, ArrowUpCircle, RefreshCw,
  ChevronDown, ChevronRight, Plus
} from 'lucide-react'
import { formatarDataHora } from '@/utils/formatters'
import { useAuthStore } from '@/store/authStore'
import MovimentarEstoqueModal from '@/components/Modals/MovimentarEstoqueModal'

type Aba = 'posicao' | 'historico'
type OrderBy = 'nome' | 'sku' | 'cor' | 'tamanho' | 'categoria' | 'estoque_atual' | 'estoque_minimo'
type OrderDir = 'asc' | 'desc'

export default function Estoque() {
  const [aba, setAba] = useState<Aba>('posicao')
  const { usuario } = useAuthStore()

  // ── Movimentação ──────────────────────────────────────
  const [movModalOpen, setMovModalOpen] = useState(false)
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(null)

  // ── Posição Atual ─────────────────────────────────────
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [historico, setHistorico] = useState<MovEstoque[]>([])
  const [termo, setTermo] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'saudavel' | 'alerta' | 'critico'>('todos')
  const [orderBy, setOrderBy] = useState<OrderBy>('nome')
  const [orderDir, setOrderDir] = useState<OrderDir>('asc')
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})

  useEffect(() => {
    loadProdutos()
  }, [termo])

  useEffect(() => {
    loadHistorico()
  }, [])

  useSync(async () => {
    await loadProdutos()
    await loadHistorico()
  })

  async function loadProdutos() {
    const res = await invoke<Produto[]>('produtos:listar', { termo, ativo: 1 })
    setProdutos(res || [])
  }

  async function loadHistorico() {
    const res = await invoke<MovEstoque[]>('estoque:historico', { produtoId: null, limit: 200 })
    setHistorico(res || [])
  }

  async function handleMovimentar(id: number, tipo: 'entrada' | 'saida' | 'ajuste', quantidade: number, motivo: string) {
    console.log('[ESTOQUE] handleMovimentar chamado:', { id, tipo, quantidade, motivo })
    try {
      console.log('[ESTOQUE] Invocando IPC estoque:movimentar...')
      const res = await invoke<any>('estoque:movimentar', {
        produto_id: id,
        tipo,
        quantidade,
        motivo,
        usuario_id: usuario?.id || 1
      })
      console.log('[ESTOQUE] Resposta do IPC:', res)

      if (res && res.sucesso) {
        await loadProdutos()
        await loadHistorico()
      } else {
        toast.error('Erro: ' + (res?.erro || 'Resposta inesperada do servidor'))
      }
    } catch (err: any) {
      console.error('[ESTOQUE] Erro no handleMovimentar:', err)
      toast.error('Erro na comunicação: ' + err.message)
    }
  }

  function handleOrder(col: OrderBy) {
    if (orderBy === col) {
      setOrderDir(orderDir === 'asc' ? 'desc' : 'asc')
    } else {
      setOrderBy(col)
      setOrderDir('asc')
    }
  }

  const filtrados = useMemo(() => {
    const filteredProdutos = produtos.filter(p => {
      const matchTermo = p.nome.toLowerCase().includes(termo.toLowerCase()) || 
                        p.sku.toLowerCase().includes(termo.toLowerCase()) ||
                        (p.codigo_barras && p.codigo_barras.toLowerCase().includes(termo.toLowerCase())) ||
                        (p.categoria && p.categoria.toLowerCase().includes(termo.toLowerCase())) ||
                        (p.publico && p.publico.toLowerCase().includes(termo.toLowerCase()))
      
      if (!matchTermo) return false
      
      const atual = p.estoque_atual
      const min = p.estoque_minimo !== undefined ? p.estoque_minimo : 5
      const alerta = p.estoque_alerta !== undefined ? p.estoque_alerta : 10

      if (filtroStatus === 'critico') return atual <= min
      if (filtroStatus === 'alerta') return atual > min && atual <= alerta
      if (filtroStatus === 'saudavel') return atual > alerta
      
      return true
    })

    return filteredProdutos.sort((a, b) => {
      let valA: any = a[orderBy as keyof Produto]
      let valB: any = b[orderBy as keyof Produto]
      valA = valA === null || valA === undefined ? '' : valA
      valB = valB === null || valB === undefined ? '' : valB
      if (valA < valB) return orderDir === 'asc' ? -1 : 1
      if (valA > valB) return orderDir === 'asc' ? 1 : -1
      return 0
    })
  }, [produtos, termo, filtroStatus, orderBy, orderDir])

  const grupos = useMemo(() => {
    const map: Record<string, {
      key: string
      nome: string
      cor: string
      categoria: string
      estoque_atual: number
      alertaStatus: 'critico' | 'alerta' | 'saudavel'
      itens: Produto[]
    }> = {}

    filtrados.forEach(p => {
      const key = `${p.nome}-${p.cor || ''}`
      const min = p.estoque_minimo !== undefined ? p.estoque_minimo : 5
      const alerta = p.estoque_alerta !== undefined ? p.estoque_alerta : 10
      const atual = p.estoque_atual

      let itemStatus: 'critico' | 'alerta' | 'saudavel' = 'saudavel'
      if (atual <= min) itemStatus = 'critico'
      else if (atual <= alerta) itemStatus = 'alerta'

      if (!map[key]) {
        map[key] = {
          key,
          nome: p.nome,
          cor: p.cor || '',
          categoria: p.categoria || '',
          estoque_atual: 0,
          alertaStatus: 'saudavel',
          itens: []
        }
      }

      map[key].estoque_atual += atual
      map[key].itens.push(p)

      // Propaga o pior status para o grupo (tag do mínimo/crítico fica como principal)
      if (itemStatus === 'critico') {
        map[key].alertaStatus = 'critico'
      } else if (itemStatus === 'alerta' && map[key].alertaStatus !== 'critico') {
        map[key].alertaStatus = 'alerta'
      }
    })

    return Object.values(map)
  }, [filtrados])

  function toggleGroup(key: string) {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }))
  }

  const totalPecas = produtos.reduce((acc, p) => acc + (p.estoque_atual || 0), 0)
  const totalCriticos = produtos.filter(p => p.estoque_atual <= (p.estoque_minimo || 5)).length
  const filtroAtivo = termo !== '' || filtroStatus !== 'todos'

  const SortHeader = ({ col, label, align = 'left', className = '' }: {
    col: OrderBy, label: string, align?: 'left' | 'right' | 'center', className?: string
  }) => {
    const isSorted = orderBy === col
    return (
      <th
        onClick={() => handleOrder(col)}
        className={`px-6 py-4 cursor-pointer select-none group border-b border-border hover:bg-white/5 transition-all ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} ${className}`}
      >
        <div className={`flex items-center gap-2 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
          <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${isSorted ? 'text-white' : 'text-text-secondary group-hover:text-white/60'}`}>
            {label}
          </span>
          <div className="flex items-center">
            {isSorted
              ? (orderDir === 'asc' ? <ArrowUp size={14} className="text-white stroke-[3px]" /> : <ArrowDown size={14} className="text-white stroke-[3px]" />)
              : <ArrowUpDown size={14} className="text-white/20 group-hover:text-white/50 transition-colors" />
            }
          </div>
        </div>
      </th>
    )
  }

  const tipoIcon = (tipo: string) => {
    if (tipo === 'entrada') return <ArrowDownCircle size={16} className="text-success" />
    if (tipo === 'saida') return <ArrowUpCircle size={16} className="text-danger" />
    return <RefreshCw size={16} className="text-warning" />
  }

  const limparFiltros = () => {
    setTermo('')
    setFiltroStatus('todos')
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-fade-in">

      {/* HEADER PRINCIPAL */}
      <div className="flex items-center justify-between bg-bg-card p-4 rounded-2xl border border-border shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-accent/10 rounded-xl">
            <Warehouse className="text-accent" size={24} />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-black text-text-primary uppercase tracking-tight">Controle de Estoque</h1>
            <div className="flex gap-8 mt-2">
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Produtos Ativos</span>
                <span className="text-xl font-black text-accent-light leading-none">{produtos.length}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Peças em Estoque</span>
                <span className="text-xl font-black text-success leading-none">{totalPecas}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Itens Críticos</span>
                <span className={`text-xl font-black leading-none ${totalCriticos > 0 ? 'text-danger' : 'text-white/20'}`}>{totalCriticos}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-bg-sidebar p-1 rounded-2xl border border-border">
          <button
            onClick={() => setAba('posicao')}
            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-black uppercase transition-all ${aba === 'posicao' ? 'bg-accent text-[#4A148C] shadow-lg' : 'text-white/40 hover:text-white/70'}`}
          >
            <Package size={14} /> Posição Atual
          </button>
          <button
            onClick={() => setAba('historico')}
            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-black uppercase transition-all ${aba === 'historico' ? 'bg-accent text-[#4A148C] shadow-lg' : 'text-white/40 hover:text-white/70'}`}
          >
            <ClipboardList size={14} /> Histórico
          </button>
        </div>
      </div>

      {/* ─── ABA: POSIÇÃO ATUAL ───────────────────────────── */}
      {aba === 'posicao' && (
        <>
          {/* BARRA DE FILTROS E SEMÁFORO */}
          <div className="bg-bg-sidebar border border-accent/20 rounded-2xl p-6 shadow-xl relative">
            <div className="grid grid-cols-12 gap-6">
              {/* BUSCA */}
              <div className="col-span-12 lg:col-span-5">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 flex items-center gap-1">
                  <Search size={10} /> Localizar Produto
                </label>
                <div className="relative">
                  <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" />
                  <input
                    value={termo}
                    onChange={e => setTermo(e.target.value)}
                    placeholder="Nome, SKU, Código de Barras..."
                    className={`w-full h-11 pl-11 pr-4 bg-bg-input border rounded-xl text-text-primary text-sm font-medium focus:border-accent outline-none transition-all ${termo ? 'border-accent/50 bg-accent/5' : 'border-border'}`}
                  />
                </div>
              </div>

              {/* CONTADOR DE RESULTADOS INTEGRADO */}
              <div className="col-span-12 lg:col-span-4">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">
                  Resultados da Busca
                </label>
                <div className="h-11 bg-white/5 border border-border rounded-xl flex items-center px-3 gap-2">
                  <div className={`p-1.5 rounded-lg shrink-0 ${filtroAtivo ? 'bg-accent/20 text-accent' : 'bg-white/5 text-white/10'}`}>
                    <Package size={14} />
                  </div>
                  <div className="flex items-center justify-between flex-1 min-w-0 gap-2">
                    <div className="flex items-baseline gap-1 min-w-0">
                      <p className="text-base font-black text-white leading-none shrink-0">
                        {filtrados.length}
                      </p>
                      <span className="text-[9px] font-bold text-white/40 uppercase tracking-wider truncate">
                        Localizados
                      </span>
                    </div>
                    
                    <div className="w-px h-5 bg-white/10 shrink-0"></div>
                    
                    <div className="flex items-baseline gap-1 min-w-0">
                      <p className="text-sm font-bold text-white/60 leading-none shrink-0">
                        {produtos.length}
                      </p>
                      <span className="text-[9px] font-medium text-white/20 uppercase tracking-wider truncate">
                        Total
                      </span>
                    </div>
                  </div>
                </div>
              </div>


              {/* BOTÕES DE AÇÃO DO FILTRO */}
              <div className="col-span-12 lg:col-span-3 flex items-end gap-2">
                <div className="flex-1 h-11 flex items-center justify-around bg-bg-input px-4 rounded-xl border border-border">
                  <button 
                    onClick={() => setFiltroStatus(filtroStatus === 'saudavel' ? 'todos' : 'saudavel')}
                    className={`flex flex-col items-center gap-0.5 transition-all ${filtroStatus === 'saudavel' ? 'scale-110 opacity-100' : 'opacity-30 hover:opacity-100'}`}
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-success shadow-[0_0_8px_rgba(34,197,94,0.4)]"></div>
                    <span className="text-[8px] font-black text-success uppercase">Saudável</span>
                  </button>

                  <button 
                    onClick={() => setFiltroStatus(filtroStatus === 'alerta' ? 'todos' : 'alerta')}
                    className={`flex flex-col items-center gap-0.5 transition-all ${filtroStatus === 'alerta' ? 'scale-110 opacity-100' : 'opacity-30 hover:opacity-100'}`}
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-warning shadow-[0_0_8px_rgba(234,179,8,0.4)]"></div>
                    <span className="text-[8px] font-black text-warning uppercase">Alerta</span>
                  </button>

                  <button 
                    onClick={() => setFiltroStatus(filtroStatus === 'critico' ? 'todos' : 'critico')}
                    className={`flex flex-col items-center gap-0.5 transition-all ${filtroStatus === 'critico' ? 'scale-110 opacity-100' : 'opacity-30 hover:opacity-100'}`}
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-danger shadow-[0_0_8px_rgba(239,68,68,0.4)]"></div>
                    <span className="text-[8px] font-black text-danger uppercase">Crítico</span>
                  </button>
                </div>

                <button
                  onClick={limparFiltros}
                  disabled={!filtroAtivo}
                  className={`flex-1 h-11 flex items-center justify-center gap-2 rounded-xl text-xs font-black uppercase transition-all border ${filtroAtivo
                    ? 'bg-accent text-[#4A148C] border-accent shadow-lg shadow-accent/10'
                    : 'bg-bg-input border-border text-white/10 cursor-not-allowed'}`}
                >
                  <FilterX size={18} />
                  Ver Todos
                </button>
              </div>
            </div>

          </div>

          {/* TABELA */}
          <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1">
            <div className="overflow-auto max-h-[calc(100vh-340px)] text-sm">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-bg-sidebar sticky top-0 z-10">
                    <th className="px-6 py-4 text-left text-text-secondary font-black uppercase text-[10px] tracking-widest w-12">#</th>
                    <SortHeader col="nome" label="Produto" />
                    <SortHeader col="sku" label="SKU" />
                    <SortHeader col="cor" label="Cor" />
                    <SortHeader col="tamanho" label="Tamanho" align="center" className="w-24" />
                    <SortHeader col="categoria" label="Categoria" />
                    <th className="px-6 py-4 text-left text-text-secondary font-black uppercase text-[10px] tracking-widest border-b border-border">Cód. Barras</th>
                    <SortHeader col="estoque_atual" label="Atual" align="center" />
                    <SortHeader col="estoque_minimo" label="Mínimo" align="center" />
                    <th className="px-6 py-4 text-center text-text-secondary font-black uppercase text-[10px] tracking-widest border-b border-border">Alerta</th>
                    <th className="px-6 py-4 text-center text-text-secondary font-black uppercase text-[10px] tracking-widest border-b border-border w-20">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {grupos.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center py-32 text-text-muted">
                        <div className="flex flex-col items-center gap-4">
                           <div className="p-6 bg-white/5 rounded-full opacity-20">
                             <Warehouse size={64} />
                           </div>
                           <p className="text-xl font-black uppercase tracking-tighter opacity-40">Nenhum item localizado</p>
                           <button onClick={limparFiltros} className="px-6 h-10 bg-accent text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all shadow-lg shadow-accent/20">Limpar Filtros e Ver Tudo</button>
                        </div>
                      </td>
                    </tr>
                  ) : grupos.map((g, index) => {
                    const isExpanded = !!expandedGroups[g.key]
                    
                    let circleColor = 'bg-success', label = 'Bom', textClass = 'text-success border-success/30 bg-success/10'

                    if (g.alertaStatus === 'critico') {
                      circleColor = 'bg-danger', label = 'Crítico', textClass = 'text-danger border-danger/30 bg-danger/10'
                    } else if (g.alertaStatus === 'alerta') {
                      circleColor = 'bg-warning', label = 'Médio', textClass = 'text-warning border-warning/30 bg-warning/10'
                    }

                    // Se tiver apenas 1 tamanho/variação, mostra em uma única linha normal/plana, como antes
                    if (g.itens.length === 1) {
                      const p = g.itens[0]
                      const min = p.estoque_minimo !== undefined ? p.estoque_minimo : 5
                      const alerta = p.estoque_alerta !== undefined ? p.estoque_alerta : 10
                      const atual = p.estoque_atual

                      let itemCircleColor = 'bg-success', itemLabel = 'Bom', itemTextClass = 'text-success border-success/30 bg-success/10'
                      if (atual <= min) {
                        itemCircleColor = 'bg-danger', itemLabel = 'Crítico', itemTextClass = 'text-danger border-danger/30 bg-danger/10'
                      } else if (atual <= alerta) {
                        itemCircleColor = 'bg-warning', itemLabel = 'Médio', itemTextClass = 'text-warning border-warning/30 bg-warning/10'
                      }

                      return (
                        <tr 
                          key={p.id}
                          className="hover:bg-white/5 transition-all group"
                        >
                          <td className="px-6 py-4 text-[10px] font-black text-white/20 w-16 text-left font-mono">
                            <div className="flex items-center gap-1.5 justify-start pl-[20px]">
                              <span>{index + 1}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-left">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-text-primary text-sm transition-colors">{p.nome}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-[11px] font-mono text-text-secondary text-left">{p.sku || '—'}</td>
                          <td className="px-6 py-4 text-xs text-text-muted font-bold uppercase text-left">{p.cor || '—'}</td>
                          <td className="px-6 py-4 text-center">
                            <span className="px-2 py-0.5 bg-white/5 rounded-lg text-[9px] text-white/60 font-black">{p.tamanho || '—'}</span>
                          </td>
                          <td className="px-6 py-4 text-xs text-text-muted font-bold uppercase text-left">{p.categoria || '—'}</td>
                          <td className="px-6 py-4 text-[11px] font-mono text-text-secondary text-left">{p.codigo_barras || '—'}</td>
                          <td className="px-6 py-4 text-center font-black text-sm text-accent">{p.estoque_atual}</td>
                          <td className="px-6 py-4 text-center text-xs text-text-secondary font-bold">{p.estoque_minimo}</td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                               <div className={`w-2 h-2 rounded-full ${itemCircleColor} shadow-[0_0_8px] shadow-current opacity-80`}></div>
                               <span className={`inline-flex px-2 py-0.5 border rounded-lg text-[9px] font-black uppercase ${itemTextClass}`}>{itemLabel}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setProdutoSelecionado(p)
                                setMovModalOpen(true)
                              }}
                              className="p-1.5 bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-[#4A148C] rounded-lg transition-all"
                              title="Movimentar Estoque"
                            >
                              <Plus size={14} className="stroke-[3px]" />
                            </button>
                          </td>
                        </tr>
                      )
                    }

                    // Se tiver mais de 1 tamanho, renderiza agrupado (pasta expansível)
                    return (
                      <Fragment key={g.key}>
                        {/* Linha Principal (Grupo/Pasta) */}
                        <tr 
                          onClick={() => toggleGroup(g.key)}
                          className="hover:bg-white/5 transition-all group cursor-pointer bg-white/[0.01]"
                        >
                          <td className="px-6 py-4 text-[10px] font-black text-accent/40 group-hover:text-accent w-16 text-left">
                            <div className="flex items-center gap-1.5 justify-start">
                              {isExpanded ? <ChevronDown size={14} className="text-accent shrink-0" /> : <ChevronRight size={14} className="shrink-0" />}
                              <span className="font-mono">{index + 1}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-left">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-text-primary text-sm group-hover:text-accent transition-colors">{g.nome}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-[11px] font-mono text-white/10 text-left">—</td>
                          <td className="px-6 py-4 text-xs text-text-muted font-bold uppercase text-left">{g.cor || '—'}</td>
                          <td className="px-6 py-4 text-center">
                            <span className="px-2 py-0.5 bg-accent/10 border border-accent/20 rounded-lg text-[9px] text-accent uppercase font-black">Grade ({g.itens.length})</span>
                          </td>
                          <td className="px-6 py-4 text-xs text-text-muted font-bold uppercase text-left">{g.categoria || '—'}</td>
                          <td className="px-6 py-4 text-[11px] font-mono text-white/10 text-left">—</td>
                          <td className="px-6 py-4 text-center font-black text-sm text-accent">{g.estoque_atual}</td>
                          <td className="px-6 py-4 text-center text-xs text-white/10 font-bold">—</td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                               <div className={`w-2 h-2 rounded-full ${circleColor} shadow-[0_0_8px] shadow-current opacity-80`}></div>
                               <span className={`inline-flex px-2 py-0.5 border rounded-lg text-[9px] font-black uppercase ${textClass}`}>{label}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                             <span className="text-[10px] text-text-muted font-black uppercase group-hover:text-accent">
                               {isExpanded ? 'Recolher' : 'Expandir'}
                             </span>
                          </td>
                        </tr>

                        {/* Painel de Grade de Tamanhos (Frase + Botões em linha) */}
                        {isExpanded && (
                          <tr className="bg-bg-sidebar/20 border-b border-border/20">
                            <td colSpan={11} className="p-3 pl-14 animate-fade-in">
                              <div className="flex items-center flex-wrap gap-3 justify-start">
                                <span className="text-[10px] font-black uppercase tracking-wider text-white/40 shrink-0">
                                  Tamanhos disponíveis (clique no tamanho para alterar o estoque):
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  {g.itens.map((p) => {
                                    const min = p.estoque_minimo !== undefined ? p.estoque_minimo : 5
                                    const alerta = p.estoque_alerta !== undefined ? p.estoque_alerta : 10
                                    const atual = p.estoque_atual
                                    
                                    let colorClasses = 'border-success/30 bg-success/5 hover:bg-success/15 text-success'
                                    if (atual <= min) {
                                      colorClasses = 'border-danger/30 bg-danger/5 hover:bg-danger/15 text-danger'
                                    } else if (atual <= alerta) {
                                      colorClasses = 'border-warning/30 bg-warning/5 hover:bg-warning/15 text-warning'
                                    }

                                    return (
                                      <button 
                                        key={p.id} 
                                        onClick={(e) => { 
                                          e.stopPropagation(); 
                                          setProdutoSelecionado(p); 
                                          setMovModalOpen(true); 
                                        }}
                                        className={`flex items-center gap-2 h-8 px-3 border ${colorClasses} rounded-lg shadow-sm hover:border-accent hover:text-white transition-all text-[11px] group`}
                                        title={`SKU: ${p.sku} | Clique para ajustar o estoque`}
                                      >
                                        <span className="text-white/50 group-hover:text-white/80 font-black uppercase transition-colors">Tam. {p.tamanho || '—'}</span>
                                        <div className="w-px h-3 bg-white/10 group-hover:bg-white/30"></div>
                                        <span className="font-black group-hover:text-white transition-colors">{atual} un</span>
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ─── ABA: HISTÓRICO ──────────────────────────────── */}
      {aba === 'historico' && (
        <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1">
          <div className="overflow-auto max-h-[calc(100vh-340px)] text-sm">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-bg-sidebar sticky top-0 z-10">
                  <th className="text-left px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Tipo</th>
                  <th className="text-left px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Produto</th>
                  <th className="text-right px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Qtd</th>
                  <th className="text-right px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Antes</th>
                  <th className="text-right px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Depois</th>
                  <th className="text-left px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Motivo</th>
                  <th className="text-left px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Usuário</th>
                  <th className="text-left px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {historico.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-32 text-text-muted opacity-20"><ClipboardList size={64} className="mx-auto mb-4" /><p className="text-xl font-black uppercase">Sem movimentações</p></td></tr>
                ) : historico.map(m => (
                  <tr key={m.id} className="hover:bg-white/5 transition-all">
                    <td className="px-6 py-4 flex items-center gap-2">{tipoIcon(m.tipo)}<span className={`text-[10px] font-black uppercase ${m.tipo === 'entrada' ? 'text-success' : m.tipo === 'saida' ? 'text-danger' : 'text-warning'}`}>{m.tipo}</span></td>
                    <td className="px-6 py-4 font-bold text-text-primary text-sm">{m.produto_nome}</td>
                    <td className="px-6 py-4 text-right font-black text-white">{m.quantidade}</td>
                    <td className="px-6 py-4 text-right text-white/40 text-xs">{m.saldo_anterior}</td>
                    <td className="px-6 py-4 text-right font-bold text-white">{m.saldo_posterior}</td>
                    <td className="px-6 py-4 text-xs text-white/60 italic truncate max-w-[150px]" title={m.motivo}>{m.motivo || '—'}</td>
                    <td className="px-6 py-4 text-xs text-white/40">{m.usuario_nome}</td>
                    <td className="px-6 py-4 text-[10px] text-white/30">{formatarDataHora(m.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

       {/* MODAIS */}
       <MovimentarEstoqueModal 
         isOpen={movModalOpen}
         onClose={() => { setMovModalOpen(false); setProdutoSelecionado(null) }}
         produto={produtoSelecionado}
         onSave={async (tipo, qtd, mot) => {
           if (produtoSelecionado) await handleMovimentar(produtoSelecionado.id, tipo, qtd, mot)
         }}
       />
    </div>
  )
}
