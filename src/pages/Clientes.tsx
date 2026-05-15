import { useState, useEffect, useMemo } from 'react'
import { invoke } from '@/utils/api'
import { formatarCPF, formatarTelefone, formatarMoeda, formatarDataHora } from '@/utils/formatters'
import type { Cliente } from '@/types'
import { Users, Plus, Search, Edit, X, History, DollarSign, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react'

interface VendaHistorico {
  id: number; numero: string; data_hora: string; total: number; status: string
}

type OrderBy = 'nome' | 'cpf' | 'saldo_vale_troca' | 'email' | 'telefone'
type OrderDir = 'asc' | 'desc'

export default function Clientes() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [termo, setTermo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<Cliente | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [historico, setHistorico] = useState<VendaHistorico[]>([])
  const [form, setForm] = useState({ nome: '', cpf: '', telefone: '', email: '', data_nascimento: '', endereco: '' })
  const [addValeForm, setAddValeForm] = useState('')

  // Estados de Ordenação
  const [orderBy, setOrderBy] = useState<OrderBy>('nome')
  const [orderDir, setOrderDir] = useState<OrderDir>('asc')

  useEffect(() => { load() }, [])

  async function load() {
    const res = await invoke<Cliente[]>('clientes:listar', { termo })
    setClientes(res || [])
  }

  function handleOrder(col: OrderBy) {
    if (orderBy === col) {
      setOrderDir(orderDir === 'asc' ? 'desc' : 'asc')
    } else {
      setOrderBy(col)
      setOrderDir('asc')
    }
  }

  function abrirForm(c?: Cliente) {
    if (c) { 
      setEditando(c)
      setForm({ 
        nome: c.nome, 
        cpf: c.cpf || '', 
        telefone: c.telefone || '', 
        email: c.email || '', 
        data_nascimento: c.data_nascimento || '', 
        endereco: c.endereco || '' 
      }) 
    } else { 
      setEditando(null)
      setForm({ nome: '', cpf: '', telefone: '', email: '', data_nascimento: '', endereco: '' }) 
    }
    setShowForm(true)
  }

  async function abrirHistorico(c: Cliente) {
    setEditando(c)
    const res = await invoke<VendaHistorico[]>('clientes:historico-compras', c.id)
    setHistorico(res || [])
    setShowHistory(true)
    setAddValeForm('')
  }

  async function adicionarVale() {
    if (!editando || !addValeForm) return
    const valor = parseFloat(addValeForm)
    if (isNaN(valor) || valor <= 0) return
    await invoke('clientes:atualizar', { 
      id: editando.id, 
      dados: { ...editando, saldo_vale_troca: editando.saldo_vale_troca + valor } 
    })
    setAddValeForm('')
    load()
    setEditando({ ...editando, saldo_vale_troca: editando.saldo_vale_troca + valor })
  }

  async function salvar() {
    if (editando) await invoke('clientes:atualizar', { id: editando.id, dados: form })
    else await invoke('clientes:criar', form)
    setShowForm(false); load()
  }

  // Lógica de Filtragem e Ordenação Combinada
  const filtrados = useMemo(() => {
    let result = clientes.filter(c => 
      !termo || 
      c.nome.toLowerCase().includes(termo.toLowerCase()) || 
      (c.cpf && c.cpf.includes(termo))
    )

    return result.sort((a, b) => {
      let valA: any = a[orderBy as keyof Cliente] || ''
      let valB: any = b[orderBy as keyof Cliente] || ''

      if (valA < valB) return orderDir === 'asc' ? -1 : 1
      if (valA > valB) return orderDir === 'asc' ? 1 : -1
      return 0
    })
  }, [clientes, termo, orderBy, orderDir])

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
          <h1 className="text-2xl font-black text-white uppercase tracking-tighter">Gestão de Clientes</h1>
          <p className="text-white/40 text-xs mt-0.5">
            <span className="text-accent font-bold">{clientes.length}</span> clientes na base
          </p>
        </div>
        <button onClick={() => abrirForm()} className="flex items-center gap-2 h-10 px-6 bg-accent hover:bg-accent/90 text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all shadow-lg shadow-accent/20">
          <Plus size={18} /> Novo Cliente
        </button>
      </div>

      {/* FILTRO */}
      <div className="bg-bg-card border border-border p-4 rounded-2xl">
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" />
          <input 
            value={termo} 
            onChange={e => setTermo(e.target.value)} 
            placeholder="Buscar por nome ou CPF..." 
            className="w-full h-11 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all placeholder:text-white/20" 
          />
        </div>
      </div>

      <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1">
        <div className="overflow-x-auto h-full">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-sidebar/80 sticky top-0 z-10">
                <SortHeader col="nome" label="Nome do Cliente" />
                <SortHeader col="cpf" label="CPF" />
                <SortHeader col="telefone" label="Contato" className="w-48" />
                <SortHeader col="email" label="E-mail" />
                <SortHeader col="saldo_vale_troca" label="Vale-Troca" align="right" />
                <th className="text-center px-6 py-4 text-text-secondary font-black uppercase text-[10px] tracking-widest w-24">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-32 text-text-muted">
                    <div className="flex flex-col items-center gap-4 opacity-20">
                      <Users size={64} />
                      <p className="text-xl font-black uppercase tracking-tighter">Nenhum cliente</p>
                    </div>
                  </td>
                </tr>
              ) : filtrados.map(c => (
                <tr key={c.id} className="hover:bg-white/10 border-y border-transparent hover:border-white/5 transition-all group cursor-default">
                  <td className="px-6 py-4">
                    <p className="font-bold text-text-primary text-sm group-hover:text-accent transition-colors">{c.nome}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-[11px] font-mono text-white/30 tracking-tight">{c.cpf ? formatarCPF(c.cpf) : '—'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs text-text-secondary font-bold">{c.telefone ? formatarTelefone(c.telefone) : '—'}</span>
                  </td>
                  <td className="px-6 py-4 text-text-muted text-xs">
                    {c.email || '—'}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="text-sm font-black text-accent-light">{formatarMoeda(c.saldo_vale_troca)}</span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {/* Botões agora sempre visíveis */}
                    <div className="flex items-center justify-center gap-2 transition-all">
                      <button onClick={() => abrirHistorico(c)} title="Histórico e Vale-Troca" className="p-2 text-white/30 hover:text-info hover:bg-info/10 rounded-xl transition-all">
                        <History size={18} />
                      </button>
                      <button onClick={() => abrirForm(c)} title="Editar Cliente" className="p-2 text-white/30 hover:text-accent hover:bg-accent/10 rounded-xl transition-all">
                        <Edit size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-md animate-fade-in shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-black text-white uppercase tracking-tight">{editando ? 'Editar' : 'Novo'} Cliente</h3>
              <button onClick={() => setShowForm(false)} className="text-text-muted hover:text-white transition-colors"><X size={24} /></button>
            </div>
            <div className="space-y-4">
              {[{ key: 'nome', label: 'Nome Completo *' }, { key: 'cpf', label: 'CPF' }, { key: 'telefone', label: 'Telefone' }, { key: 'email', label: 'E-mail', type: 'email' }, { key: 'data_nascimento', label: 'Data de Nascimento', type: 'date' }, { key: 'endereco', label: 'Endereço' }].map(f => (
                <div key={f.key}>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5">{f.label}</label>
                  <input 
                    type={f.type || 'text'} 
                    value={(form as any)[f.key]} 
                    onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} 
                    className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none" 
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setShowForm(false)} className="flex-1 h-11 border border-border text-text-secondary rounded-xl hover:bg-white/5 text-xs font-bold uppercase transition-all">Cancelar</button>
              <button onClick={salvar} className="flex-1 h-11 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all">Salvar Cliente</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Histórico e Vale-Troca */}
      {showHistory && editando && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-2xl animate-fade-in shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-black text-white uppercase tracking-tight">Detalhes do Cliente</h3>
                <p className="text-sm text-accent font-bold">{editando.nome}</p>
              </div>
              <button onClick={() => setShowHistory(false)} className="text-text-muted hover:text-white transition-colors"><X size={24} /></button>
            </div>
            
            <div className="grid grid-cols-3 gap-6 mb-6 shrink-0">
              <div className="col-span-1 bg-bg-sidebar border border-border rounded-2xl p-5">
                <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Saldo Vale-Troca</p>
                <p className="text-2xl font-black text-accent-light mb-6 tracking-tight">{formatarMoeda(editando.saldo_vale_troca)}</p>
                
                <div className="pt-5 border-t border-white/5">
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-2">Adicionar Saldo</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-success" />
                      <input type="number" step="0.01" value={addValeForm} onChange={e => setAddValeForm(e.target.value)} placeholder="0.00" className="w-full h-10 pl-8 pr-2 bg-bg-input border border-border rounded-xl text-white text-sm font-bold focus:border-success outline-none" />
                    </div>
                    <button onClick={adicionarVale} disabled={!addValeForm} className="h-10 px-4 bg-success hover:bg-success/80 disabled:opacity-50 text-[#1B5E20] rounded-xl text-[10px] font-black uppercase transition-all">Add</button>
                  </div>
                </div>
              </div>

              <div className="col-span-2 bg-bg-sidebar border border-border rounded-2xl p-5 flex flex-col overflow-hidden">
                <h4 className="text-xs font-black text-white uppercase tracking-widest mb-4 flex items-center gap-2"><History size={16} className="text-accent" /> Histórico de Compras</h4>
                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                  {historico.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full opacity-20 py-10">
                      <History size={32} />
                      <p className="text-xs font-bold uppercase mt-2">Nenhuma compra registrada</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {historico.map(v => (
                        <div key={v.id} className="flex justify-between items-center p-4 bg-bg-card border border-border rounded-xl group hover:border-accent/30 transition-all">
                          <div>
                            <p className="font-mono text-accent text-xs font-bold">{v.numero}</p>
                            <p className="text-[10px] text-text-muted font-medium">{formatarDataHora(v.data_hora)}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-white text-sm">{formatarMoeda(v.total)}</p>
                            <p className="text-[9px] text-success font-black uppercase tracking-widest">{v.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
