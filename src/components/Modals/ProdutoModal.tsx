import { useState, useEffect } from 'react'
import { X, Save } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'
import type { Produto } from '@/types'

interface ProdutoModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (dados: any) => Promise<void>
  initialData?: Partial<Produto> | null
  title?: string
  isQuotation?: boolean
}

export default function ProdutoModal({ isOpen, onClose, onSave, initialData, title, isQuotation }: ProdutoModalProps) {
  const [form, setForm] = useState({
    sku: '',
    nome: '',
    categoria: '',
    cor: '',
    tamanho: '',
    marca: '',
    codigo_barras: '',
    preco_custo: '',
    preco_venda: '',
    estoque_atual: '',
    estoque_minimo: '5'
  })

  const [loading, setLoading] = useState(false)

  const [categoriasExistentes, setCategoriasExistentes] = useState<string[]>([])

  useEffect(() => {
    if (isOpen) {
      // Carregar categorias existentes para sugestão
      invoke<Produto[]>('produtos:listar').then(produtos => {
        const cats = Array.from(new Set(produtos.map(p => p.categoria).filter(Boolean)))
        setCategoriasExistentes(cats.slice(0, 8)) // Pega as 8 primeiras únicas
      }).catch(() => {})

      if (initialData) {
        setForm({
          sku: initialData.sku || '',
          nome: initialData.nome || '',
          categoria: initialData.categoria || '',
          cor: initialData.cor || '',
          tamanho: initialData.tamanho || '',
          marca: initialData.marca || '',
          codigo_barras: initialData.codigo_barras || '',
          preco_custo: String(initialData.preco_custo || ''),
          preco_venda: String(initialData.preco_venda || ''),
          estoque_atual: String(initialData.estoque_atual || '0'),
          estoque_minimo: String(initialData.estoque_minimo || '5')
        })
      } else {
        setForm({
          sku: `SKU-${Date.now().toString(36).toUpperCase()}`,
          nome: '',
          categoria: '',
          cor: '',
          tamanho: '',
          marca: '',
          codigo_barras: '',
          preco_custo: '',
          preco_venda: '',
          estoque_atual: '0',
          estoque_minimo: '5'
        })
      }
    }
  }, [isOpen, initialData])

  if (!isOpen) return null

  const handleSave = async () => {
    try {
      setLoading(true)
      const dados = {
        ...form,
        preco_custo: parseFloat(form.preco_custo) || 0,
        preco_venda: parseFloat(form.preco_venda) || 0,
        estoque_atual: parseInt(form.estoque_atual) || 0,
        estoque_minimo: parseInt(form.estoque_minimo) || 5,
        ativo: 1
      }
      await onSave(dados)
      onClose()
    } catch (err: any) {
      alert(`Erro ao salvar: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100]">
      <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-2xl animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-text-primary">{title || (initialData?.id ? 'Editar Produto' : 'Novo Produto')}</h3>
            {isQuotation && <p className="text-xs text-accent-light mt-1">Confirmando produto vindo da cotação</p>}
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors"><X size={20} /></button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-text-secondary mb-1">Nome do Produto *</label>
            <input
              type="text"
              value={form.nome}
              onChange={e => setForm(prev => ({ ...prev, nome: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm focus:border-accent outline-none"
              placeholder="Ex: Camiseta Estampada"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">SKU *</label>
            <input
              type="text"
              value={form.sku}
              onChange={e => setForm(prev => ({ ...prev, sku: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Código de Barras</label>
            <input
              type="text"
              value={form.codigo_barras}
              onChange={e => setForm(prev => ({ ...prev, codigo_barras: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Categoria</label>
            <input
              type="text"
              value={form.categoria}
              onChange={e => setForm(prev => ({ ...prev, categoria: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm focus:border-accent outline-none"
              placeholder="Ex: Masculino"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {Array.from(new Set([...categoriasExistentes, 'Masculino', 'Feminino', 'Infantil', 'Acessórios'])).map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, categoria: cat }))}
                  className={`px-2 py-1 text-[10px] rounded-md border transition-all ${
                    form.categoria === cat 
                    ? 'bg-accent border-accent text-white' 
                    : 'bg-bg-sidebar border-border text-text-muted hover:border-accent/50 hover:text-text-secondary'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Marca</label>
            <input
              type="text"
              value={form.marca}
              onChange={e => setForm(prev => ({ ...prev, marca: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm focus:border-accent outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Cor</label>
            <input
              type="text"
              value={form.cor}
              onChange={e => setForm(prev => ({ ...prev, cor: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm focus:border-accent outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Tamanho</label>
            <input
              type="text"
              value={form.tamanho}
              onChange={e => setForm(prev => ({ ...prev, tamanho: e.target.value }))}
              className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm focus:border-accent outline-none"
              placeholder="Ex: P, M, G, 42"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['P', 'M', 'G', 'GG', 'G1', 'Único'].map(tam => (
                <button
                  key={tam}
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, tamanho: tam }))}
                  className={`px-2 py-1 text-[10px] rounded-md border transition-all ${
                    form.tamanho === tam 
                    ? 'bg-accent border-accent text-white' 
                    : 'bg-bg-sidebar border-border text-text-muted hover:border-accent/50 hover:text-text-secondary'
                  }`}
                >
                  {tam}
                </button>
              ))}
              <div className="w-full flex flex-wrap gap-1.5 mt-1">
                {['36', '38', '40', '42', '44', '46'].map(tam => (
                  <button
                    key={tam}
                    type="button"
                    onClick={() => setForm(prev => ({ ...prev, tamanho: tam }))}
                    className={`px-2 py-1 text-[10px] rounded-md border transition-all ${
                      form.tamanho === tam 
                      ? 'bg-accent border-accent text-white' 
                      : 'bg-bg-sidebar border-border text-text-muted hover:border-accent/50 hover:text-text-secondary'
                    }`}
                  >
                    {tam}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3 bg-bg-sidebar rounded-xl border border-border space-y-3">
            <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Custo e Entrada</p>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Preço de Custo (R$)</label>
              <input
                type="number"
                value={form.preco_custo}
                onChange={e => setForm(prev => ({ ...prev, preco_custo: e.target.value }))}
                className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm font-bold text-warning"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Qtd em Estoque</label>
              <input
                type="number"
                value={form.estoque_atual}
                onChange={e => setForm(prev => ({ ...prev, estoque_atual: e.target.value }))}
                className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm"
              />
            </div>
          </div>

          <div className="p-3 bg-accent/5 rounded-xl border border-accent/20 space-y-3">
            <p className="text-[10px] font-bold text-accent uppercase tracking-wider">Venda e Lucro</p>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Preço de Venda (R$)</label>
              <input
                type="number"
                value={form.preco_venda}
                onChange={e => setForm(prev => ({ ...prev, preco_venda: e.target.value }))}
                className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm font-bold text-success"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Estoque Mínimo</label>
              <input
                type="number"
                value={form.estoque_minimo}
                onChange={e => setForm(prev => ({ ...prev, estoque_minimo: e.target.value }))}
                className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-8">
          <button
            onClick={onClose}
            className="flex-1 h-11 border border-border text-text-secondary rounded-xl hover:bg-bg-hover transition-colors text-sm font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={loading || !form.nome || !form.sku || !form.preco_venda}
            className="flex-1 h-11 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
          >
            {loading ? 'Salvando...' : (
              <>
                <Save size={18} />
                {initialData?.id ? 'Salvar Alterações' : 'Cadastrar Produto'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
