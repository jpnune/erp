import { useState, useEffect } from 'react'
import { invoke } from '@/utils/api'
import { formatarCPF, formatarTelefone, formatarMoeda, formatarDataHora } from '@/utils/formatters'
import type { Cliente } from '@/types'
import { Users, Plus, Search, Edit, X, History, DollarSign } from 'lucide-react'

interface VendaHistorico {
  id: number; numero: string; data_hora: string; total: number; status: string
}

export default function Clientes() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [termo, setTermo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<Cliente | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [historico, setHistorico] = useState<VendaHistorico[]>([])
  const [form, setForm] = useState({ nome: '', cpf: '', telefone: '', email: '', data_nascimento: '', endereco: '' })
  const [addValeForm, setAddValeForm] = useState('')

  useEffect(() => { load() }, [])

  async function load() {
    const res = await invoke<Cliente[]>('clientes:listar', { termo })
    setClientes(res || [])
  }

  function abrirForm(c?: Cliente) {
    if (c) { setEditando(c); setForm({ nome: c.nome, cpf: c.cpf || '', telefone: c.telefone || '', email: c.email || '', data_nascimento: c.data_nascimento || '', endereco: c.endereco || '' }) }
    else { setEditando(null); setForm({ nome: '', cpf: '', telefone: '', email: '', data_nascimento: '', endereco: '' }) }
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
    // Usar o mesmo endpoint de atualizar para aumentar o saldo (na vida real isso seria uma transação auditável)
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

  const filtrados = clientes.filter(c => !termo || c.nome.toLowerCase().includes(termo.toLowerCase()) || (c.cpf && c.cpf.includes(termo)))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-text-primary">Clientes</h1><p className="text-text-secondary text-sm mt-1">{clientes.length} clientes cadastrados</p></div>
        <button onClick={() => abrirForm()} className="flex items-center gap-2 h-10 px-4 bg-accent hover:bg-accent-hover text-white rounded-xl text-sm font-medium transition-colors"><Plus size={16} /> Novo Cliente</button>
      </div>
      <div className="relative">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
        <input value={termo} onChange={e => setTermo(e.target.value)} placeholder="Buscar por nome ou CPF..." className="w-full h-11 pl-11 pr-4 bg-bg-input border border-border rounded-xl text-text-primary text-sm" />
      </div>
      <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border bg-bg-sidebar">
            <th className="text-left px-4 py-3 text-text-secondary font-medium">Nome</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">CPF</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">Telefone</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">E-mail</th>
            <th className="text-right px-4 py-3 text-text-secondary font-medium">Vale-Troca</th>
            <th className="text-center px-4 py-3 text-text-secondary font-medium">Ações</th>
          </tr></thead>
          <tbody className="divide-y divide-border/50">
            {filtrados.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-text-muted"><Users size={32} className="mx-auto mb-2 opacity-30" />Nenhum cliente encontrado</td></tr>
            ) : filtrados.map(c => (
              <tr key={c.id} className="hover:bg-bg-hover/50">
                <td className="px-4 py-3 font-medium text-text-primary">{c.nome}</td>
                <td className="px-4 py-3 text-text-secondary font-mono text-xs">{c.cpf ? formatarCPF(c.cpf) : '—'}</td>
                <td className="px-4 py-3 text-text-secondary">{c.telefone ? formatarTelefone(c.telefone) : '—'}</td>
                <td className="px-4 py-3 text-text-secondary">{c.email || '—'}</td>
                <td className="px-4 py-3 text-right text-accent-light font-medium">{formatarMoeda(c.saldo_vale_troca)}</td>
                <td className="px-4 py-3 text-center flex items-center justify-center gap-3">
                  <button onClick={() => abrirHistorico(c)} title="Histórico e Vale-Troca" className="text-text-muted hover:text-info"><History size={16} /></button>
                  <button onClick={() => abrirForm(c)} title="Editar Cliente" className="text-text-muted hover:text-accent-light"><Edit size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-md animate-fade-in">
            <div className="flex items-center justify-between mb-6"><h3 className="text-lg font-bold text-text-primary">{editando ? 'Editar' : 'Novo'} Cliente</h3><button onClick={() => setShowForm(false)} className="text-text-muted hover:text-text-primary"><X size={20} /></button></div>
            <div className="space-y-4">
              {[{ key: 'nome', label: 'Nome *' }, { key: 'cpf', label: 'CPF' }, { key: 'telefone', label: 'Telefone' }, { key: 'email', label: 'E-mail', type: 'email' }, { key: 'data_nascimento', label: 'Data de Nascimento', type: 'date' }, { key: 'endereco', label: 'Endereço' }].map(f => (
                <div key={f.key}><label className="block text-xs font-medium text-text-secondary mb-1">{f.label}</label><input type={f.type || 'text'} value={form[f.key as keyof typeof form]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" /></div>
              ))}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowForm(false)} className="flex-1 h-10 border border-border text-text-secondary rounded-xl hover:bg-bg-hover text-sm">Cancelar</button>
              <button onClick={salvar} className="flex-1 h-10 bg-accent hover:bg-accent-hover text-white rounded-xl text-sm font-medium">Salvar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Histórico e Vale-Troca */}
      {showHistory && editando && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-2xl animate-fade-in max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-text-primary">Detalhes do Cliente</h3>
                <p className="text-sm text-text-secondary">{editando.nome}</p>
              </div>
              <button onClick={() => setShowHistory(false)} className="text-text-muted hover:text-text-primary"><X size={20} /></button>
            </div>
            
            <div className="grid grid-cols-3 gap-4 mb-6 shrink-0">
              <div className="col-span-1 bg-bg-sidebar border border-border rounded-xl p-4">
                <p className="text-xs text-text-muted mb-1">Saldo Vale-Troca</p>
                <p className="text-2xl font-bold text-accent-light mb-4">{formatarMoeda(editando.saldo_vale_troca)}</p>
                
                <div className="pt-4 border-t border-border">
                  <label className="block text-xs font-medium text-text-secondary mb-2">Adicionar Saldo Manulmente</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <DollarSign size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input type="number" step="0.01" value={addValeForm} onChange={e => setAddValeForm(e.target.value)} placeholder="0.00" className="w-full h-9 pl-7 pr-2 bg-bg-input border border-border rounded-lg text-text-primary text-sm" />
                    </div>
                    <button onClick={adicionarVale} disabled={!addValeForm} className="h-9 px-3 bg-success hover:bg-success/80 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition-colors">Add</button>
                  </div>
                </div>
              </div>

              <div className="col-span-2 bg-bg-sidebar border border-border rounded-xl p-4 flex flex-col overflow-hidden">
                <h4 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2"><History size={16} /> Histórico de Compras</h4>
                <div className="flex-1 overflow-y-auto">
                  {historico.length === 0 ? (
                    <p className="text-sm text-text-muted text-center py-6">Nenhuma compra registrada.</p>
                  ) : (
                    <div className="space-y-2">
                      {historico.map(v => (
                        <div key={v.id} className="flex justify-between items-center p-3 bg-bg-card border border-border rounded-lg text-sm">
                          <div>
                            <p className="font-mono text-accent-light text-xs">{v.numero}</p>
                            <p className="text-xs text-text-muted">{formatarDataHora(v.data_hora)}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium text-text-primary">{formatarMoeda(v.total)}</p>
                            <p className="text-[10px] text-success capitalize">{v.status}</p>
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
