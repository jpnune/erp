import { useState, useEffect } from 'react'
import { X, Save, Calculator, Trash2, AlertTriangle, Package, Tag, Sliders, Plus } from 'lucide-react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import type { Produto } from '@/types'
import { useNavigate } from 'react-router-dom'
import GerenciadorAtributosModal from './GerenciadorAtributosModal'


interface ProdutoModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (dados: any) => Promise<void>
  initialData?: Partial<Produto> | null
  title?: string
  isQuotation?: boolean
}

const formatarValorFinanceiro = (val: any): string => {
  if (val === undefined || val === null || val === '') return ''
  const n = typeof val === 'number' ? val : parseFloat(val)
  if (isNaN(n)) return ''
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const parseFinanceiro = (valor: string): number => {
  if (!valor) return 0
  const apenasDigitos = valor.replace(/\D/g, '')
  if (!apenasDigitos) return 0
  return parseInt(apenasDigitos, 10) / 100
}

export default function ProdutoModal({ isOpen, onClose, onSave, initialData, title, isQuotation }: ProdutoModalProps) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    sku: '',
    nome: '',
    categoria: '',
    cor: '',
    tamanho: '',
    marca: '',
    publico: '',
    codigo_barras: '',
    preco_custo: '',
    preco_venda: '',
    estoque_atual: '',
    estoque_minimo: '5',
    estoque_alerta: '10'
  })

  const isFormValido = () => {
    if (!form.nome.trim()) return false
    if (!form.categoria) return false
    if (!form.marca) return false
    if (!form.publico) return false
    if (!form.cor) return false
    
    if (selectedSizes.length === 0) {
      if (!form.tamanho) return false
      if (form.estoque_atual === '') return false
    }

    if (form.preco_custo === '') return false
    if (form.preco_venda === '') return false
    if (form.estoque_minimo === '') return false
    if (form.estoque_alerta === '') return false

    return true
  }

  const handleFinanceiroChange = (campo: 'preco_custo' | 'preco_venda', valor: string) => {
    const apenasDigitos = valor.replace(/\D/g, '')
    if (!apenasDigitos) {
      setForm(prev => ({ ...prev, [campo]: '' }))
      return
    }
    const centavos = parseInt(apenasDigitos, 10)
    const valorReal = centavos / 100
    const valorFormatado = valorReal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    setForm(prev => ({ ...prev, [campo]: valorFormatado }))
  }

  const [loading, setLoading] = useState(false)
  
  // Estado para múltiplos tamanhos selecionados e suas quantidades temporárias
  const [selectedSizes, setSelectedSizes] = useState<{ id?: number; tamanho: string; estoque: number }[]>([])
  const [originalSizes, setOriginalSizes] = useState<Produto[]>([])

  const loadVariacoesGrupo = async (nome: string, cor: string) => {
    try {
      const res = await invoke<Produto[]>('produtos:listar', { ativo: 1 })
      const variacoes = (res || []).filter(p => 
        p.nome.toLowerCase().trim() === nome.toLowerCase().trim() && 
        (p.cor || '').toLowerCase().trim() === (cor || '').toLowerCase().trim()
      )
      const grade = variacoes.map(p => ({
        id: p.id,
        tamanho: p.tamanho || '',
        estoque: p.estoque_atual
      }))
      setSelectedSizes(grade)
      setOriginalSizes(variacoes)
    } catch (e) {
      console.error(e)
    }
  }

  const addSize = () => {
    const sizeName = form.tamanho
    if (!sizeName) {
      toast.error('Selecione um tamanho primeiro')
      return
    }
    if (selectedSizes.some(s => s.tamanho === sizeName)) {
      toast.error('Este tamanho já foi adicionado')
      return
    }
    setSelectedSizes(prev => [...prev, { tamanho: sizeName, estoque: 0 }])
  }
  
  // Atributos dinâmicos persistidos no banco
  const [categorias, setCategorias] = useState<{ id: number; nome: string }[]>([])
  const [marcas, setMarcas] = useState<{ id: number; nome: string }[]>([])
  const [cores, setCores] = useState<{ id: number; nome: string }[]>([])
  const [tamanhos, setTamanhos] = useState<{ id: number; nome: string }[]>([])

  // Estado do sub-modal de cadastro rápido
  const [modalAtributo, setModalAtributo] = useState<{
    aberto: boolean
    tipo: 'Categoria' | 'Marca' | 'Cor' | 'Tamanho' | ''
    value?: string // Use custom signature safely
    valor: string
    erro: string
  }>({ aberto: false, tipo: '', valor: '', erro: '' })

  // Estado do gerenciador de atributos dinâmicos completo
  const [gerenciadorAberto, setGerenciadorAberto] = useState(false)
  const [gerenciadorAbaInicial, setGerenciadorAbaInicial] = useState<'Categoria' | 'Marca' | 'Cor' | 'Tamanho'>('Categoria')


  const carregarAtributos = async () => {
    try {
      const [cats, mrcs, crs, tams] = await Promise.all([
        invoke<any>('categorias:listar'),
        invoke<any>('marcas:listar'),
        invoke<any>('cores:listar'),
        invoke<any>('tamanhos:listar')
      ])
      if (Array.isArray(cats)) setCategorias(cats)
      if (Array.isArray(mrcs)) setMarcas(mrcs)
      if (Array.isArray(crs)) setCores(crs)
      if (Array.isArray(tams)) setTamanhos(tams)
    } catch (e) {
      console.error('Erro ao carregar atributos:', e)
    }
  }
  
  // Estados para Exclusão Segura
  const [exibindoExcluir, setExibindoExcluir] = useState(false)
  const [confirmacaoNome, setConfirmacaoNome] = useState('')
  const [confirmacaoQtd, setConfirmacaoQtd] = useState('')

  const estoqueAtual = selectedSizes.length > 0
    ? selectedSizes.reduce((acc, s) => acc + (s.estoque || 0), 0)
    : (parseInt(form.estoque_atual) || 0)

  useEffect(() => {
    if (isOpen) {
      setExibindoExcluir(false)
      setConfirmacaoNome('')
      setConfirmacaoQtd('')
      setSelectedSizes([])
      
      carregarAtributos()

      if (initialData) {
        setForm({
          sku: initialData.sku || '',
          nome: initialData.nome || '',
          categoria: initialData.categoria || '',
          cor: initialData.cor || '',
          tamanho: initialData.tamanho || '',
          marca: initialData.marca || '',
          publico: initialData.publico || '',
          codigo_barras: initialData.codigo_barras || '',
          preco_custo: formatarValorFinanceiro(initialData.preco_custo),
          preco_venda: formatarValorFinanceiro(initialData.preco_venda),
          estoque_atual: String(initialData.estoque_atual || '0'),
          estoque_minimo: String(initialData.estoque_minimo || '5'),
          estoque_alerta: String(initialData.estoque_alerta || '10')
        })
        loadVariacoesGrupo(initialData.nome || '', initialData.cor || '')
      } else {
        setForm({
          sku: '', 
          nome: '',
          categoria: '',
          cor: '',
          tamanho: '',
          marca: '',
          publico: 'Adulto',
          codigo_barras: '',
          preco_custo: '',
          preco_venda: '',
          estoque_atual: '0',
          estoque_minimo: '5',
          estoque_alerta: '10'
        })
      }
    }
  }, [isOpen, initialData])

  if (!isOpen) return null

  const handleSave = async () => {
    try {
      setLoading(true)
      
      if (initialData?.id) {
        // --- MODO EDIÇÃO ---
        // 1. Salva os dados do produto atual sendo editado

        const dados = {
          ...form,
          id: initialData.id,
          tamanho: initialData.tamanho || form.tamanho,
          sku: initialData.sku || form.sku,
          codigo_barras: initialData.codigo_barras || form.codigo_barras,
          preco_custo: parseFinanceiro(form.preco_custo),
          preco_venda: parseFinanceiro(form.preco_venda),
          estoque_atual: parseInt(form.estoque_atual) || 0,
          estoque_minimo: form.estoque_minimo === '' ? 5 : parseInt(form.estoque_minimo),
          estoque_alerta: form.estoque_alerta === '' ? 10 : parseInt(form.estoque_alerta),
          ativo: 1
        }
        await onSave(dados)

        // 2. Processa as variações na grade
        for (let i = 0; i < selectedSizes.length; i++) {
          const item = selectedSizes[i];
          if (item.id) {
            // Variação existente: Verifica se a quantidade em estoque foi alterada
            const original = originalSizes.find(o => o.id === item.id)
            if (original && original.estoque_atual !== item.estoque) {
              await invoke('estoque:movimentar', {
                produto_id: item.id,
                tipo: 'ajuste',
                quantidade: item.estoque,
                motivo: 'Ajuste de estoque via edição de produto',
                usuario_id: 1
              })
            }
          } else {
            // Nova variação adicionada durante a edição
            const catPrefix = (form.categoria || 'PRO').substring(0, 3).toUpperCase().padEnd(3, 'X')
            const namePrefix = (form.nome || 'SKU').substring(0, 3).toUpperCase().padEnd(3, 'X')
            const random = Math.floor(10000 + Math.random() * 90000)
            
            const skuFinalVar = `${catPrefix}-${namePrefix}-${random}-${i}`
            const barrasFinalVar = `${random}${Date.now().toString().slice(-7)}${i}`

            const dadosNovaVar = {
              ...form,
              tamanho: item.tamanho,
              sku: skuFinalVar,
              codigo_barras: barrasFinalVar,
              preco_custo: parseFinanceiro(form.preco_custo),
              preco_venda: parseFinanceiro(form.preco_venda),
              estoque_atual: item.estoque,
              estoque_minimo: form.estoque_minimo === '' ? 5 : parseInt(form.estoque_minimo),
              estoque_alerta: form.estoque_alerta === '' ? 10 : parseInt(form.estoque_alerta),
              ativo: 1
            }
            await invoke('produtos:criar', dadosNovaVar)
          }
        }

        // 3. Desativa variações que foram removidas da grade na UI
        for (const orig of originalSizes) {
          if (orig.id && !selectedSizes.some(s => s.id === orig.id)) {
            await invoke('produtos:atualizar', {
              id: orig.id,
              dados: {
                ...form,
                preco_custo: parseFinanceiro(form.preco_custo),
                preco_venda: parseFinanceiro(form.preco_venda),
                estoque_atual: orig.estoque_atual,
                estoque_minimo: parseInt(form.estoque_minimo) || 5,
                ativo: 0
              }
            })
          }
        }
        toast.success('Produto e variações atualizados com sucesso!')
      } else {
        // --- MODO CRIAÇÃO ---
        if (selectedSizes.length > 0) {
          // Salva múltiplas variações de tamanho
          for (let i = 0; i < selectedSizes.length; i++) {
            const item = selectedSizes[i];
            const catPrefix = (form.categoria || 'PRO').substring(0, 3).toUpperCase().padEnd(3, 'X')
            const namePrefix = (form.nome || 'SKU').substring(0, 3).toUpperCase().padEnd(3, 'X')
            const random = Math.floor(10000 + Math.random() * 90000)
            
            const skuFinalVar = `${catPrefix}-${namePrefix}-${random}-${i}`
            const barrasFinalVar = `${random}${Date.now().toString().slice(-7)}${i}`

            const dados = {
              ...form,
              tamanho: item.tamanho,
              sku: skuFinalVar,
              codigo_barras: barrasFinalVar,
              preco_custo: parseFinanceiro(form.preco_custo),
              preco_venda: parseFinanceiro(form.preco_venda),
              estoque_atual: item.estoque,
              estoque_minimo: form.estoque_minimo === '' ? 5 : parseInt(form.estoque_minimo),
              estoque_alerta: form.estoque_alerta === '' ? 10 : parseInt(form.estoque_alerta),
              ativo: 1
            }
            await onSave(dados)
          }
          toast.success(`${selectedSizes.length} variações de tamanho cadastradas com sucesso!`)
        } else {
          // Salva um único produto
          let skuFinal = form.sku
          let barrasFinal = form.codigo_barras

          const catPrefix = (form.categoria || 'PRO').substring(0, 3).toUpperCase().padEnd(3, 'X')
          const namePrefix = (form.nome || 'SKU').substring(0, 3).toUpperCase().padEnd(3, 'X')
          const random = Math.floor(10000 + Math.random() * 90000)
          
          skuFinal = `${catPrefix}-${namePrefix}-${random}`
          barrasFinal = `${random}${Date.now().toString().slice(-8)}`

          const dados = {
            ...form,
            sku: skuFinal,
            codigo_barras: barrasFinal,
            preco_custo: parseFinanceiro(form.preco_custo),
            preco_venda: parseFinanceiro(form.preco_venda),
            estoque_atual: parseInt(form.estoque_atual) || 0,
            estoque_minimo: form.estoque_minimo === '' ? 5 : parseInt(form.estoque_minimo),
            estoque_alerta: form.estoque_alerta === '' ? 10 : parseInt(form.estoque_alerta),
            ativo: 1
          }
          await onSave(dados)
          toast.success('Produto cadastrado com sucesso!')
        }
      }
      onClose()
    } catch (err: any) {
      toast.error(`Erro ao salvar: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleExcluir = async () => {
    if (confirmacaoNome !== initialData?.nome) return
    if (estoqueAtual > 0 && confirmacaoQtd !== String(estoqueAtual)) return

    try {
      setLoading(true)
      if (originalSizes.length > 0) {
        // Desativa todas as variações exceto a última de forma silenciosa via invoke
        for (let i = 0; i < originalSizes.length - 1; i++) {
          const orig = originalSizes[i]
          if (orig.id) {
            await invoke('produtos:atualizar', {
              id: orig.id,
              dados: {
                ...orig,
                ativo: 0
              }
            })
          }
        }
        // Desativa a última usando onSave para atualizar o estado no componente pai e mostrar a notificação
        const lastOrig = originalSizes[originalSizes.length - 1]
        const dadosParaDesativar = {
          ...lastOrig,
          ativo: 0
        }
        await onSave(dadosParaDesativar)
      } else {
        const dadosParaDesativar = {
          ...form,
          id: initialData.id,
          preco_custo: parseFinanceiro(form.preco_custo),
          preco_venda: parseFinanceiro(form.preco_venda),
          estoque_atual: estoqueAtual,
          estoque_minimo: parseInt(form.estoque_minimo) || 5,
          ativo: 0
        }
        await onSave(dadosParaDesativar)
      }
      onClose()
    } catch (err: any) {
      toast.error(`Erro ao excluir: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const podeExcluir = confirmacaoNome === initialData?.nome && (estoqueAtual === 0 || confirmacaoQtd === String(estoqueAtual))

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-bg-card border border-border rounded-2xl p-5 w-full max-w-2xl animate-fade-in max-h-[90vh] overflow-y-auto overflow-x-hidden custom-scrollbar shadow-[0_0_50px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="text-base font-bold text-text-primary uppercase tracking-tight">{title || (initialData?.id ? 'Editar Produto' : 'Novo Produto')}</h3>
              {isQuotation && <p className="text-[10px] text-accent-light mt-0.5 font-bold">Confirmando produto vindo da cotação</p>}
            </div>
            <button
              type="button"
              onClick={() => {
                setGerenciadorAbaInicial('Categoria')
                setGerenciadorAberto(true)
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#4A148C]/15 border border-[#4A148C]/30 hover:bg-accent hover:text-[#4A148C] text-accent rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
              title="Gerenciar Categorias, Marcas, Cores e Tamanhos"
            >
              <Sliders size={12} />
              <span>Gerenciar Atributos</span>
            </button>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors p-1"><X size={18} /></button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="prod-nome" className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Nome do Produto *</label>
            <input
              id="prod-nome"
              type="text"
              value={form.nome}
              onChange={e => setForm(prev => ({ ...prev, nome: e.target.value }))}
              className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-medium focus:border-accent outline-none"
              placeholder="Ex: Camiseta Estampada"
            />
          </div>

          {initialData?.id && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">SKU</label>
                <input
                  type="text"
                  value={form.sku}
                  disabled
                  className="w-full h-11 px-4 bg-bg-secondary border border-border-light rounded-xl text-text-primary text-sm font-mono outline-none cursor-not-allowed font-semibold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Código de Barras</label>
                <input
                  type="text"
                  value={form.codigo_barras}
                  disabled
                  className="w-full h-11 px-4 bg-bg-secondary border border-border-light rounded-xl text-text-primary text-sm outline-none cursor-not-allowed font-semibold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Data de Cadastro</label>
                <input
                  type="text"
                  value={initialData.criado_em ? new Date(initialData.criado_em).toLocaleString('pt-BR') : '—'}
                  disabled
                  className="w-full h-11 px-4 bg-bg-secondary border border-border-light rounded-xl text-text-primary text-sm outline-none cursor-not-allowed font-semibold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Última Modificação</label>
                <input
                  type="text"
                  value={initialData.atualizado_em ? new Date(initialData.atualizado_em).toLocaleString('pt-BR') : '—'}
                  disabled
                  className="w-full h-11 px-4 bg-bg-secondary border border-border-light rounded-xl text-text-primary text-sm outline-none cursor-not-allowed font-semibold"
                />
              </div>
            </>
          )}

          <div className={initialData?.id ? 'md:col-span-1' : 'md:col-span-2'}>
            <label htmlFor="prod-categoria" className="block text-[10px] font-bold text-text-muted uppercase mb-1">Categoria *</label>
            <div className="flex gap-2">
              <select
                id="prod-categoria"
                value={form.categoria}
                onChange={e => setForm(prev => ({ ...prev, categoria: e.target.value }))}
                className="flex-1 h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm focus:border-accent outline-none"
              >
                <option value="">Selecione uma Categoria *</option>
                {form.categoria && !categorias.some(cat => cat.nome === form.categoria) && (
                  <option value={form.categoria}>{form.categoria}</option>
                )}
                {categorias.map(cat => (
                  <option key={cat.id} value={cat.nome}>{cat.nome}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setModalAtributo({ aberto: true, tipo: 'Categoria', valor: '', erro: '' })}
                className="w-10 h-10 bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-[#4A148C] transition-all rounded-xl flex items-center justify-center font-bold text-lg"
                title="Cadastrar Nova Categoria"
              >
                +
              </button>
            </div>
          </div>

          <div className="md:col-span-1">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1">Marca *</label>
            <div className="flex gap-2">
              <select
                id="prod-marca"
                value={form.marca}
                onChange={e => setForm(prev => ({ ...prev, marca: e.target.value }))}
                className="flex-1 h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm focus:border-accent outline-none"
              >
                <option value="">Selecione uma Marca *</option>
                {form.marca && !marcas.some(m => m.nome === form.marca) && (
                  <option value={form.marca}>{form.marca}</option>
                )}
                {marcas.map(m => (
                  <option key={m.id} value={m.nome}>{m.nome}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setModalAtributo({ aberto: true, tipo: 'Marca', valor: '', erro: '' })}
                className="w-10 h-10 bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-[#4A148C] transition-all rounded-xl flex items-center justify-center font-bold text-lg"
                title="Cadastrar Nova Marca"
              >
                +
              </button>
            </div>
          </div>

          <div className="md:col-span-1">
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1">Público *</label>
            <div className="grid grid-cols-2 gap-2 h-10">
              {['Adulto', 'Infantil'].map(p => (
                <button 
                  key={p} 
                  type="button" 
                  onClick={() => setForm(prev => ({ ...prev, publico: p }))} 
                  className={`h-full rounded-xl border text-[9px] font-black uppercase transition-all ${form.publico === p ? 'bg-accent border-accent text-[#4A148C]' : 'bg-bg-input border-border text-text-muted hover:border-accent/50'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1">Cor *</label>
            <div className="flex gap-2">
              <select
                id="prod-cor"
                value={form.cor}
                onChange={e => setForm(prev => ({ ...prev, cor: e.target.value }))}
                className="flex-1 h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm focus:border-accent outline-none"
              >
                <option value="">Selecione uma Cor *</option>
                {form.cor && !cores.some(c => c.nome === form.cor) && (
                  <option value={form.cor}>{form.cor}</option>
                )}
                {cores.map(c => (
                  <option key={c.id} value={c.nome}>{c.nome}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setModalAtributo({ aberto: true, tipo: 'Cor', valor: '', erro: '' })}
                className="w-10 h-10 bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-[#4A148C] transition-all rounded-xl flex items-center justify-center font-bold text-lg"
                title="Cadastrar Nova Cor"
              >
                +
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-text-muted uppercase mb-1">Tamanho *</label>
            <div className="flex gap-2">
              <select
                id="prod-tamanho"
                value={form.tamanho}
                onChange={e => setForm(prev => ({ ...prev, tamanho: e.target.value }))}
                className="flex-1 h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm focus:border-accent outline-none"
              >
                <option value="">Selecione um Tamanho</option>
                {form.tamanho && !tamanhos.some(t => t.nome === form.tamanho) && (
                  <option value={form.tamanho}>{form.tamanho}</option>
                )}
                {tamanhos.map(t => (
                  <option key={t.id} value={t.nome}>{t.nome}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={addSize}
                className="w-10 h-10 bg-success/10 border border-success/20 text-success hover:bg-success hover:text-[#4A148C] transition-all rounded-xl flex items-center justify-center font-bold"
                title="Adicionar tamanho à grade do produto"
              >
                <Plus size={16} className="stroke-[3px]" />
              </button>
              <button
                type="button"
                onClick={() => setModalAtributo({ aberto: true, tipo: 'Tamanho', valor: '', erro: '' })}
                className="px-2.5 h-10 bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-[#4A148C] transition-all rounded-xl flex items-center justify-center font-bold text-xs uppercase"
                title="Cadastrar Novo Tamanho no Banco de Dados"
              >
                Novo
              </button>
            </div>
          </div>

          {selectedSizes.length > 0 && (
            <div className="md:col-span-2 p-4 bg-bg-sidebar rounded-2xl border border-border space-y-3">
              <p className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Tamanhos e Quantidades Selecionados</p>
              <div className="flex flex-wrap gap-2.5">
                {selectedSizes.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl p-2 pl-3">
                    <span className="text-xs font-black text-accent">TAM. {item.tamanho}</span>
                    <input
                      type="number"
                      value={item.estoque}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0
                        setSelectedSizes(prev => prev.map((s, i) => i === idx ? { ...s, estoque: val } : s))
                      }}
                      className="w-16 h-8 px-2 bg-bg-input border border-border rounded-lg text-center text-xs font-bold focus:border-accent outline-none"
                      placeholder="Qtd"
                      min="0"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedSizes(prev => prev.filter((_, i) => i !== idx))}
                      className="text-danger hover:text-danger-hover transition-colors p-1"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 bg-bg-sidebar rounded-2xl border border-border space-y-3.5">
              <p className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Custo e Entrada</p>
              <div>
                <label htmlFor="prod-custo" className="block text-[10px] font-bold text-text-secondary mb-1">Custo (R$) *</label>
                <input 
                  id="prod-custo"
                  type="text" 
                  value={form.preco_custo} 
                  onChange={e => handleFinanceiroChange('preco_custo', e.target.value)} 
                  className="w-full h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-semibold focus:border-accent outline-none" 
                />
              </div>
              <div>
                <label htmlFor="prod-estoque" className="block text-[10px] font-bold text-text-secondary mb-1">Qtd Estoque *</label>
                {selectedSizes.length > 0 ? (
                  <div className="h-10 px-3 bg-bg-secondary border border-border-light rounded-xl text-text-muted text-xs flex items-center font-medium">
                    Definido por tamanho na lista acima
                  </div>
                ) : (
                  <input id="prod-estoque" type="number" value={form.estoque_atual} onChange={e => setForm(prev => ({ ...prev, estoque_atual: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-semibold focus:border-accent outline-none" />
                )}
              </div>
            </div>

            <div className="p-3.5 bg-bg-sidebar rounded-2xl border border-border space-y-3.5">
              <p className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Venda e Lucro</p>
              <div>
                <label htmlFor="prod-venda" className="block text-[10px] font-bold text-text-secondary mb-1">Venda (R$) *</label>
                <input 
                  id="prod-venda"
                  type="text" 
                  value={form.preco_venda} 
                  onChange={e => handleFinanceiroChange('preco_venda', e.target.value)} 
                  className="w-full h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-semibold focus:border-accent outline-none" 
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] font-bold text-text-muted uppercase mb-1">Mínimo *</label>
                  <input type="number" value={form.estoque_minimo} onChange={e => setForm(prev => ({ ...prev, estoque_minimo: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-semibold focus:border-accent outline-none" />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-text-muted uppercase mb-1">Alerta *</label>
                  <input type="number" value={form.estoque_alerta} onChange={e => setForm(prev => ({ ...prev, estoque_alerta: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm font-semibold focus:border-accent outline-none" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {initialData?.id && (
          <div className="mt-8 pt-6 border-t border-danger/20">
            {!exibindoExcluir ? (
              <button 
                onClick={() => setExibindoExcluir(true)}
                className="flex items-center gap-2 text-danger/60 hover:text-danger text-xs font-black uppercase tracking-widest transition-all"
              >
                <Trash2 size={16} /> Excluir este produto
              </button>
            ) : (
              <div className="bg-danger/5 border border-danger/20 rounded-2xl p-5 animate-slide-up">
                <div className="flex items-start gap-3 mb-4">
                  <AlertTriangle className="text-danger shrink-0" size={24} />
                  <div className="w-full">
                    <h4 className="text-sm font-black text-danger uppercase mb-1">Ação Crítica Irreversível</h4>
                    
                    {/* Card de Aviso com o Nome do Produto */}
                    <div className="bg-white/5 p-3 rounded-xl border border-white/10 mb-3">
                      <p className="text-[9px] text-text-muted font-black uppercase tracking-wider mb-0.5">Produto a ser Excluído</p>
                      <p className="text-sm font-black text-text-primary uppercase flex items-center gap-2">
                        <Tag size={14} className="text-accent" /> {initialData?.nome}
                      </p>
                    </div>

                    {estoqueAtual > 0 ? (
                      <div className="bg-danger/10 p-3 rounded-xl border border-danger/20 mb-3">
                        <p className="text-xs text-danger font-black flex items-center gap-2 uppercase tracking-tight">
                          <Package size={14} /> Atenção: Existem {estoqueAtual} itens no estoque!
                        </p>
                        <p className="text-[10px] text-text-secondary mt-1">Você não deve apagar produtos com estoque ativo a menos que seja um erro de cadastro.</p>
                      </div>
                    ) : (
                      <p className="text-xs text-text-secondary leading-relaxed mb-3">
                        Para apagar este produto, digite o nome <span className="text-white font-bold px-1 bg-white/5 rounded">"{initialData?.nome}"</span> abaixo:
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[9px] font-black text-text-muted uppercase mb-1.5">Confirme o Nome do Produto</label>
                    <input 
                      type="text" 
                      value={confirmacaoNome}
                      onChange={e => setConfirmacaoNome(e.target.value)}
                      placeholder="Digite o nome aqui..."
                      className="w-full h-11 px-4 bg-bg-input border border-danger/30 rounded-xl text-white text-sm font-medium focus:border-danger outline-none"
                    />
                  </div>

                  {estoqueAtual > 0 && (
                    <div className="animate-fade-in">
                      <label className="block text-[9px] font-black text-danger uppercase mb-1.5">Confirme a Quantidade em Estoque para Deletar</label>
                      <input 
                        type="text" 
                        value={confirmacaoQtd}
                        onChange={e => setConfirmacaoQtd(e.target.value)}
                        placeholder={`Digite "${estoqueAtual}" para confirmar...`}
                        className="w-full h-11 px-4 bg-bg-input border border-danger/50 rounded-xl text-white text-sm font-black focus:border-danger outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-3 mt-6">
                  <button onClick={() => setExibindoExcluir(false)} className="flex-1 h-11 border border-border text-text-secondary rounded-xl hover:bg-white/5 text-xs font-bold uppercase transition-all">Cancelar</button>
                  <button 
                    onClick={handleExcluir}
                    disabled={!podeExcluir || loading}
                    className="flex-1 h-11 bg-danger hover:bg-danger-hover disabled:opacity-30 text-white rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 shadow-lg shadow-danger/20"
                  >
                    <Trash2 size={16} /> {loading ? 'Apagando...' : 'Confirmar Exclusão'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-col gap-4">
          <button
            type="button"
            onClick={() => { onClose(); navigate('/cotacao') }}
            className="flex items-center justify-center gap-2 py-2 px-4 bg-bg-sidebar border border-border rounded-xl text-text-secondary hover:text-accent hover:border-accent/50 transition-all text-[10px] font-black uppercase group"
          >
            <Calculator size={14} className="group-hover:scale-110 transition-transform" />
            Abrir Calculadora de Cotação
          </button>

          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 h-11 border border-border text-text-secondary rounded-xl hover:bg-white/5 transition-colors text-xs font-black uppercase">Cancelar</button>
            <button
              id="btn-salvar-produto"
              onClick={handleSave}
              disabled={loading || !isFormValido() || exibindoExcluir}
              className="flex-1 h-11 bg-accent hover:bg-accent-hover disabled:opacity-50 text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 shadow-lg shadow-accent/20"
            >
              {loading ? 'Salvando...' : (
                <><Save size={18} /> {initialData?.id ? 'Salvar Alterações' : 'Cadastrar Produto'}</>
              )}
            </button>
          </div>
        </div>
      </div>

      {modalAtributo.aberto && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
          <div className="bg-bg-card border border-border rounded-2xl p-5 w-full max-w-sm shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-text-primary uppercase">Cadastrar {modalAtributo.tipo}</h4>
              <button 
                type="button"
                onClick={() => setModalAtributo({ aberto: false, tipo: '', valor: '', erro: '' })} 
                className="text-text-muted hover:text-text-primary transition-colors p-1"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Nome do(a) {modalAtributo.tipo}</label>
                <input
                  type="text"
                  value={modalAtributo.valor}
                  onChange={e => setModalAtributo(prev => ({ ...prev, valor: e.target.value, erro: '' }))}
                  className="w-full h-10 px-3 bg-bg-input border border-border rounded-xl text-text-primary text-sm focus:border-accent outline-none"
                  placeholder={`Digite o nome...`}
                  autoFocus
                />
                {modalAtributo.erro && <p className="text-[10px] text-danger mt-1 font-bold">{modalAtributo.erro}</p>}
              </div>
              <div className="flex gap-2">
                <button 
                  type="button"
                  id="btn-cancelar-atributo"
                  onClick={() => setModalAtributo({ aberto: false, tipo: '', valor: '', erro: '' })} 
                  className="flex-1 h-10 border border-border text-text-secondary rounded-xl hover:bg-white/5 text-xs font-bold uppercase transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  id="btn-salvar-atributo"
                  onClick={async () => {
                    if (!modalAtributo.valor.trim()) {
                      setModalAtributo(prev => ({ ...prev, erro: 'O nome é obrigatório' }))
                      return
                    }
                    const nomeAttr = modalAtributo.valor.trim()
                    try {
                      let res: any
                      if (modalAtributo.tipo === 'Categoria') {
                        res = await invoke('categorias:criar', { nome: nomeAttr })
                      } else if (modalAtributo.tipo === 'Marca') {
                        res = await invoke('marcas:criar', { nome: nomeAttr })
                      } else if (modalAtributo.tipo === 'Cor') {
                        res = await invoke('cores:criar', { nome: nomeAttr })
                      } else if (modalAtributo.tipo === 'Tamanho') {
                        res = await invoke('tamanhos:criar', { nome: nomeAttr })
                      }

                      if (res && res.sucesso === false) {
                        setModalAtributo(prev => ({ ...prev, erro: res.erro || 'Erro ao cadastrar' }))
                        return
                      }

                      await carregarAtributos()

                      const chave = modalAtributo.tipo.toLowerCase() as 'categoria' | 'marca' | 'cor' | 'tamanho'
                      setForm(prev => ({ ...prev, [chave]: nomeAttr }))

                      setModalAtributo({ aberto: false, tipo: '', valor: '', erro: '' })
                    } catch (e: any) {
                      setModalAtributo(prev => ({ ...prev, erro: e.message || 'Erro ao cadastrar' }))
                    }
                  }}
                  className="flex-1 h-10 bg-accent text-[#4A148C] hover:bg-accent-hover rounded-xl text-xs font-black uppercase transition-all"
                >
                  Cadastrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Completo do Gerenciador de Atributos */}
      <GerenciadorAtributosModal
        isOpen={gerenciadorAberto}
        onClose={() => setGerenciadorAberto(false)}
        initialTab={gerenciadorAbaInicial}
        onRefreshAttributes={carregarAtributos}
      />
    </div>
  )
}
