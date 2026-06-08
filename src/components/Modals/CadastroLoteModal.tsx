import { useState, useEffect } from 'react'
import { X, Save, Sparkles, Plus } from 'lucide-react'
import { invoke } from '@/utils/api'

interface ItemLote {
  id: string
  nome: string
  sku: string
  categoria: string
  cor: string
  tamanho: string
  marca: string
  publico: string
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

interface ComboSelectProps {
  value: string
  onChange: (val: string) => void
  onAddClick: () => void
  options: string[]
  placeholder: string
  className?: string
}

function ComboSelect({ value, onChange, onAddClick, options, placeholder, className = "w-40" }: ComboSelectProps) {
  return (
    <div className="flex items-center gap-2">
      <select
        className={`bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-accent outline-none cursor-pointer hover:bg-white/10 transition-all font-medium ${className}`}
        value={value}
        onChange={e => onChange(e.target.value)}
      >
        <option value="" className="bg-[#121212]">{placeholder}</option>
        {value && !options.includes(value) && (
          <option value={value} className="bg-[#121212]">{value}</option>
        )}
        {options.map(opt => (
          <option key={opt} value={opt} className="bg-[#121212]">{opt}</option>
        ))}
      </select>
      <button 
        type="button"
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
      Promise.all([
        invoke<any>('categorias:listar'),
        invoke<any>('marcas:listar'),
        invoke<any>('cores:listar'),
        invoke<any>('tamanhos:listar')
      ]).then(([cats, marcas, cores, tamanhos]) => {
        if (Array.isArray(cats)) {
          const list = cats.map(c => c.nome).filter(Boolean)
          setCategoriasExistentes(list.length > 0 ? list : ['Masculino', 'Feminino', 'Infantil', 'Acessórios'])
        }
        if (Array.isArray(marcas)) {
          setMarcasExistentes(marcas.map(m => m.nome).filter(Boolean))
        }
        if (Array.isArray(cores)) {
          const list = cores.map(c => c.nome).filter(Boolean)
          if (list.length > 0) setCoresExistentes(prev => Array.from(new Set([...prev, ...list])))
        }
        if (Array.isArray(tamanhos)) {
          const list = tamanhos.map(t => t.nome).filter(Boolean)
          if (list.length > 0) setTamanhosExistentes(prev => Array.from(new Set([...prev, ...list])))
        }
      }).catch((err) => {
        console.error('Erro ao carregar atributos no lote:', err)
        setCategoriasExistentes(['Masculino', 'Feminino', 'Infantil', 'Acessórios'])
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
          publico: item.publico || 'Adulto',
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
                <th className="px-6 py-2 text-[10px] font-black text-white/20 uppercase tracking-[0.2em] text-center">Público</th>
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
                    <ComboSelect 
                      value={item.categoria}
                      onChange={val => atualizarItem(item.id, 'categoria', val)}
                      options={categoriasExistentes}
                      placeholder="Categoria"
                      onAddClick={async () => {
                        const nova = prompt('Nova Categoria:')
                        if (nova) {
                          const trimNova = nova.trim()
                          if (trimNova) {
                            try {
                              const res = await invoke<any>('categorias:criar', { nome: trimNova })
                              if (res && res.sucesso === false) {
                                alert(res.erro || 'Erro ao cadastrar')
                                return
                              }
                              setCategoriasExistentes(prev => Array.from(new Set([...prev, trimNova])))
                              atualizarItem(item.id, 'categoria', trimNova)
                            } catch (e: any) {
                              alert(e.message || 'Erro ao cadastrar')
                            }
                          }
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4">
                    <ComboSelect 
                      value={item.marca}
                      onChange={val => atualizarItem(item.id, 'marca', val)}
                      options={marcasExistentes}
                      placeholder="Marca"
                      onAddClick={async () => {
                        const nova = prompt('Nova Marca:')
                        if (nova) {
                          const trimNova = nova.trim()
                          if (trimNova) {
                            try {
                              const res = await invoke<any>('marcas:criar', { nome: trimNova })
                              if (res && res.sucesso === false) {
                                alert(res.erro || 'Erro ao cadastrar')
                                return
                              }
                              setMarcasExistentes(prev => Array.from(new Set([...prev, trimNova])))
                              atualizarItem(item.id, 'marca', trimNova)
                            } catch (e: any) {
                              alert(e.message || 'Erro ao cadastrar')
                            }
                          }
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4">
                    <ComboSelect 
                      value={item.cor}
                      onChange={val => atualizarItem(item.id, 'cor', val)}
                      options={coresExistentes}
                      placeholder="Cor"
                      className="w-48 text-left"
                      onAddClick={async () => {
                        const nova = prompt('Nova Cor:')
                        if (nova) {
                          const trimNova = nova.trim()
                          if (trimNova) {
                            try {
                              const res = await invoke<any>('cores:criar', { nome: trimNova })
                              if (res && res.sucesso === false) {
                                alert(res.erro || 'Erro ao cadastrar')
                                return
                              }
                              setCoresExistentes(prev => Array.from(new Set([...prev, trimNova])))
                              atualizarItem(item.id, 'cor', trimNova)
                            } catch (e: any) {
                              alert(e.message || 'Erro ao cadastrar')
                            }
                          }
                        }
                      }}
                    />
                  </td>

                   <td className="px-6 py-4">
                    <ComboSelect 
                      value={item.tamanho}
                      onChange={val => atualizarItem(item.id, 'tamanho', val)}
                      options={tamanhosExistentes}
                      placeholder="Tamanho"
                      className="w-40 text-left"
                      onAddClick={async () => {
                        const nova = prompt('Nova Tamanho:')
                        if (nova) {
                          const trimNova = nova.trim()
                          if (trimNova) {
                            try {
                              const res = await invoke<any>('tamanhos:criar', { nome: trimNova })
                              if (res && res.sucesso === false) {
                                alert(res.erro || 'Erro ao cadastrar')
                                return
                              }
                              setTamanhosExistentes(prev => Array.from(new Set([...prev, trimNova])))
                              atualizarItem(item.id, 'tamanho', trimNova)
                            } catch (e: any) {
                              alert(e.message || 'Erro ao cadastrar')
                            }
                          }
                        }
                      }}
                    />
                  </td>

                  <td className="px-6 py-4 last:rounded-r-2xl text-center">
                    <select
                      className="bg-[#1a1a1a]/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-accent outline-none cursor-pointer hover:bg-white/10 transition-all font-medium w-36"
                      value={item.publico || 'Adulto'}
                      onChange={e => atualizarItem(item.id, 'publico', e.target.value)}
                    >
                      <option value="Adulto" className="bg-[#121212]">Adulto</option>
                      <option value="Infantil" className="bg-[#121212]">Infantil</option>
                      <option value="Geral" className="bg-[#121212]">Geral</option>
                    </select>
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
              disabled={loading || itens.some(i => !i.nome || !i.categoria || !i.marca || !i.cor || !i.tamanho || !i.publico)}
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
