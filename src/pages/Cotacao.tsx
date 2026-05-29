import { useState, useMemo } from 'react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import { formatarMoeda } from '@/utils/formatters'
import { Plus, Calculator, Trash2, ArrowUp, ArrowDown, ArrowUpDown, Settings2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCotacaoStore } from '@/store/cotacaoStore'
import { logger } from '@/utils/logger'
import CadastroLoteModal from '@/components/Modals/CadastroLoteModal'

type OrderBy = 'nome' | 'quantidade' | 'preco_base' | 'custo_total' | 'lucro' | 'venda_final'
type OrderDir = 'asc' | 'desc'

export default function Cotacao() {
  const navigate = useNavigate()
  const { 
    itens, 
    freteGlobal, 
    outrasDespesas, 
    limiteFreteBom, 
    limiteFreteMedio,
    adicionarItem, 
    removerItem, 
    atualizarItem,
    setFreteGlobal, 
    setOutrasDespesas,
    setLimiteFreteBom,
    setLimiteFreteMedio,
    limparCotacao 
  } = useCotacaoStore()

  const [novoItem, setNovoItem] = useState({
    nome: '',
    quantidade: 1,
    preco_base: '',
    frete_item: 0,
    outros_item: '',
    margem_tipo: 'percent' as 'percent' | 'fixed',
    margem_valor: ''
  })

  // Estados para Ordenação
  const [orderBy, setOrderBy] = useState<OrderBy>('nome')
  const [orderDir, setOrderDir] = useState<OrderDir>('asc')

  // Estado para controle de edição inline
  const [editando, setEditando] = useState<{id: string, campo: string} | null>(null)

  // Estados para o Fluxo de Cadastro em Lote
  const [isModalCadastroAberto, setIsModalCadastroAberto] = useState(false)
  const [itensParaCadastrar, setItensParaCadastrar] = useState<any[]>([])

  // Cálculos Globais
  const totalPecas = useMemo(() => itens.reduce((sum, i) => sum + i.quantidade, 0), [itens])
  const precoCustoTotal = useMemo(() => itens.reduce((sum, i) => sum + (Number(i.preco_base) * i.quantidade), 0), [itens])
  
  const porcentagemRateio = useMemo(() => {
    if (precoCustoTotal === 0) return 0
    return freteGlobal / precoCustoTotal
  }, [freteGlobal, precoCustoTotal])

  function handleOrder(col: OrderBy) {
    if (orderBy === col) {
      setOrderDir(orderDir === 'asc' ? 'desc' : 'asc')
    } else {
      setOrderBy(col)
      setOrderDir('asc')
    }
  }

  const adicionarNovoItem = () => {
    if (!novoItem.nome || !novoItem.preco_base) return
    
    adicionarItem({
      id: Date.now().toString(),
      nome: novoItem.nome,
      categoria: '',
      quantidade: novoItem.quantidade,
      preco_base: Number(novoItem.preco_base),
      frete_item: 0,
      outros_item: Number(novoItem.outros_item) || 0,
      margem_tipo: novoItem.margem_tipo,
      margem_valor: Number(novoItem.margem_valor) || 0
    })

    setNovoItem({
      nome: '',
      quantidade: 1,
      preco_base: '',
      frete_item: 0,
      outros_item: '',
      margem_tipo: 'percent',
      margem_valor: ''
    })
  }

  // Lógica de Ordenação dos Itens da Cotação
  const itensOrdenados = useMemo(() => {
    return [...itens].sort((a, b) => {
      const custoRateioA = a.preco_base * porcentagemRateio
      const custoUnitarioA = a.preco_base + a.frete_item + a.outros_item + custoRateioA
      const precoVendaA = a.margem_tipo === 'percent' 
        ? custoUnitarioA + (custoUnitarioA * a.margem_valor / 100)
        : custoUnitarioA + a.margem_valor
      const lucroA = precoVendaA - custoUnitarioA

      const custoRateioB = b.preco_base * porcentagemRateio
      const custoUnitarioB = b.preco_base + b.frete_item + b.outros_item + custoRateioB
      const precoVendaB = b.margem_tipo === 'percent' 
        ? custoUnitarioB + (custoUnitarioB * b.margem_valor / 100)
        : custoUnitarioB + b.margem_valor
      const lucroB = precoVendaB - custoUnitarioB

      let valA: any, valB: any

      if (orderBy === 'nome') { valA = a.nome; valB = b.nome }
      else if (orderBy === 'quantidade') { valA = a.quantidade; valB = b.quantidade }
      else if (orderBy === 'preco_base') { valA = a.preco_base; valB = b.preco_base }
      else if (orderBy === 'custo_total') { valA = custoUnitarioA; valB = custoUnitarioB }
      else if (orderBy === 'lucro') { valA = lucroA; valB = lucroB }
      else if (orderBy === 'venda_final') { valA = precoVendaA; valB = precoVendaB }

      if (valA < valB) return orderDir === 'asc' ? -1 : 1
      if (valA > valB) return orderDir === 'asc' ? 1 : -1
      return 0
    })
  }, [itens, orderBy, orderDir, porcentagemRateio])

  const iniciarCadastroEmLote = () => {
    const fila = itens.map(item => {
      const custoRateio = item.preco_base * porcentagemRateio
      const custoUnitario = item.preco_base + item.frete_item + item.outros_item + custoRateio
      const precoVenda = item.margem_tipo === 'percent' 
        ? custoUnitario + (custoUnitario * item.margem_valor / 100)
        : custoUnitario + item.margem_valor

      return {
        ...item,
        preco_custo: custoUnitario,
        preco_venda: precoVenda,
        estoque_atual: item.quantidade
      }
    })

    setItensParaCadastrar(fila)
    setIsModalCadastroAberto(true)
  }

  const handleConfirmarLote = async (itensFinalizados: any[]) => {
    try {
      for (const item of itensFinalizados) {
        await invoke('produtos:criar', { ...item, ativo: 1 })
      }
      toast.success('Todos os produtos foram cadastrados com sucesso!')
      limparCotacao(); navigate('/produtos')
    } catch (err) {
      logger.error('Cotacao', 'Erro ao cadastrar lote', err)
      toast.error('Erro ao processar o cadastro em lote.')
    }
  }

  const SortHeader = ({ col, label, align = 'left', className = '' }: { col: OrderBy, label: string, align?: 'left' | 'right' | 'center', className?: string }) => {
    const isSorted = orderBy === col
    
    return (
      <th 
        onClick={() => handleOrder(col)}
        className={`px-6 py-4 transition-all cursor-pointer select-none group border-b border-border hover:bg-white/5 ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} ${className}`}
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
      <CadastroLoteModal 
        isOpen={isModalCadastroAberto}
        onClose={() => setIsModalCadastroAberto(false)}
        onConfirm={handleConfirmarLote}
        itensIniciais={itensParaCadastrar}
      />

      {/* HEADER PRINCIPAL */}
      <div className="flex items-center justify-between bg-bg-card p-4 rounded-2xl border border-border">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-accent/10 rounded-xl">
            <Calculator className="text-accent" size={24} />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-black text-text-primary uppercase tracking-tight">Calculadora de Cotação</h1>
            <div className="flex gap-8 mt-2">
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Itens</span>
                <span className="text-xl font-black text-accent-light leading-none">{itens.length}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Peças</span>
                <span className="text-xl font-black text-accent-light leading-none">{totalPecas}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Total Geral</span>
                <span className="text-xl font-black text-success leading-none">{formatarMoeda(precoCustoTotal)}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={limparCotacao} className="h-10 px-5 border border-border text-text-secondary hover:bg-bg-hover rounded-xl text-xs font-bold uppercase transition-all">Limpar</button>
          <button onClick={iniciarCadastroEmLote} disabled={itens.length === 0} className="flex items-center gap-2 h-10 px-6 bg-success hover:bg-success/90 disabled:opacity-50 text-[#1B5E20] rounded-xl text-xs font-black uppercase transition-all shadow-lg shadow-success/20">
            <Plus size={16} /> Cadastrar Produtos
          </button>
        </div>
      </div>

      <div className="bg-bg-sidebar border border-accent/20 rounded-2xl p-6 shadow-xl">
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-5">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Nome do Produto</label>
            <input type="text" value={novoItem.nome} onChange={e => setNovoItem({...novoItem, nome: e.target.value})} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-medium focus:border-accent outline-none" placeholder="Ex: Blusa de Seda" />
          </div>
          <div className="col-span-4 lg:col-span-1">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Qtd</label>
            <input type="number" min="1" value={novoItem.quantidade} onChange={e => setNovoItem({...novoItem, quantidade: parseInt(e.target.value) || 1})} className="w-full h-11 px-2 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-bold text-center focus:border-accent outline-none" />
          </div>
          <div className="col-span-8 lg:col-span-2">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Preço na NF (R$)</label>
            <input type="number" value={novoItem.preco_base} onChange={e => setNovoItem({...novoItem, preco_base: e.target.value})} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-bold focus:border-accent outline-none" placeholder="0.00" />
          </div>
          <div className="col-span-12 lg:col-span-4">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Lucro Desejado</label>
            <div className="flex gap-2">
              <input type="number" value={novoItem.margem_valor} onChange={e => setNovoItem({...novoItem, margem_valor: e.target.value})} className="flex-1 h-11 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-bold focus:border-accent outline-none" placeholder="0" />
              <select value={novoItem.margem_tipo} onChange={e => setNovoItem({...novoItem, margem_tipo: e.target.value as 'percent' | 'fixed'})} className="w-24 h-11 px-3 bg-bg-input border border-border rounded-xl text-text-secondary text-xs font-bold uppercase cursor-pointer">
                <option value="percent">%</option>
                <option value="fixed">R$</option>
              </select>
            </div>
          </div>

          <div className="col-span-12 border-t border-border/50 my-2"></div>

          <div className="col-span-12 lg:col-span-3">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Frete Total (R$)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-accent font-bold text-xs">R$</span>
              <input type="number" value={freteGlobal || ''} onChange={e => setFreteGlobal(Number(e.target.value))} className="w-full h-11 pl-9 pr-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-black focus:border-accent outline-none" />
            </div>
          </div>
          <div className="col-span-12 lg:col-span-3">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Outras Taxas (R$)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-warning font-bold text-xs">R$</span>
              <input type="number" value={outrasDespesas || ''} onChange={e => setOutrasDespesas(Number(e.target.value))} className="w-full h-11 pl-9 pr-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-black focus:border-warning outline-none" />
            </div>
          </div>
          <div className="col-span-12 lg:col-span-4 flex items-center gap-6">
             <div>
               <span className="text-[10px] font-bold text-text-muted uppercase flex items-center gap-1 mb-1.5"><Settings2 size={10} /> Semáforo de Frete</span>
               <div className="flex gap-2">
                 <div className="flex items-center gap-1 bg-success/10 px-2 py-1 rounded-lg border border-success/20">
                   <span className="text-[9px] font-bold text-success uppercase">Bom:</span>
                   <input type="number" value={limiteFreteBom} onChange={e => setLimiteFreteBom(Number(e.target.value))} className="w-8 bg-transparent text-success text-[10px] font-black outline-none" />
                 </div>
                 <div className="flex items-center gap-1 bg-warning/10 px-2 py-1 rounded-lg border border-warning/20">
                   <span className="text-[9px] font-bold text-warning uppercase">Médio:</span>
                   <input type="number" value={limiteFreteMedio} onChange={e => setLimiteFreteMedio(Number(e.target.value))} className="w-8 bg-transparent text-warning text-[10px] font-black outline-none" />
                 </div>
               </div>
             </div>
             <div className="border-l border-border pl-6 h-10 flex flex-col justify-center">
               <span className="text-[10px] font-bold text-text-muted uppercase block leading-none mb-1">Impacto</span>
               <span className={`text-xl font-black leading-none ${ (porcentagemRateio * 100) <= limiteFreteBom ? 'text-success' : (porcentagemRateio * 100) <= limiteFreteMedio ? 'text-warning' : 'text-danger' }`}>
                 {(porcentagemRateio * 100).toFixed(2)}%
               </span>
             </div>
          </div>
          <div className="col-span-12 lg:col-span-2 flex items-end">
            <button onClick={adicionarNovoItem} className="w-full h-11 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all shadow-md shadow-accent/10 flex items-center justify-center gap-2">
              <Plus size={18} /> Adicionar
            </button>
          </div>
        </div>
      </div>

      {/* TABELA LIMPA COM ÍCONES SEMPRE VISÍVEIS */}
      <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1 min-h-[400px]">
        <div className="overflow-auto max-h-[calc(100vh-440px)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-sidebar/80 sticky top-0 z-10">
                <SortHeader col="nome" label="Produto" />
                <SortHeader col="quantidade" label="Qtd" align="center" className="w-24" />
                <SortHeader col="preco_base" label="Preço NF" align="right" className="w-32" />
                <th className="text-right px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest w-32">Rateio</th>
                <SortHeader col="custo_total" label="Custo Un." align="right" className="w-32" />
                <th className="text-center px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest w-24">Margem</th>
                <SortHeader col="lucro" label="Lucro R$" align="right" className="w-32" />
                <SortHeader col="venda_final" label="Venda Final" align="right" className="w-40 text-success" />
                <th className="text-center px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest w-16">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {itensOrdenados.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-32 text-text-muted">
                    <div className="flex flex-col items-center gap-4 opacity-20">
                      <Calculator size={64} />
                      <p className="text-xl font-black uppercase">Calculadora Vazia</p>
                    </div>
                  </td>
                </tr>
              ) : itensOrdenados.map(item => {
                const custoRateio = item.preco_base * porcentagemRateio
                const custoUnitario = item.preco_base + item.frete_item + item.outros_item + custoRateio
                const precoVenda = item.margem_tipo === 'percent' 
                  ? custoUnitario + (custoUnitario * item.margem_valor / 100)
                  : custoUnitario + item.margem_valor
                const valorLucro = precoVenda - custoUnitario
                
                const pctFrete = porcentagemRateio * 100
                let corFrete = 'text-danger'
                if (pctFrete <= limiteFreteBom) corFrete = 'text-success'
                else if (pctFrete <= limiteFreteMedio) corFrete = 'text-warning'

                return (
                  <tr key={item.id} className="hover:bg-white/10 border-y border-transparent hover:border-white/5 transition-all group cursor-default">
                    <td className="px-6 py-4" onDoubleClick={() => setEditando({id: item.id, campo: 'nome'})}>
                      {editando?.id === item.id && editando.campo === 'nome' ? (
                        <input autoFocus onFocus={e => e.target.select()} className="bg-bg-input border border-accent rounded px-2 py-1 w-full text-sm font-bold outline-none text-text-primary" value={item.nome} onBlur={() => setEditando(null)} onKeyDown={e => e.key === 'Enter' && setEditando(null)} onChange={e => atualizarItem(item.id, { nome: e.target.value })} />
                      ) : (
                        <p className="font-bold text-text-primary text-sm cursor-pointer hover:text-accent transition-colors">{item.nome}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center" onDoubleClick={() => setEditando({id: item.id, campo: 'qtd'})}>
                      {editando?.id === item.id && editando.campo === 'qtd' ? (
                        <input type="number" autoFocus onFocus={e => e.target.select()} className="bg-bg-input border border-accent rounded px-1 py-1 w-16 text-center text-sm font-bold outline-none text-text-primary" value={item.quantidade} onBlur={() => setEditando(null)} onKeyDown={e => e.key === 'Enter' && setEditando(null)} onChange={e => atualizarItem(item.id, { quantidade: parseInt(e.target.value) || 0 })} />
                      ) : (
                        <span className="text-text-secondary font-bold cursor-pointer hover:text-accent text-sm">{item.quantidade}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right" onDoubleClick={() => setEditando({id: item.id, campo: 'preco'})}>
                      {editando?.id === item.id && editando.campo === 'preco' ? (
                        <input type="number" autoFocus onFocus={e => e.target.select()} className="bg-bg-input border border-accent rounded px-2 py-1 w-24 text-right text-sm font-bold outline-none text-text-primary" value={item.preco_base} onBlur={() => setEditando(null)} onKeyDown={e => e.key === 'Enter' && setEditando(null)} onChange={e => atualizarItem(item.id, { preco_base: parseFloat(e.target.value) || 0 })} />
                      ) : (
                        <span className="font-medium text-text-primary text-sm cursor-pointer hover:text-accent">{formatarMoeda(item.preco_base)}</span>
                      )}
                    </td>
                    <td className={`px-6 py-4 text-right font-black text-sm ${corFrete}`}>+{formatarMoeda(custoRateio)}</td>
                    <td className="px-6 py-4 text-right font-black text-text-primary text-sm">{formatarMoeda(custoUnitario)}</td>
                    <td className="px-6 py-4 text-center" onDoubleClick={() => setEditando({id: item.id, campo: 'margem'})}>
                      {editando?.id === item.id && editando.campo === 'margem' ? (
                        <div className="flex items-center justify-center gap-1">
                          <input 
                            type="number" 
                            autoFocus 
                            onFocus={e => e.target.select()}
                            className="bg-bg-input border border-accent rounded px-1 py-1 w-20 text-center text-xs font-bold outline-none text-text-primary" 
                            value={Number((item.margem_tipo === 'percent' ? item.margem_valor : custoUnitario > 0 ? (item.margem_valor / custoUnitario) * 100 : 0).toFixed(1))} 
                            onBlur={() => setEditando(null)} 
                            onKeyDown={e => e.key === 'Enter' && setEditando(null)} 
                            onChange={e => atualizarItem(item.id, { margem_tipo: 'percent', margem_valor: parseFloat(e.target.value) || 0 })} 
                          />
                          <span className="text-[10px] font-bold text-accent">%</span>
                        </div>
                      ) : (
                        <span className="text-xs font-black text-text-primary cursor-pointer hover:text-accent">
                          {Number((item.margem_tipo === 'percent' ? item.margem_valor : custoUnitario > 0 ? (item.margem_valor / custoUnitario) * 100 : 0).toFixed(1))}%
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right" onDoubleClick={() => setEditando({id: item.id, campo: 'lucro'})}>
                      {editando?.id === item.id && editando.campo === 'lucro' ? (
                        <div className="flex items-center justify-end gap-1">
                          <span className="text-[10px] font-bold text-accent">R$</span>
                          <input 
                            type="number" 
                            autoFocus 
                            onFocus={e => e.target.select()}
                            className="bg-bg-input border border-accent rounded px-2 py-1 w-24 text-right text-xs font-bold outline-none text-text-primary" 
                            value={Number(valorLucro.toFixed(2))} 
                            onBlur={() => setEditando(null)} 
                            onKeyDown={e => e.key === 'Enter' && setEditando(null)} 
                            onChange={e => atualizarItem(item.id, { margem_tipo: 'fixed', margem_valor: parseFloat(e.target.value) || 0 })} 
                          />
                        </div>
                      ) : (
                        <span className="font-bold text-text-secondary text-sm cursor-pointer hover:text-accent">
                          {formatarMoeda(valorLucro)}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-black text-success text-base">{formatarMoeda(precoVenda)}</td>
                    <td className="px-6 py-4 text-center">
                      {/* Ícone de remoção sempre visível */}
                      <button onClick={() => removerItem(item.id)} className="p-2 text-white/30 hover:text-danger hover:bg-danger/10 rounded-xl transition-all"><Trash2 size={18} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
