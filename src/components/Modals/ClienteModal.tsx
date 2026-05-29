import { useState, useEffect } from 'react'
import { X, Plus } from 'lucide-react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import type { Cliente } from '@/types'

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']

interface ClienteModalProps {
  isOpen: boolean
  onClose: () => void
  onSaveSuccess: () => void
  cliente: Cliente | null
}

export default function ClienteModal({ isOpen, onClose, onSaveSuccess, cliente }: ClienteModalProps) {
  const [form, setForm] = useState({
    nome: '', cpf: '', telefones: [''], email: '', data_nascimento: '',
    logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '', cep: '',
    saldo_cashback: 0
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setErrors({})
      if (cliente) {
        setForm({
          nome: cliente.nome || '', cpf: cliente.cpf || '',
          telefones: cliente.telefone ? cliente.telefone.split('; ') : [''],
          email: cliente.email || '', data_nascimento: cliente.data_nascimento || '',
          logradouro: cliente.logradouro || '', numero: cliente.numero || '',
          complemento: cliente.complemento || '', bairro: cliente.bairro || '',
          cidade: cliente.cidade || '', estado: cliente.estado || '', cep: cliente.cep || '',
          saldo_cashback: cliente.saldo_cashback || 0
        })
      } else {
        setForm({
          nome: '', cpf: '', telefones: [''], email: '', data_nascimento: '',
          logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '', cep: '',
          saldo_cashback: 0
        })
      }
    }
  }, [isOpen, cliente])

  if (!isOpen) return null

  const validar = () => {
    const e: Record<string, string> = {}
    if (!form.nome.trim()) e.nome = 'Nome é obrigatório'
    if (form.cpf && form.cpf.replace(/\D/g, '').length !== 11) e.cpf = 'CPF deve ter 11 dígitos'
    form.telefones.forEach((tel, i) => {
      if (tel && tel.replace(/\D/g, '').length !== 11) e[`telefone_${i}`] = 'Telefone deve ter 11 dígitos'
    })
    if (form.cep && form.cep.replace(/\D/g, '').length !== 8) e.cep = 'CEP deve ter 8 dígitos'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const sanitizar = (val: string, max = 100) => val.replace(/<[^>]*>?/gm, '').substring(0, max)

  const salvar = async () => {
    if (!validar()) return
    setLoading(true)
    const dados = {
      ...form,
      nome: sanitizar(form.nome), logradouro: sanitizar(form.logradouro),
      bairro: sanitizar(form.bairro), cidade: sanitizar(form.cidade),
      estado: form.estado, complemento: sanitizar(form.complemento, 50),
      telefone: form.telefones.filter(t => t.trim() !== '').join('; ')
    }

    try {
      const res = cliente 
        ? await invoke<{sucesso: boolean, erro?: string}>('clientes:atualizar', { id: cliente.id, dados })
        : await invoke<{sucesso: boolean, erro?: string}>('clientes:criar', dados)
      
      if (res && !res.sucesso) {
        toast.error(res.erro || 'Erro ao salvar cliente')
      } else {
        toast.success(cliente ? 'Cliente atualizado!' : 'Cliente cadastrado!')
        onSaveSuccess()
        onClose()
      }
    } catch (err: any) {
      toast.error(`Erro: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-bg-card border border-border rounded-3xl p-6 w-full max-w-2xl animate-fade-in shadow-2xl overflow-y-auto max-h-[90vh] custom-scrollbar">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight">{cliente ? 'Editar' : 'Novo'} Cliente</h3>
            <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest mt-0.5">Informações Cadastrais</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-white/5 hover:bg-white/10 text-white rounded-lg transition-all"><X size={16} /></button>
        </div>
        
        <div className="space-y-6 text-left">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Nome Completo *</label>
              <input id="input-cliente-nome" value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} className={`w-full h-11 px-4 bg-bg-input border ${errors.nome ? 'border-error' : 'border-border'} rounded-xl text-white text-sm focus:border-accent outline-none`} />
              {errors.nome && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.nome}</p>}
            </div>
            <div>
              <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">CPF</label>
              <input id="input-cliente-cpf" value={form.cpf} onChange={e => setForm(p => ({ ...p, cpf: e.target.value.replace(/\D/g, '').substring(0, 11) }))} placeholder="00000000000" className={`w-full h-11 px-4 bg-bg-input border ${errors.cpf ? 'border-error' : 'border-border'} rounded-xl text-white text-sm focus:border-accent outline-none`} />
              {errors.cpf && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.cpf}</p>}
            </div>
            <div>
              <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1 flex justify-between items-center">
                Telefones
                <button onClick={() => setForm(p => ({ ...p, telefones: [...p.telefones, ''] }))} className="p-1 text-accent hover:bg-accent/10 rounded-lg"><Plus size={12} /></button>
              </label>
              <div className="space-y-2">
                {form.telefones.map((tel, idx) => (
                  <div key={idx} className="flex flex-col gap-1">
                    <div className="flex gap-2">
                      <input id={`input-cliente-telefone-${idx}`} value={tel} onChange={e => {
                        const newTels = [...form.telefones]
                        newTels[idx] = e.target.value.replace(/\D/g, '').substring(0, 11)
                        setForm(p => ({ ...p, telefones: newTels }))
                      }} placeholder="00000000000" className={`flex-1 h-11 px-4 bg-bg-input border ${errors[`telefone_${idx}`] ? 'border-error' : 'border-border'} rounded-xl text-white text-sm focus:border-accent outline-none`} />
                      {form.telefones.length > 1 && (
                        <button onClick={() => setForm(p => ({ ...p, telefones: p.telefones.filter((_, i) => i !== idx) }))} className="w-11 h-11 flex items-center justify-center bg-white/5 hover:bg-error/10 text-text-muted hover:text-error rounded-xl transition-all"><X size={16} /></button>
                      )}
                    </div>
                    {errors[`telefone_${idx}`] && <p className="text-[10px] text-error font-bold ml-1 uppercase">{errors[`telefone_${idx}`]}</p>}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Data de Nascimento</label>
              <input id="input-cliente-data-nasc" type="date" value={form.data_nascimento} onChange={e => setForm(p => ({ ...p, data_nascimento: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">E-mail</label>
              <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Saldo Cashback (R$)</label>
              <input type="number" step="0.01" value={form.saldo_cashback} onChange={e => setForm(p => ({ ...p, saldo_cashback: parseFloat(e.target.value) || 0 }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-bold focus:border-accent outline-none" />
            </div>
          </div>

          <div className="pt-4 border-t border-white/5">
            <p className="text-[10px] font-black text-accent uppercase tracking-widest mb-4">Endereço Completo</p>
            <div className="grid grid-cols-6 gap-3">
              <div className="col-span-4">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Logradouro</label>
                <input value={form.logradouro} onChange={e => setForm(p => ({ ...p, logradouro: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Número</label>
                <input value={form.numero} onChange={e => setForm(p => ({ ...p, numero: e.target.value.replace(/\D/g, '') }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Complemento</label>
                <input value={form.complemento} onChange={e => setForm(p => ({ ...p, complemento: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Bairro</label>
                <input value={form.bairro} onChange={e => setForm(p => ({ ...p, bairro: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">Cidade</label>
                <input value={form.cidade} onChange={e => setForm(p => ({ ...p, cidade: e.target.value }))} className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none" />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">UF</label>
                <select value={form.estado} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} className="w-full h-11 px-3 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none">
                  <option value="">Selecione...</option>
                  {UFS.map(uf => <option key={uf} value={uf} className="bg-bg-card">{uf}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-text-muted uppercase mb-1 ml-1">CEP</label>
                <input value={form.cep} onChange={e => setForm(p => ({ ...p, cep: e.target.value.replace(/\D/g, '').substring(0, 8) }))} placeholder="00000000" className={`w-full h-11 px-4 bg-bg-input border ${errors.cep ? 'border-error' : 'border-border'} rounded-xl text-white text-sm focus:border-accent outline-none`} />
                {errors.cep && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.cep}</p>}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-4 mt-8 pt-6 border-t border-white/5">
          <button onClick={onClose} className="flex-1 h-12 border border-border text-text-secondary rounded-xl hover:bg-white/5 text-xs font-black uppercase transition-all">Cancelar</button>
          <button id="btn-cliente-salvar" onClick={salvar} disabled={loading} className="flex-[2] h-12 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-xs font-black uppercase transition-all shadow-xl shadow-accent/20">
            {loading ? 'Salvando...' : 'Confirmar e Salvar'}
          </button>
        </div>
      </div>
    </div>
  )
}
