import { useState, useEffect } from 'react'
import { X, Save, Sparkles, Plus, ChevronDown } from 'lucide-react'

interface ItemLote {
  id: string
  nome: string
  sku: string
  categoria: string
  cor: string
  tamanho: string
  marca: string
  preco_custo: number
  preco_venda: number
  estoque_atual: number
  estoque_minimo: number
}

interface CadastroLoteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (itens: ItemLote[]) => Promise<void>
  itensIniciais: any[]
}

interface ComboInputProps {
  value: string
  onChange: (val: string) => void
  onAddClick: () => void
  options: string[]
  listId: string
  placeholder: string
  className?: string
}

function ComboInput({ value, onChange, onAddClick, options, listId, placeholder, className = "w-40" }: ComboInputProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative group/combo">
        <input 
          list={listId}
          className={`bg-white/5 border border-white/10 rounded-xl pl-3 pr-10 py-2 text-sm text-white focus:border-accent outline-none cursor-pointer hover:bg-white/10 transition-all font-medium ${className}`}
          value={value}
          placeholder={placeholder}
          onFocus={(e) => {
            const val = e.target.value
            e.target.value = ''
            e.target.setAttribute('data-old', val)
          }}
          onBlur={(e) => {
            if (!e.target.value) {
              onChange(e.target.getAttribute('data-old') || '')
            }
          }}
          onChange={e => {
            const novoValor = e.target.value
            onChange(novoValor)
            if (options.includes(novoValor)) {
              (e.target as HTMLInputElement).blur()
            }
          }}
        />
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none group-hover/combo:text-accent transition-colors" />
        <datalist id={listId}>
          {options.map(opt => <option key={opt} value={opt} />)}
        </datalist>
      </div>
      <button 
        onClick={onAddClick}
        className="p-2 text-white/30 hover:text-accent hover:bg-accent/10 border border-white/10 rounded-xl transition-all"
      >
        <Plus size={16} />
      </button>
    </div>
  )
}

