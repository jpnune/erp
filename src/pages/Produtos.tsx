import { useState, useEffect } from 'react'
import { invoke } from '@/utils/api'
import { formatarMoeda, calcularMargem } from '@/utils/formatters'
import type { Produto } from '@/types'
import { Plus, Search, Package, Edit } from 'lucide-react'
import ProdutoModal from '@/components/Modals/ProdutoModal'

export default function Produtos() {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [termo, setTermo] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<Produto | null>(null)

  useEffect(() => { loadProdutos() }, [])

  async function loadProdutos() {
    const res = await invoke<Produto[]>('produtos:listar', { ativo: true })
    setProdutos(res || [])
  }

  function abrirForm(prod?: Produto) {
    setEditando(prod || null)
    setModalOpen(true)
  }

  async function salvar(dados: any) {
    if (editando) {
      await invoke('produtos:atualizar', { id: editando.id, dados })
    } else {
      await invoke('produtos:criar', dados)
    }
    loadProdutos()
  }

  const filtrados = produtos.filter(p => !termo || p.nome.toLowerCase().includes(termo.toLowerCase()) || p.sku.toLowerCase().includes(termo.toLowerCase()))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Produtos</h1>
          <p className="text-text-secondary text-sm mt-1">{produtos.length} produtos cadastrados</p>
        </div>
        <button onClick={() => abrirForm()} className="flex items-center gap-2 h-10 px-4 bg-accent hover:bg-accent-hover text-white rounded-xl text-sm font-medium transition-colors">
          <Plus size={16} /> Novo Produto
        </button>
      </div>

      <div className="relative">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
        <input value={termo} onChange={e => setTermo(e.target.value)} placeholder="Buscar por nome ou SKU..." className="w-full h-11 pl-11 pr-4 bg-bg-input border border-border rounded-xl text-text-primary text-sm" />
      </div>

      <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-bg-sidebar">
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Produto</th>
              <th className="text-left px-4 py-3 text-text-secondary font-medium">SKU</th>
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Categoria</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Custo</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Venda</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Margem</th>
              <th className="text-center px-4 py-3 text-text-secondary font-medium">Estoque</th>
              <th className="text-center px-4 py-3 text-text-secondary font-medium">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {filtrados.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-text-muted"><Package size={32} className="mx-auto mb-2 opacity-30" />Nenhum produto encontrado</td></tr>
            ) : filtrados.map(p => (
              <tr key={p.id} className="hover:bg-bg-hover/50 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-medium text-text-primary">{p.nome}</p>
                  {(p.cor || p.tamanho) && <p className="text-xs text-text-muted">{[p.cor, p.tamanho].filter(Boolean).join(' • ')}</p>}
                </td>
                <td className="px-4 py-3 text-text-secondary font-mono text-xs">{p.sku}</td>
                <td className="px-4 py-3 text-text-secondary">{p.categoria || '—'}</td>
                <td className="px-4 py-3 text-right text-text-secondary">{formatarMoeda(p.preco_custo)}</td>
                <td className="px-4 py-3 text-right text-text-primary font-medium">{formatarMoeda(p.preco_venda)}</td>
                <td className="px-4 py-3 text-right"><span className="text-success">{calcularMargem(p.preco_custo, p.preco_venda).toFixed(0)}%</span></td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${p.estoque_atual <= p.estoque_minimo ? 'bg-danger-bg text-danger' : 'bg-success-bg text-success'}`}>
                    {p.estoque_atual}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <button onClick={() => abrirForm(p)} className="text-text-muted hover:text-accent-light transition-colors"><Edit size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ProdutoModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={salvar}
        initialData={editando}
      />
    </div>
  )
}
