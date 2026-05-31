import { useState, useEffect, useRef } from 'react'
import { X, Edit2, Trash2, Plus, Check, Folder, Tag, Palette, Ruler, AlertCircle } from 'lucide-react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'

interface GerenciadorAtributosModalProps {
  isOpen: boolean
  onClose: () => void
  initialTab?: 'Categoria' | 'Marca' | 'Cor' | 'Tamanho'
  onRefreshAttributes?: () => void
}

type TabType = 'Categoria' | 'Marca' | 'Cor' | 'Tamanho'

export default function GerenciadorAtributosModal({
  isOpen,
  onClose,
  initialTab = 'Categoria',
  onRefreshAttributes
}: GerenciadorAtributosModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab)
  const [items, setItems] = useState<{ id: number; nome: string }[]>([])
  const [loading, setLoading] = useState(false)
  
  // Novo item a ser adicionado
  const [novoNome, setNovoNome] = useState('')
  
  // Item em edição
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingNome, setEditingNome] = useState('')

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId !== null) {
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus()
          // Cursor no final do texto
          const val = inputRef.current.value
          inputRef.current.value = ''
          inputRef.current.value = val
        }
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [editingId])

  const getIpcPrefix = (tab: TabType) => {
    switch (tab) {
      case 'Categoria': return 'categorias'
      case 'Marca': return 'marcas'
      case 'Cor': return 'cores'
      case 'Tamanho': return 'tamanhos'
    }
  }

  const carregarItens = async (tab: TabType) => {
    setLoading(true)
    try {
      const prefix = getIpcPrefix(tab)
      const res = await invoke<any>(`${prefix}:listar`)
      if (Array.isArray(res)) {
        setItems(res)
      }
    } catch (err: any) {
      toast.error('Erro ao carregar atributos: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab)
      carregarItens(initialTab)
    }
  }, [isOpen, initialTab])

  useEffect(() => {
    if (isOpen) {
      carregarItens(activeTab)
      setNovoNome('')
      setEditingId(null)
    }
  }, [activeTab])

  if (!isOpen) return null

  const handleCriar = async () => {
    if (!novoNome.trim()) {
      toast.error('O nome não pode estar vazio.')
      return
    }
    try {
      const prefix = getIpcPrefix(activeTab)
      const res = await invoke<any>(`${prefix}:criar`, { nome: novoNome.trim() })
      if (res.sucesso) {
        toast.success(`${activeTab} criada com sucesso!`)
        setNovoNome('')
        carregarItens(activeTab)
        if (onRefreshAttributes) onRefreshAttributes()
      } else {
        toast.error(res.erro || `Erro ao criar ${activeTab.toLowerCase()}.`)
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro de rede.')
    }
  }

  const handleSalvarEdicao = async (id: number) => {
    if (!editingNome.trim()) {
      toast.error('O nome não pode estar vazio.')
      return
    }
    try {
      const prefix = getIpcPrefix(activeTab)
      const res = await invoke<any>(`${prefix}:atualizar`, { id, nome: editingNome.trim() })
      if (res.sucesso) {
        toast.success(`${activeTab} atualizada com sucesso!`)
        setEditingId(null)
        carregarItens(activeTab)
        if (onRefreshAttributes) onRefreshAttributes()
      } else {
        toast.error(res.erro || `Erro ao atualizar ${activeTab.toLowerCase()}.`)
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro de rede.')
    }
  }

  const handleDeletar = async (id: number, nome: string) => {
    if (!confirm(`Tem certeza de que deseja excluir a ${activeTab.toLowerCase()} "${nome}"?`)) {
      return
    }
    try {
      const prefix = getIpcPrefix(activeTab)
      const res = await invoke<any>(`${prefix}:deletar`, { id })
      if (res.sucesso) {
        toast.success(`${activeTab} excluída com sucesso!`)
        carregarItens(activeTab)
        if (onRefreshAttributes) onRefreshAttributes()
      } else {
        toast.error(res.erro || `Erro ao excluir ${activeTab.toLowerCase()}.`)
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro de rede.')
    }
  }

  const tabsConfig = [
    { type: 'Categoria' as TabType, label: 'Categorias', icon: Folder, color: 'text-accent-light' },
    { type: 'Marca' as TabType, label: 'Marcas', icon: Tag, color: 'text-accent-light' },
    { type: 'Cor' as TabType, label: 'Cores', icon: Palette, color: 'text-accent-light' },
    { type: 'Tamanho' as TabType, label: 'Tamanhos', icon: Ruler, color: 'text-accent-light' }
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-all transform duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-bg-sidebar">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-accent/10 rounded-xl text-accent border border-accent/20">
              <Folder size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-text-primary uppercase tracking-tight">Gerenciador de Atributos</h3>
              <p className="text-[10px] text-text-muted font-semibold uppercase mt-0.5">Controle dinâmico das propriedades de produtos</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1 text-text-muted hover:text-text-primary hover:bg-bg-hover rounded-xl transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="grid grid-cols-4 gap-1 p-2 bg-bg-primary/40 border-b border-border">
          {tabsConfig.map(tab => {
            const Icon = tab.icon
            const isSelected = activeTab === tab.type
            return (
              <button
                key={tab.type}
                onClick={() => setActiveTab(tab.type)}
                className={`flex flex-col md:flex-row items-center justify-center gap-2 py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                  isSelected 
                    ? 'bg-accent text-[#FFFFFF] shadow-md shadow-accent/15 scale-[1.02]' 
                    : 'text-text-muted hover:text-text-primary hover:bg-bg-hover/50'
                }`}
              >
                <Icon size={14} className={isSelected ? 'text-[#FFFFFF]' : tab.color} />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          
          {/* Quick Add Form */}
          <div className="p-4 bg-bg-sidebar rounded-xl border border-border space-y-3">
            <h4 className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Adicionar {activeTab}</h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={novoNome}
                onChange={e => setNovoNome(e.target.value)}
                placeholder={`Ex: Nova ${activeTab.toLowerCase()}`}
                className="flex-1 h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-semibold focus:border-accent outline-none"
                onKeyDown={e => e.key === 'Enter' && handleCriar()}
              />
              <button
                onClick={handleCriar}
                className="px-4 h-10 bg-accent text-[#FFFFFF] hover:bg-accent-hover transition-all rounded-xl flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider"
              >
                <Plus size={14} />
                <span>Adicionar</span>
              </button>
            </div>
          </div>

          {/* List of attributes */}
          <div className="space-y-2.5">
            <div className="flex justify-between items-center px-1">
              <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">
                Listagem de {activeTab}s ({items.length})
              </span>
              {loading && <span className="text-[10px] text-accent animate-pulse font-bold">Carregando...</span>}
            </div>

            {items.length === 0 && !loading ? (
              <div className="flex flex-col items-center justify-center p-8 bg-bg-sidebar/50 border border-dashed border-border rounded-2xl text-center">
                <AlertCircle size={20} className="text-text-muted mb-1.5" />
                <p className="text-xs font-bold text-text-muted">Nenhum registro encontrado</p>
                <p className="text-[10px] text-text-muted mt-0.5">Crie um atributo acima para começar.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {items.map(item => {
                  const isEditing = editingId === item.id

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between p-3 px-4 rounded-xl border transition-all ${
                        isEditing 
                          ? 'bg-bg-input border-accent shadow-md shadow-accent/5' 
                          : 'bg-bg-input border-border hover:border-border-light'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1 mr-2">
                          <input
                            ref={inputRef}
                            type="text"
                            value={editingNome}
                            onChange={e => setEditingNome(e.target.value)}
                            className="w-full h-8 px-2.5 bg-bg-input border border-accent rounded-lg text-text-primary text-xs font-semibold focus:outline-none"
                            onKeyDown={e => e.key === 'Enter' && handleSalvarEdicao(item.id)}
                          />
                          <button
                            onClick={() => handleSalvarEdicao(item.id)}
                            className="p-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white rounded-lg transition-all"
                            title="Salvar"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-all"
                            title="Cancelar"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-accent rounded-full"></span>
                            <span className="text-xs font-bold text-text-primary">{item.nome}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setEditingId(item.id)
                                setEditingNome(item.nome)
                              }}
                              className="p-1 bg-bg-sidebar hover:bg-bg-hover text-text-secondary rounded-lg border border-border transition-all"
                              title="Editar"
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              onClick={() => handleDeletar(item.id, item.nome)}
                              className="p-1 bg-bg-sidebar hover:bg-red-500/15 text-red-400 rounded-lg border border-border hover:border-red-500/20 transition-all"
                              title="Deletar"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-border bg-bg-sidebar flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-bg-primary hover:bg-bg-hover text-text-primary rounded-xl text-xs font-bold transition-all border border-border"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  )
}