export default function CadastroLoteModal({ isOpen, onClose, onConfirm, itensIniciais }: CadastroLoteModalProps) {
  const [itens, setItens] = useState<ItemLote[]>([])
  const [loading, setLoading] = useState(false)
  const [categoriasExistentes, setCategoriasExistentes] = useState<string[]>([])
  const [marcasExistentes, setMarcasExistentes] = useState<string[]>([])
  const [coresExistentes, setCoresExistentes] = useState<string[]>(['Preto', 'Branco', 'Azul', 'Vermelho', 'Verde', 'Rosa', 'Cinza', 'Bege'])
  const [tamanhosExistentes, setTamanhosExistentes] = useState<string[]>(['P', 'M', 'G', 'GG', 'XG', '36', '38', '40', '42', '44', 'Único'])

  useEffect(() => {
    if (isOpen) {
      import('@/utils/api').then(({ invoke }) => {
        invoke<any[]>('produtos:listar').then(produtos => {
          const cats = Array.from(new Set(produtos.map(p => p.categoria).filter(Boolean))) as string[]
          setCategoriasExistentes(cats.length > 0 ? cats : ['Masculino', 'Feminino', 'Infantil', 'Acessórios'])
          
          const marcas = Array.from(new Set(produtos.map(p => p.marca).filter(Boolean))) as string[]
          setMarcasExistentes(marcas)

          const cores = Array.from(new Set(produtos.map(p => p.cor).filter(Boolean))) as string[]
          if (cores.length > 0) setCoresExistentes(prev => Array.from(new Set([...prev, ...cores])))

          const tams = Array.from(new Set(produtos.map(p => p.tamanho).filter(Boolean))) as string[]
          if (tams.length > 0) setTamanhosExistentes(prev => Array.from(new Set([...prev, ...tams])))
        }).catch(() => {
          setCategoriasExistentes(['Masculino', 'Feminino', 'Infantil', 'Acessórios'])
        })
      })

      if (itensIniciais.length > 0) {
        const formatados = itensIniciais.map(item => ({
          id: item.id || Date.now().toString() + Math.random(),
          nome: item.nome || '',
          sku: '', 
          categoria: item.categoria || '',
          cor: item.cor || '',
          tamanho: item.tamanho || '',
          marca: item.marca || '',
          preco_custo: Number(Number(item.preco_custo).toFixed(2)) || 0,
          preco_venda: Number(Number(item.preco_venda).toFixed(2)) || 0,
          estoque_atual: Number(item.estoque_atual) || 0,
          estoque_minimo: 5
        }))
        setItens(formatados)
      }
    }
  }, [isOpen, itensIniciais])

  const atualizarItem = (id: string, campo: keyof ItemLote, valor: any) => {
    setItens(prev => prev.map(item => item.id === id ? { ...item, [campo]: valor } : item))
  }

  const handleConfirmar = async () => {
    setLoading(true)
    try {
      const itensCompletos = itens.map(item => {
        const catPrefix = (item.categoria || 'PRO').substring(0, 3).toUpperCase().padEnd(3, 'X')
        const namePrefix = (item.nome || 'SKU').substring(0, 3).toUpperCase().padEnd(3, 'X')
        const random = Math.floor(10000 + Math.random() * 90000)
        
        return {
          ...item,
          sku: `${catPrefix}-${namePrefix}-${random}`,
          codigo_barras: `${random}${Date.now().toString().slice(-8)}`,
          preco_custo: Number(item.preco_custo.toFixed(2)),
          preco_venda: Number(item.preco_venda.toFixed(2)),
          estoque_minimo: item.estoque_minimo || 5
        }
      })

      await onConfirm(itensCompletos as any)
      onClose()
    } catch (error) {
      console.error('Erro ao cadastrar lote:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-[#121212] border border-white/10 rounded-[32px] w-full max-w-[95vw] h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
        
        <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-accent/20 rounded-2xl">
              <Sparkles className="text-accent" size={28} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Revisão de Cadastro</h2>
              <p className="text-sm text-white/40">O SKU e o Código de Barras serão gerados automaticamente ao finalizar.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/40 hover:text-white">
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-8">
          <table className="w-full border-separate border-spacing-y-3">
            <thead>
              <tr className="text-left">
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">Produto</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">Categoria</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">Marca</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em] text-center">Cor</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em] text-center">Tamanho</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em] text-right">Custo</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em] text-right">Venda</th>
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em] text-center">Estoque</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => (
                <tr key={item.id} className="group bg-white/[0.03] hover:bg-white/[0.06] transition-all rounded-2xl">
                  <td className="px-6 py-4 first:rounded-l-2xl">
                    <input 
                      className="bg-transparent border-none text-base text-white font-bold outline-none w-full focus:text-accent transition-colors"
                      value={item.nome}
                      onChange={e => atualizarItem(item.id, 'nome', e.target.value)}
                    />
                  </td>

                  <td className="px-6 py-4">
                    <ComboInput 
                      value={item.categoria}
                      onChange={val => atualizarItem(item.id, 'categoria', val)}
                      options={categoriasExistentes}
                      listId={`cats-${item.id}`}
                      placeholder="Categoria"
                      onAddClick={() => {
                        const nova = prompt('Nova Categoria:')
                        if (nova) {
                          setCategoriasExistentes(prev => Array.from(new Set([...prev, nova])))
                          atualizarItem(item.id, 'categoria', nova)
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4">
                    <ComboInput 
                      value={item.marca}
                      onChange={val => atualizarItem(item.id, 'marca', val)}
                      options={marcasExistentes}
                      listId={`marcas-${item.id}`}
                      placeholder="Marca"
                      onAddClick={() => {
                        const nova = prompt('Nova Marca:')
                        if (nova) {
                          setMarcasExistentes(prev => Array.from(new Set([...prev, nova])))
                          atualizarItem(item.id, 'marca', nova)
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4">
                    <ComboInput 
                      value={item.cor}
                      onChange={val => atualizarItem(item.id, 'cor', val)}
                      options={coresExistentes}
                      listId={`cores-${item.id}`}
                      placeholder="Cor"
                      className="w-36 text-center"
                      onAddClick={() => {
                        const nova = prompt('Nova Cor:')
                        if (nova) {
                          setCoresExistentes(prev => Array.from(new Set([...prev, nova])))
                          atualizarItem(item.id, 'cor', nova)
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4">
                    <ComboInput 
                      value={item.tamanho}
                      onChange={val => atualizarItem(item.id, 'tamanho', val)}
                      options={tamanhosExistentes}
                      listId={`tams-${item.id}`}
                      placeholder="Tamanho"
                      className="w-32 text-center"
                      onAddClick={() => {
                        const nova = prompt('Nova Tamanho:')
                        if (nova) {
                          setTamanhosExistentes(prev => Array.from(new Set([...prev, nova])))
                          atualizarItem(item.id, 'tamanho', nova)
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <span className="text-[10px] font-black text-white/20">R$</span>
                      <input 
                        type="number" step="0.01"
                        className="bg-transparent border-none text-warning text-base font-black text-right outline-none w-20"
                        value={item.preco_custo}
                        onChange={e => atualizarItem(item.id, 'preco_custo', Number(e.target.value))}
                      />
                    </div>
                  </td>

                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <span className="text-[10px] font-black text-white/20">R$</span>
                      <input 
                        type="number" step="0.01"
                        className="bg-transparent border-none text-success text-base font-black text-right outline-none w-20"
                        value={item.preco_venda}
                        onChange={e => atualizarItem(item.id, 'preco_venda', Number(e.target.value))}
                      />
                    </div>
                  </td>

                  <td className="px-6 py-4 text-center last:rounded-r-2xl">
                    <input 
                      type="number"
                      className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white text-center w-16 font-bold"
                      value={item.estoque_atual}
                      onChange={e => atualizarItem(item.id, 'estoque_atual', Number(e.target.value))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-8 border-t border-white/5 bg-white/[0.02] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            <span className="text-sm text-white/40 font-medium">Revisando {itens.length} novos produtos</span>
          </div>
          <div className="flex gap-4">
            <button onClick={onClose} className="px-8 py-4 rounded-2xl border border-white/10 text-white/60 hover:bg-white/5 font-bold transition-all">Cancelar</button>
            <button 
              onClick={handleConfirmar}
              disabled={loading || itens.some(i => !i.nome || !i.categoria)}
              className="px-12 py-4 rounded-2xl bg-success hover:bg-success/90 disabled:opacity-30 text-[#1B5E20] font-black transition-all shadow-xl shadow-success/20 flex items-center gap-3"
            >
              {loading ? 'Cadastrando...' : <><Save size={20} /> Finalizar Cadastro do Lote</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
