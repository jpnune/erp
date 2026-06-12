import { useState, useEffect, useMemo } from 'react'
import { invoke } from '@/utils/api'
import { useSync } from '@/hooks/useSync'
import { toast } from 'react-hot-toast'
import { formatarCNPJ, formatarTelefone } from '@/utils/formatters'
import type { Fornecedor } from '@/types'
import { Truck, Plus, Edit, X, ArrowUp, ArrowDown, ArrowUpDown, Search, ChevronDown } from 'lucide-react'

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']

type OrderBy = 'nome' | 'cnpj' | 'contato' | 'formas_pagamento' | 'telefone' | 'email'
type OrderDir = 'asc' | 'desc'

export default function Fornecedores() {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [termo, setTermo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<Fornecedor | null>(null)
  const [form, setForm] = useState({ 
    nome: '', 
    cnpj: '', 
    contato: '', 
    telefone: '', 
    email: '', 
    endereco: '', 
    logradouro: '',
    numero: '',
    bairro: '',
    cidade: '',
    estado: '',
    cep: '',
    formas_pagamento: ''
  })

  // Estados de Ordenação
  const [orderBy, setOrderBy] = useState<OrderBy>('nome')
  const [orderDir, setOrderDir] = useState<OrderDir>('asc')

  useEffect(() => { 
    load() 
  }, [termo])

  useSync(load)

  async function load() {
    const res = await invoke<Fornecedor[]>('fornecedores:listar', { termo })
    setFornecedores(res || [])
  }

  function handleOrder(col: OrderBy) {
    if (orderBy === col) {
      setOrderDir(orderDir === 'asc' ? 'desc' : 'asc')
    } else {
      setOrderBy(col)
      setOrderDir('asc')
    }
  }

  function abrirForm(f?: Fornecedor) {
    if (f) { 
      setEditando(f)
      setForm({ 
        nome: f.nome, 
        cnpj: f.cnpj || '', 
        contato: f.contato || '', 
        telefone: f.telefone || '', 
        email: f.email || '', 
        endereco: f.endereco || '', 
        logradouro: f.logradouro || '',
        numero: f.numero || '',
        bairro: f.bairro || '',
        cidade: f.cidade || '',
        estado: f.estado || '',
        cep: f.cep || '',
        formas_pagamento: f.formas_pagamento || ''
      }) 
    } else { 
      setEditando(null)
      setForm({ 
        nome: '', 
        cnpj: '', 
        contato: '', 
        telefone: '', 
        email: '', 
        endereco: '', 
        logradouro: '',
        numero: '',
        bairro: '',
        cidade: '',
        estado: '',
        cep: '',
        formas_pagamento: ''
      }) 
    }
    setShowForm(true)
  }

  async function salvar() {
    let res;
    if (editando) res = await invoke<{sucesso: boolean, erro?: string}>('fornecedores:atualizar', { id: editando.id, dados: form })
    else res = await invoke<{sucesso: boolean, erro?: string}>('fornecedores:criar', form)
    
    if (res && !res.sucesso) {
      toast.error(res.erro || 'Erro ao salvar fornecedor');
      return;
    }

    setShowForm(false);
    await load();
  }

  const filtrados = useMemo(() => {
    let result = fornecedores.filter(f => {
      if (!termo) return true;
      const t = termo.toLowerCase();
      const tClean = termo.replace(/\D/g, '');
      
      const nomeMatch = f.nome.toLowerCase().includes(t);
      const cnpjMatch = f.cnpj && (f.cnpj.includes(termo) || (tClean && f.cnpj.replace(/\D/g, '').includes(tClean)));
      const contatoMatch = f.contato && f.contato.toLowerCase().includes(t);
      const telefoneMatch = f.telefone && (f.telefone.includes(termo) || (tClean && f.telefone.replace(/\D/g, '').includes(tClean)));
      
      return nomeMatch || cnpjMatch || contatoMatch || telefoneMatch;
    })

    return result.sort((a, b) => {
      let valA: any = a[orderBy as keyof Fornecedor] || ''
      let valB: any = b[orderBy as keyof Fornecedor] || ''

      if (valA < valB) return orderDir === 'asc' ? -1 : 1
      if (valA > valB) return orderDir === 'asc' ? 1 : -1
      return 0
    })
  }, [fornecedores, termo, orderBy, orderDir])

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
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-tighter">Fornecedores</h1>
          <p className="text-white/40 text-xs mt-0.5">
            <span className="text-accent font-bold">{fornecedores.length}</span> parceiros cadastrados
          </p>
        </div>
        <button id="btn-fornecedor-novo" onClick={() => abrirForm()} className="flex items-center gap-2 h-10 px-6 bg-accent hover:bg-accent/90 text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all shadow-lg shadow-accent/20">
          <Plus size={18} /> Novo Fornecedor
        </button>
      </div>

      {/* FILTRO */}
      <div className="bg-bg-card border border-border p-4 rounded-2xl">
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" />
          <input 
            id="input-fornecedor-busca"
            value={termo} 
            onChange={e => setTermo(e.target.value)} 
            placeholder="Buscar por nome, CNPJ, contato ou telefone..." 
            className="w-full h-11 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all placeholder:text-white/20" 
          />
        </div>
      </div>

      <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1">
        <div className="overflow-auto max-h-[calc(100vh-270px)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-sidebar/80 sticky top-0 z-10">
                <SortHeader col="nome" label="Razão Social" />
                <SortHeader col="cnpj" label="CNPJ" />
                <SortHeader col="contato" label="Contato Principal" />
                <SortHeader col="telefone" label="Telefone" className="w-48" />
                <SortHeader col="formas_pagamento" label="Pagamento" />
                <th className="text-center px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest w-24">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-32 text-text-muted">
                    <div className="flex flex-col items-center gap-4 opacity-20">
                      <Truck size={64} />
                      <p className="text-xl font-black uppercase tracking-tighter">Nenhum fornecedor</p>
                    </div>
                  </td>
                </tr>
              ) : filtrados.map(f => (
                <tr key={f.id} className="hover:bg-white/10 border-y border-transparent hover:border-white/5 transition-all group cursor-default">
                  <td className="px-6 py-4">
                    <p className="font-bold text-text-primary text-sm group-hover:text-accent transition-colors">{f.nome}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-[11px] font-mono text-white/30 tracking-tight">{f.cnpj ? formatarCNPJ(f.cnpj) : '—'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs text-text-secondary font-bold uppercase">{f.contato || '—'}</span>
                  </td>
                  <td className="px-6 py-4 text-text-muted text-xs">
                    {f.telefone ? formatarTelefone(f.telefone) : '—'}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-[10px] font-black text-text-secondary uppercase">{f.formas_pagamento || '—'}</span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {/* Botão agora sempre visível */}
                    <button onClick={() => abrirForm(f)} title="Editar Fornecedor" className="p-2 text-white/30 hover:text-accent hover:bg-accent/10 rounded-xl transition-all">
                      <Edit size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-2xl animate-fade-in shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-black text-white uppercase tracking-tight">{editando ? 'Editar' : 'Novo'} Fornecedor</h3>
              <button onClick={() => setShowForm(false)} className="text-text-muted hover:text-white transition-colors"><X size={24} /></button>
            </div>
            
            <div className="space-y-6">
              {/* Dados Principais */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Razão Social *</label>
                  <input id="input-fornecedor-nome" type="text" value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">CNPJ</label>
                  <input id="input-fornecedor-cnpj" type="text" value={form.cnpj} onChange={e => setForm(p => ({ ...p, cnpj: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Contato Principal</label>
                  <input id="input-fornecedor-contato" type="text" value={form.contato} onChange={e => setForm(p => ({ ...p, contato: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Telefone</label>
                  <input id="input-fornecedor-telefone" type="text" value={form.telefone} onChange={e => setForm(p => ({ ...p, telefone: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">E-mail</label>
                  <input id="input-fornecedor-email" type="text" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                </div>
              </div>

              {/* Endereço Detalhado */}
              <div className="border-t border-border pt-6">
                <h4 className="text-[11px] font-black text-accent uppercase tracking-widest mb-4">Endereço de Faturamento</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-1">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">CEP</label>
                    <input id="input-fornecedor-cep" type="text" value={form.cep} onChange={e => setForm(p => ({ ...p, cep: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Logradouro</label>
                    <input id="input-fornecedor-logradouro" type="text" value={form.logradouro} onChange={e => setForm(p => ({ ...p, logradouro: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Número</label>
                    <input id="input-fornecedor-numero" type="text" value={form.numero} onChange={e => setForm(p => ({ ...p, numero: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Bairro</label>
                    <input id="input-fornecedor-bairro" type="text" value={form.bairro} onChange={e => setForm(p => ({ ...p, bairro: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Cidade</label>
                    <input id="input-fornecedor-cidade" type="text" value={form.cidade} onChange={e => setForm(p => ({ ...p, cidade: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Estado (UF)</label>
                    <div className="relative">
                      <select 
                        id="select-fornecedor-estado"
                        value={form.estado} 
                        onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} 
                        className="w-full h-11 pl-4 pr-10 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none appearance-none cursor-pointer transition-all"
                      >
                        <option value="">UF</option>
                        {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                      </select>
                      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 pointer-events-none" />
                    </div>
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Complemento</label>
                    <input id="input-fornecedor-complemento" type="text" value={form.endereco} onChange={e => setForm(p => ({ ...p, endereco: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" placeholder="Ex: Galpão A" />
                  </div>
                </div>
              </div>

              {/* Pagamento */}
              <div className="border-t border-border pt-6">
                <h4 className="text-[11px] font-black text-accent uppercase tracking-widest mb-4">Informação de Pagamento</h4>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">Formas de Pagamento Aceitas</label>
                  <input id="input-fornecedor-pagamento" type="text" value={form.formas_pagamento} onChange={e => setForm(p => ({ ...p, formas_pagamento: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" placeholder="Ex: Pix, Cartão, Boleto, 30 dias..." />
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button onClick={() => setShowForm(false)} className="flex-1 h-11 border border-border text-text-secondary rounded-xl hover:bg-white/5 text-xs font-bold uppercase transition-all">Cancelar</button>
              <button id="btn-fornecedor-salvar" onClick={salvar} className="flex-1 h-11 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all">Salvar Fornecedor</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
