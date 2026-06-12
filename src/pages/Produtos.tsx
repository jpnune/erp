import { useState, useEffect, useMemo, Fragment } from 'react'
import { invoke } from '@/utils/api'
import { useSync } from '@/hooks/useSync'
import { toast } from 'react-hot-toast'
import { formatarMoeda, calcularMargem } from '@/utils/formatters'
import type { Produto } from '@/types'
import { Plus, Search, Package, Edit, Filter, X, ArrowUp, ArrowDown, ArrowUpDown, Barcode, ChevronDown, ChevronRight } from 'lucide-react'
import ProdutoModal from '@/components/Modals/ProdutoModal'

type OrderBy = 'nome' | 'sku' | 'codigo_barras' | 'categoria' | 'preco_custo' | 'preco_venda' | 'margem' | 'cor' | 'tamanho' | 'publico' | 'criado_em'
type OrderDir = 'asc' | 'desc'

export default function Produtos() {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [termo, setTermo] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<Produto | null>(null)
  const [modalTitle, setModalTitle] = useState('')
  const [categorias, setCategorias] = useState<string[]>([])
  
  // Controle de Expansão de Grupos de Tamanhos
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }))
  }
  
  // Estados de Ordenação
  const [orderBy, setOrderBy] = useState<OrderBy>('criado_em')
  const [orderDir, setOrderDir] = useState<OrderDir>('desc')

  useEffect(() => { loadProdutos() }, [])
  useSync(loadProdutos)

  async function loadProdutos() {
    const res = await invoke<Produto[]>('produtos:listar', { ativo: 1 })
    const listaValida = res || []
    setProdutos(listaValida)
    
    const cats = Array.from(new Set(listaValida.map(p => p.categoria).filter(Boolean))) as string[]
    setCategorias(cats.sort())
  }

  function handleOrder(col: OrderBy) {
    if (orderBy === col) {
      setOrderDir(orderDir === 'asc' ? 'desc' : 'asc')
    } else {
      setOrderBy(col)
      setOrderDir('asc')
    }
  }

  function abrirForm(prod?: Produto) {
    setTermo('') // 1. Limpa a pesquisa primeiro
    
    // 2. Espera um milissegundo para o React processar a limpeza antes de abrir o modal
    setTimeout(() => {
      if (prod) {
        setEditando(prod)
        setModalTitle('Editar Produto')
      } else {
        setEditando(null)
        setModalTitle('Novo Produto')
      }
      setModalOpen(true)
    }, 50)
  }

  async function salvar(dados: any) {
    const idEdicao = dados.id || (editando && editando.id)
    if (idEdicao) {
      const res = await invoke<any>('produtos:atualizar', { id: idEdicao, dados })
      if (res && res.sucesso === false) {
        throw new Error(res.erro || 'Erro ao atualizar produto')
      }
      if (dados.ativo === 0) {
        setTermo('')
        toast.success(`Produto "${dados.nome || (editando && editando.nome)}" excluído com sucesso!`)
      } else {
        toast.success('Produto atualizado com sucesso!')
      }
    } else {
      const res = await invoke<any>('produtos:criar', dados)
      if (res && res.sucesso === false) {
        throw new Error(res.erro || 'Erro ao cadastrar produto')
      }
      toast.success('Produto cadastrado com sucesso!')
    }
    loadProdutos()
  }

  // Lógica de Filtragem e Ordenação Combinada
  const filtrados = useMemo(() => {
    let result = produtos.filter(p => {
      const matchesAtivo = p.ativo === 1
      const termoLower = termo.toLowerCase()
      
      const matchesBusca = !termo || 
        p.nome.toLowerCase().includes(termoLower) || 
        p.sku.toLowerCase().includes(termoLower) ||
        (p.codigo_barras && p.codigo_barras.includes(termoLower)) ||
        (p.categoria && p.categoria.toLowerCase().includes(termoLower)) ||
        (p.publico && p.publico.toLowerCase().includes(termoLower)) ||
        String(p.id).includes(termoLower)
      
      const matchesCategoria = !categoriaFiltro || p.categoria === categoriaFiltro
      
      return matchesAtivo && matchesBusca && matchesCategoria
    })

    // Agrupa produtos por Nome e Cor para evitar duplicações na tabela
    const grupos: { [key: string]: any } = {}
    for (const p of result) {
      const chave = `${p.nome.toLowerCase().trim()}_${(p.cor || '').toLowerCase().trim()}`
      if (!grupos[chave]) {
        grupos[chave] = {
          ...p,
          grupoKey: chave,
          tamanhos: p.tamanho ? [p.tamanho] : [],
          itens: [p]
        }
      } else {
        grupos[chave].itens.push(p)
        if (p.tamanho && !grupos[chave].tamanhos.includes(p.tamanho)) {
          grupos[chave].tamanhos.push(p.tamanho)
        }
      }
    }

    const agrupados = Object.values(grupos)

    // Ordena os itens agrupados
    return agrupados.sort((a, b) => {
      let valA: any = a[orderBy as keyof Produto]
      let valB: any = b[orderBy as keyof Produto]

      if (orderBy === 'margem') {
        valA = calcularMargem(a.preco_custo, a.preco_venda)
        valB = calcularMargem(b.preco_custo, b.preco_venda)
      }

      valA = valA === null || valA === undefined ? '' : valA
      valB = valB === null || valB === undefined ? '' : valB

      if (valA < valB) return orderDir === 'asc' ? -1 : 1
      if (valA > valB) return orderDir === 'asc' ? 1 : -1
      return 0
    })
  }, [produtos, termo, categoriaFiltro, orderBy, orderDir])

  const limparFiltros = () => {
    setTermo('')
    setCategoriaFiltro('')
  }

  const SortHeader = ({ col, label, align = 'left', className = '' }: { col: OrderBy, label: string, align?: 'left' | 'right' | 'center', className?: string }) => {
    const isSorted = orderBy === col
    
    return (
      <th 
        onClick={() => handleOrder(col)}
        className={`px-3 py-4 transition-all cursor-pointer select-none group border-b border-border hover:bg-white/5 ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} ${className}`}
      >
        <div className={`flex items-center gap-2 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
          <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${isSorted ? 'text-white' : 'text-text-secondary group-hover:text-white/60'}`}>
            {label}
          </span>
          <div className="flex items-center">
            {isSorted ? (
              orderDir === 'asc' ? <ArrowUp size={14} className="text-white stroke-[3px]" /> : <ArrowDown size={14} className="text-white stroke-[3px]" />
            ) : (
              <ArrowUpDown size={14} className="text-white/20 group-hover:text-white/50 transition-colors" />
            )}
          </div>
        </div>
      </th>
    )
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-fade-in">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-tighter">Gestão de Produtos</h1>
          <p className="text-white/40 text-xs mt-0.5">
            Mostrando <span className="text-accent font-bold">{filtrados.length}</span> produtos ativos
          </p>
        </div>
        <button 
          id="btn-novo-produto"
          onClick={() => abrirForm()} 
          className="flex items-center gap-2 h-10 px-6 bg-accent hover:bg-accent/90 text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all shadow-lg shadow-accent/20"
        >
          <Plus size={18} /> Novo Produto
        </button>
      </div>

      {/* FILTROS */}
      <div className="bg-bg-card border border-border p-4 rounded-2xl flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[300px]">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" />
          <input 
            value={termo} 
            onChange={e => setTermo(e.target.value)} 
            placeholder="Pesquisar por Código de Barras, Nome ou SKU..." 
            className="w-full h-11 pl-11 pr-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all placeholder:text-white/20" 
          />
        </div>

        <div className="relative group">
          <Filter size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" />
          <select 
            value={categoriaFiltro}
            onChange={e => setCategoriaFiltro(e.target.value)}
            className="h-11 pl-11 pr-10 bg-bg-input border border-border rounded-xl text-white text-xs font-bold uppercase focus:border-accent outline-none appearance-none cursor-pointer hover:bg-white/5 transition-all min-w-[180px]"
          >
            <option value="" className="bg-[#1A1B1E]">Todas Categorias</option>
            {categorias.map(cat => (
              <option key={cat} value={cat} className="bg-[#1A1B1E]">{cat}</option>
            ))}
          </select>
        </div>

        {(termo || categoriaFiltro) && (
          <button 
            onClick={limparFiltros}
            className="h-11 w-11 flex items-center justify-center rounded-xl bg-bg-input border border-border text-white/40 hover:text-white transition-all"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1">
        <div className="overflow-auto max-h-[calc(100vh-270px)]">
          <table className="w-full text-sm min-w-[1200px]">
            <thead>
              <tr className="border-b border-border bg-bg-sidebar sticky top-0 z-10">
                <th className="px-4 py-4 text-left text-text-secondary font-black uppercase text-[10px] tracking-widest w-10">#</th>
                <SortHeader col="nome" label="Produto" />
                <SortHeader col="codigo_barras" label="Cód. Barras" />
                <SortHeader col="sku" label="SKU" />
                <SortHeader col="cor" label="Cor" />
                <SortHeader col="tamanho" label="Tamanho" align="center" className="w-24" />
                <SortHeader col="categoria" label="Categoria" />
                <SortHeader col="publico" label="Público" />
                <SortHeader col="preco_custo" label="Custo" align="right" />
                <SortHeader col="preco_venda" label="Venda" align="right" />
                <SortHeader col="margem" label="Margem" align="right" />
                <th className="text-center px-4 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest w-16">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-32 text-text-muted">
                    <div className="flex flex-col items-center gap-4 opacity-20">
                      <Package size={64} />
                      <p className="text-xl font-black uppercase tracking-tighter">Nenhum produto</p>
                    </div>
                  </td>
                </tr>
              ) : filtrados.map((p, index) => {
                const isExpanded = !!expandedGroups[p.grupoKey]
                
                if (p.tamanhos.length === 1) {
                  // Linha normal e plana para produto de tamanho único
                  return (
                    <tr key={p.id} className="hover:bg-white/10 border-y border-transparent hover:border-white/5 transition-all group cursor-default">
                      <td className="px-4 py-4">
                        <span className="text-[10px] font-black text-accent/40 group-hover:text-accent transition-colors pl-5">{index + 1}</span>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-bold text-text-primary text-sm group-hover:text-accent transition-colors truncate max-w-[150px] lg:max-w-[250px]" title={p.nome}>{p.nome}</p>
                      </td>
                      <td className="px-2 py-4">
                        <div className="flex items-center gap-2">
                          <Barcode size={12} className="text-white/20" />
                          <span className="text-[11px] font-mono text-white/40 tracking-tight">{p.codigo_barras || '—'}</span>
                        </div>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="text-[11px] font-mono text-white/30 tracking-tight">{p.sku}</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="px-2 py-0.5 bg-white/5 rounded-lg text-[9px] text-white/40 uppercase font-black">{p.cor || '—'}</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="px-2 py-0.5 bg-white/5 rounded-lg text-[9px] text-white/60 font-black">{p.tamanhos[0] || '—'}</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="text-xs text-text-muted font-bold uppercase">{p.categoria || '—'}</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-white/5 ${p.publico === 'Infantil' ? 'text-accent' : 'text-text-secondary'}`}>
                          {p.publico || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span className="text-sm font-black text-warning/80">{formatarMoeda(p.preco_custo)}</span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span className="text-sm font-black text-success">{formatarMoeda(p.preco_venda)}</span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span className="px-2 py-1 bg-success/10 text-success rounded-lg text-[10px] font-black">
                          {calcularMargem(p.preco_custo, p.preco_venda).toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => abrirForm(p)} className="p-2 text-white/40 hover:text-accent hover:bg-accent/10 rounded-xl transition-all" title="Editar Produto">
                            <Edit size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                }

                // Linha expansível para produto com múltiplos tamanhos
                return (
                  <Fragment key={p.grupoKey}>
                    <tr 
                      onClick={() => toggleGroup(p.grupoKey)}
                      className="hover:bg-white/10 border-y border-transparent hover:border-white/5 transition-all group cursor-pointer bg-white/[0.01]"
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5 justify-start">
                          {isExpanded ? <ChevronDown size={14} className="text-accent shrink-0" /> : <ChevronRight size={14} className="shrink-0" />}
                          <span className="text-[10px] font-black text-accent/40 group-hover:text-accent font-mono">{index + 1}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-bold text-text-primary text-sm group-hover:text-accent transition-colors truncate max-w-[150px] lg:max-w-[250px]" title={p.nome}>{p.nome}</p>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="text-[11px] font-mono text-white/10">—</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="text-[11px] font-mono text-white/10">—</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="px-2 py-0.5 bg-white/5 rounded-lg text-[9px] text-white/40 uppercase font-black">{p.cor || '—'}</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="px-2 py-0.5 bg-accent/10 border border-accent/20 rounded-lg text-[9px] text-accent uppercase font-black">Grade ({p.tamanhos.length})</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className="text-xs text-text-muted font-bold uppercase">{p.categoria || '—'}</span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-white/5 ${p.publico === 'Infantil' ? 'text-accent' : 'text-text-secondary'}`}>
                          {p.publico || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span className="text-sm font-black text-warning/80">{formatarMoeda(p.preco_custo)}</span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span className="text-sm font-black text-success">{formatarMoeda(p.preco_venda)}</span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <span className="px-2 py-1 bg-success/10 text-success rounded-lg text-[10px] font-black">
                          {calcularMargem(p.preco_custo, p.preco_venda).toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-2 py-4 text-center">
                        <div className="flex items-center justify-center gap-1" onClick={e => e.stopPropagation()}>
                          <button onClick={() => abrirForm(p)} className="p-2 text-white/40 hover:text-accent hover:bg-accent/10 rounded-xl transition-all" title="Editar Produto">
                            <Edit size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Fadedown de Linha Expansível */}
                    {isExpanded && (
                      <tr className="bg-bg-sidebar/20 border-b border-border/20">
                        <td colSpan={12} className="p-3 pl-14 animate-fade-in">
                          <div className="flex items-center flex-wrap gap-3 justify-start">
                            <span className="text-[10px] font-black uppercase tracking-wider text-white/40 shrink-0">
                              Tamanhos disponíveis (clique no tamanho para editar):
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {p.itens.map((item: any) => (
                                <button 
                                  key={item.id} 
                                  onClick={(e) => { 
                                    e.stopPropagation(); 
                                    abrirForm(item); 
                                  }}
                                  className="flex items-center gap-2 h-8 px-3 border border-accent/30 bg-accent/5 hover:bg-accent/15 text-accent rounded-lg shadow-sm hover:border-accent transition-all text-[11px] group"
                                  title={`SKU: ${item.sku} | Clique para editar esta variação`}
                                >
                                  <span className="text-white/50 group-hover:text-white/80 font-black uppercase transition-colors">Tam. {item.tamanho}</span>
                                  <div className="w-px h-3 bg-white/10 group-hover:bg-white/30"></div>
                                  <span className="font-black text-accent group-hover:text-white transition-colors">{item.estoque_atual} un</span>
                                </button>
                              ))}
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

      <ProdutoModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false)
          loadProdutos()
        }}
        onSave={salvar}
        initialData={editando}
        title={modalTitle}
      />
    </div>
  )
}
