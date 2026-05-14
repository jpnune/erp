import { useState, useMemo } from 'react'
import { invoke } from '@/utils/api'
import { formatarMoeda } from '@/utils/formatters'
import { Plus, Calculator, Trash2, Save, ShoppingCart, PackagePlus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ProdutoModal from '@/components/Modals/ProdutoModal'
import { useCotacaoStore } from '@/store/cotacaoStore'

export default function Cotacao() {
  const navigate = useNavigate()
  const { 
    itens, 
    freteGlobal, 
    outrasDespesas, 
    adicionarItem, 
    removerItem, 
    setFreteGlobal, 
    setOutrasDespesas,
    limparCotacao
  } = useCotacaoStore()
  
  // Estados para o fluxo de aprovação (locais à sessão de aprovação)
  const [modalIndex, setModalIndex] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  // Estado do formulário de novo item continua local (draft)
  const [novoItem, setNovoItem] = useState({
    nome: '',
    categoria: '',
    quantidade: 1,
    preco_base: '',
    frete_item: '',
    outros_item: '',
    margem_tipo: 'percent',
    margem_valor: ''
  })

  const totalPecas = useMemo(() => itens.reduce((acc, item) => acc + item.quantidade, 0), [itens])
  const valorTotalProdutos = useMemo(() => itens.reduce((acc, item) => acc + (item.quantidade * item.preco_base), 0), [itens])
  const despesasGlobais = freteGlobal + outrasDespesas

  const porcentagemRateio = useMemo(() => {
    if (valorTotalProdutos === 0) return 0
    return despesasGlobais / valorTotalProdutos
  }, [despesasGlobais, valorTotalProdutos])

  const adicionarNovoItem = () => {
    if (!novoItem.nome) {
      alert('Preencha o nome do produto.')
      return
    }

    adicionarItem({
      id: Math.random().toString(36).substring(2, 9),
      nome: novoItem.nome,
      categoria: novoItem.categoria,
      quantidade: Number(novoItem.quantidade) || 1,
      preco_base: parseFloat(novoItem.preco_base) || 0,
      frete_item: parseFloat(novoItem.frete_item) || 0,
      outros_item: parseFloat(novoItem.outros_item) || 0,
      margem_tipo: novoItem.margem_tipo as 'percent' | 'fixed',
      margem_valor: parseFloat(novoItem.margem_valor) || 0
    })
    
    // Resetar form draft
    setNovoItem({
      nome: '',
      categoria: '',
      quantidade: 1,
      preco_base: '',
      frete_item: '',
      outros_item: '',
      margem_tipo: 'percent',
      margem_valor: ''
    })
  }

  const aprovarCotacao = () => {
    if (itens.length === 0) {
      alert('Adicione pelo menos um item para aprovar a cotação.')
      return
    }
    setModalIndex(0)
    setModalOpen(true)
  }

  const proximoItem = async (dados: any) => {
    try {
      await invoke('produtos:criar', dados)
      
      if (modalIndex !== null && modalIndex < itens.length - 1) {
        setModalIndex(modalIndex + 1)
      } else {
        setModalOpen(false)
        setModalIndex(null)
        limparCotacao() // Limpa a cotação global após cadastrar tudo com sucesso
        alert('Todos os produtos foram cadastrados com sucesso!')
        navigate('/produtos')
      }
    } catch (err: any) {
      alert(`Erro ao cadastrar: ${err.message}`)
    }
  }

  const currentItemData = useMemo(() => {
    if (modalIndex === null || !itens[modalIndex]) return null
    const item = itens[modalIndex]
    const custoRateio = item.preco_base * porcentagemRateio
    const custoUnitario = item.preco_base + item.frete_item + item.outros_item + custoRateio
    const precoVenda = item.margem_tipo === 'percent' 
      ? custoUnitario + (custoUnitario * item.margem_valor / 100)
      : custoUnitario + item.margem_valor

    return {
      nome: item.nome,
      categoria: item.categoria,
      preco_custo: parseFloat(custoUnitario.toFixed(2)),
      preco_venda: parseFloat(precoVenda.toFixed(2)),
      estoque_atual: item.quantidade,
      sku: `SKU-${Date.now().toString(36).toUpperCase()}-${modalIndex}`
    }
  }, [modalIndex, itens, porcentagemRateio])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
            <Calculator size={24} className="text-accent-light" />
            Cotação de Compra
          </h1>
          <p className="text-text-secondary text-sm mt-1">Simule custos de frete e calcule preços de venda</p>
        </div>
      </div>

      {/* FRETE GLOBAL */}
      <div className="bg-bg-card border border-border rounded-xl p-6">
        <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2"><ShoppingCart size={20} className="text-accent-light" /> Despesas Globais da Compra (Rateio Proporcional)</h3>
        <p className="text-text-secondary text-xs mb-4">Estes valores serão divididos percentualmente de acordo com o preço base de cada produto.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">Valor do Frete Total (R$)</label>
            <input 
              type="number" 
              value={freteGlobal || ''} 
              onChange={e => setFreteGlobal(parseFloat(e.target.value) || 0)} 
              className="w-full h-11 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm" 
              placeholder="Ex: 50.00"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">Outras Despesas (R$)</label>
            <input 
              type="number" 
              value={outrasDespesas || ''} 
              onChange={e => setOutrasDespesas(parseFloat(e.target.value) || 0)} 
              className="w-full h-11 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm" 
              placeholder="Ex: 0.00"
            />
          </div>
          <div className="bg-bg-sidebar rounded-xl p-3 border border-border flex flex-col justify-center">
            <span className="text-xs text-text-muted">Valor Total Roupas (Base)</span>
            <span className="text-lg font-bold text-text-primary">{formatarMoeda(valorTotalProdutos)}</span>
          </div>
          <div className="bg-accent/10 rounded-xl p-3 border border-accent/20 flex flex-col justify-center">
            <span className="text-xs text-accent-light">Adicional por Peça (Rateio)</span>
            <span className="text-lg font-bold text-text-primary">+{(porcentagemRateio * 100).toFixed(2)}%</span>
          </div>
        </div>
      </div>

      {/* FORMULÁRIO DE ADICIONAR ITEM */}
      <div className="bg-bg-sidebar border border-accent/30 rounded-xl p-6">
        <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2"><PackagePlus size={20} className="text-accent" /> Adicionar Produto na Cotação</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-text-secondary mb-1">Produto (Nome)</label>
            <input type="text" value={novoItem.nome} onChange={e => setNovoItem({...novoItem, nome: e.target.value})} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" placeholder="Ex: Camiseta Básica" />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Quantidade</label>
            <input type="number" min="1" value={novoItem.quantidade} onChange={e => setNovoItem({...novoItem, quantidade: parseInt(e.target.value) || 1})} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Preço Peça (R$)</label>
            <input type="number" value={novoItem.preco_base} onChange={e => setNovoItem({...novoItem, preco_base: e.target.value})} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" placeholder="0.00" />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Outros Específico (R$)</label>
            <input type="number" value={novoItem.outros_item} onChange={e => setNovoItem({...novoItem, outros_item: e.target.value})} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" placeholder="0.00" title="Outras despesas apenas deste produto" />
          </div>

          <div className="lg:col-span-2 flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs font-medium text-text-secondary mb-1">Lucro Desejado</label>
              <div className="flex gap-1">
                <input type="number" value={novoItem.margem_valor} onChange={e => setNovoItem({...novoItem, margem_valor: e.target.value})} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" placeholder="Valor" />
                <select value={novoItem.margem_tipo} onChange={e => setNovoItem({...novoItem, margem_tipo: e.target.value as 'percent' | 'fixed'})} className="h-10 px-2 bg-bg-input border border-border rounded-lg text-text-secondary text-sm">
                  <option value="percent">%</option>
                  <option value="fixed">R$</option>
                </select>
              </div>
            </div>
          </div>
          
          <div className="lg:col-span-3 flex items-end justify-end">
            <button onClick={adicionarNovoItem} className="flex items-center gap-2 h-10 px-6 bg-accent hover:bg-accent-hover text-white rounded-lg text-sm font-medium transition-colors">
              <Plus size={16} /> Adicionar à Lista
            </button>
          </div>
        </div>
      </div>

      {/* TABELA DE RESULTADOS */}
      <div className="bg-bg-card border border-border rounded-xl overflow-hidden mt-6">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-bg-sidebar">
              <th className="text-left px-4 py-3 text-text-secondary font-medium w-1/5">Produto</th>
              <th className="text-center px-4 py-3 text-text-secondary font-medium">Qtd</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Preço Base</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Frete/Unid</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Custo Final</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Lucro</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Preço Venda</th>
              <th className="text-center px-4 py-3 text-text-secondary font-medium w-16">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {itens.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-text-muted"><Calculator size={32} className="mx-auto mb-2 opacity-30" />Adicione produtos no formulário acima</td></tr>
            ) : itens.map(item => {
              const custoRateio = item.preco_base * porcentagemRateio
              const custoUnitario = item.preco_base + item.frete_item + item.outros_item + custoRateio
              const precoVenda = item.margem_tipo === 'percent' 
                ? custoUnitario + (custoUnitario * item.margem_valor / 100)
                : custoUnitario + item.margem_valor
              const valorLucro = precoVenda - custoUnitario

              return (
                <tr key={item.id} className="hover:bg-bg-hover/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-text-primary">{item.nome}</p>
                    {item.outros_item > 0 && (
                      <p className="text-xs text-text-secondary mt-0.5">
                        Outros despesas: +{formatarMoeda(item.outros_item)}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">{item.quantidade}</td>
                  <td className="px-4 py-3 text-right font-medium text-text-primary">
                    {formatarMoeda(item.preco_base)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-warning/80">
                    +{formatarMoeda(custoRateio)}
                    <span className="text-[10px] block opacity-70">({(porcentagemRateio * 100).toFixed(2)}%)</span>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-warning">
                    {formatarMoeda(custoUnitario)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-text-secondary">
                    {formatarMoeda(valorLucro)}
                    {item.margem_tipo === 'percent' && <span className="text-xs ml-1 opacity-70">({item.margem_valor}%)</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-success">
                    {formatarMoeda(precoVenda)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => removerItem(item.id)} className="p-2 text-text-muted hover:text-error hover:bg-error/10 rounded-lg transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end pt-4">
        <button 
          onClick={aprovarCotacao}
          disabled={itens.length === 0}
          className="flex items-center gap-2 h-12 px-6 bg-success hover:bg-success-hover disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold transition-all"
        >
          <Save size={20} />
          Aprovar e Cadastrar Produtos
        </button>
      </div>

      <ProdutoModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setModalIndex(null)
        }}
        onSave={proximoItem}
        initialData={currentItemData}
        title={`Cadastrar Produto (${(modalIndex || 0) + 1} de ${itens.length})`}
        isQuotation
      />
    </div>
  )
}
