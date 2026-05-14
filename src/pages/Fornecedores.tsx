import { useState, useEffect } from 'react'
import { invoke } from '@/utils/api'
import { formatarCNPJ } from '@/utils/formatters'
import type { Fornecedor } from '@/types'
import { Truck, Plus, Edit, X } from 'lucide-react'

export default function Fornecedores() {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<Fornecedor | null>(null)
  const [form, setForm] = useState({ nome: '', cnpj: '', contato: '', telefone: '', email: '', endereco: '', condicoes_pagamento: '' })

  useEffect(() => { load() }, [])

  async function load() {
    const res = await invoke<Fornecedor[]>('fornecedores:listar')
    setFornecedores(res || [])
  }

  function abrirForm(f?: Fornecedor) {
    if (f) { setEditando(f); setForm({ nome: f.nome, cnpj: f.cnpj || '', contato: f.contato || '', telefone: f.telefone || '', email: f.email || '', endereco: f.endereco || '', condicoes_pagamento: f.condicoes_pagamento || '' }) }
    else { setEditando(null); setForm({ nome: '', cnpj: '', contato: '', telefone: '', email: '', endereco: '', condicoes_pagamento: '' }) }
    setShowForm(true)
  }

  async function salvar() {
    if (editando) await invoke('fornecedores:atualizar', { id: editando.id, dados: form })
    else await invoke('fornecedores:criar', form)
    setShowForm(false); load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-text-primary">Fornecedores</h1><p className="text-text-secondary text-sm mt-1">{fornecedores.length} fornecedores cadastrados</p></div>
        <button onClick={() => abrirForm()} className="flex items-center gap-2 h-10 px-4 bg-accent hover:bg-accent-hover text-white rounded-xl text-sm font-medium transition-colors"><Plus size={16} /> Novo Fornecedor</button>
      </div>
      <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border bg-bg-sidebar">
            <th className="text-left px-4 py-3 text-text-secondary font-medium">Nome</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">CNPJ</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">Contato</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">Telefone</th>
            <th className="text-left px-4 py-3 text-text-secondary font-medium">Condições</th>
            <th className="text-center px-4 py-3 text-text-secondary font-medium">Ações</th>
          </tr></thead>
          <tbody className="divide-y divide-border/50">
            {fornecedores.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-text-muted"><Truck size={32} className="mx-auto mb-2 opacity-30" />Nenhum fornecedor</td></tr>
            ) : fornecedores.map(f => (
              <tr key={f.id} className="hover:bg-bg-hover/50">
                <td className="px-4 py-3 font-medium text-text-primary">{f.nome}</td>
                <td className="px-4 py-3 text-text-secondary font-mono text-xs">{f.cnpj ? formatarCNPJ(f.cnpj) : '—'}</td>
                <td className="px-4 py-3 text-text-secondary">{f.contato || '—'}</td>
                <td className="px-4 py-3 text-text-secondary">{f.telefone || '—'}</td>
                <td className="px-4 py-3 text-text-secondary">{f.condicoes_pagamento || '—'}</td>
                <td className="px-4 py-3 text-center"><button onClick={() => abrirForm(f)} className="text-text-muted hover:text-accent-light"><Edit size={16} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-md animate-fade-in">
            <div className="flex items-center justify-between mb-6"><h3 className="text-lg font-bold text-text-primary">{editando ? 'Editar' : 'Novo'} Fornecedor</h3><button onClick={() => setShowForm(false)} className="text-text-muted hover:text-text-primary"><X size={20} /></button></div>
            <div className="space-y-4">
              {[{ key: 'nome', label: 'Razão Social *' }, { key: 'cnpj', label: 'CNPJ' }, { key: 'contato', label: 'Contato' }, { key: 'telefone', label: 'Telefone' }, { key: 'email', label: 'E-mail' }, { key: 'endereco', label: 'Endereço' }, { key: 'condicoes_pagamento', label: 'Condições de Pagamento' }].map(f => (
                <div key={f.key}><label className="block text-xs font-medium text-text-secondary mb-1">{f.label}</label><input value={form[f.key as keyof typeof form]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" /></div>
              ))}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowForm(false)} className="flex-1 h-10 border border-border text-text-secondary rounded-xl hover:bg-bg-hover text-sm">Cancelar</button>
              <button onClick={salvar} className="flex-1 h-10 bg-accent hover:bg-accent-hover text-white rounded-xl text-sm font-medium">Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
