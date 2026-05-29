import { useState, useEffect, useMemo } from 'react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import { formatarTelefone, formatarMoeda, formatarDataHora } from '@/utils/formatters'
import type { Cliente } from '@/types'
import { Users, Plus, Search, Edit, X, History, DollarSign, ArrowUp, ArrowDown, ArrowUpDown, ChevronDown } from 'lucide-react'

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]

interface VendaHistorico {
  id: number; numero: string; data_hora: string; total: number; status: string
}

type OrderBy = 'nome' | 'cpf' | 'saldo_vale_troca' | 'saldo_cashback' | 'email' | 'telefone' | 'bairro'
type OrderDir = 'asc' | 'desc'

export default function Clientes() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [termo, setTermo] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editando, setEditando] = useState<Cliente | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [historico, setHistorico] = useState<VendaHistorico[]>([])
  const [form, setForm] = useState({ 
    nome: '', cpf: '', telefone: '', telefones: [''], email: '', data_nascimento: '', 
    logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '', cep: '',
    saldo_cashback: 0
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [addValeForm, setAddValeForm] = useState('')

  // Estados de Ordenação
  const [orderBy, setOrderBy] = useState<OrderBy>('nome')
  const [orderDir, setOrderDir] = useState<OrderDir>('asc')

  useEffect(() => { 
    load() 
  }, [termo]) // Recarregar sempre que a busca mudar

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
    setErrors({})
    if (c) { 
      setEditando(c)
      const tels = c.telefone ? c.telefone.split('; ') : ['']
      setForm({ 
        nome: c.nome, 
        cpf: c.cpf || '', 
        telefone: c.telefone || '', 
        telefones: tels,
        email: c.email || '', 
        data_nascimento: c.data_nascimento || '', 
        logradouro: c.logradouro || '',
        numero: c.numero || '',
        complemento: c.complemento || '',
        bairro: c.bairro || '',
        cidade: c.cidade || '',
        estado: c.estado || '',
        cep: c.cep || '',
        saldo_cashback: c.saldo_cashback || 0
      }) 
    } else { 
      setEditando(null)
      setForm({ 
        nome: '', cpf: '', telefone: '', telefones: [''], email: '', data_nascimento: '', 
        logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '', cep: '',
        saldo_cashback: 0
      }) 
    }
    setShowForm(true)
  }

  async function abrirHistorico(c: Cliente) {
    setEditando(c)
    const res = await invoke<VendaHistorico[]>('clientes:historico-compras', { clienteId: c.id })
    setHistorico(res || [])
    setShowHistory(true)
    setAddValeForm('')
  }

  async function adicionarVale() {
    if (!editando || !addValeForm) return
    const valor = parseFloat(addValeForm)
    if (isNaN(valor) || valor <= 0) return
    
    // Usar o canal correto que implementamos no backend
    await invoke('clientes:adicionarVale', { 
      clienteId: editando.id, 
      valor, 
      motivo: 'Adição manual via gestão' 
    })
    
    setAddValeForm('')
    load() // Recarrega a lista principal
    
    // Atualiza o estado local para refletir no modal imediatamente
    setEditando({ ...editando, saldo_vale_troca: editando.saldo_vale_troca + valor })
    
    // Opcional: Recarregar histórico se tivéssemos uma lista de movimentações de vale aqui
  }

  function validar() {
    const e: Record<string, string> = {}
    
    if (!form.nome.trim()) e.nome = 'Nome é obrigatório'
    
    // CPF: exatamente 11 dígitos
    const cpfLimpo = form.cpf.replace(/\D/g, '')
    if (form.cpf && cpfLimpo.length !== 11) e.cpf = 'CPF deve ter 11 dígitos'

    // Telefone: exatamente 11 dígitos por número
    form.telefones.forEach((tel, i) => {
      const telLimpo = tel.replace(/\D/g, '')
      if (tel && telLimpo.length !== 11) e[`telefone_${i}`] = 'Telefone deve ter 11 dígitos'
    })

    // Data Nascimento: > 1900 e >= 18 anos
    if (form.data_nascimento) {
      const partes = form.data_nascimento.split('-')
      const ano = parseInt(partes[0])
      const mes = parseInt(partes[1])
      const dia = parseInt(partes[2])

      if (ano < 1900) e.data_nascimento = 'Ano deve ser maior que 1900'
      if (mes < 1 || mes > 12) e.data_nascimento = 'Mês inválido'
      if (dia < 1 || dia > 31) e.data_nascimento = 'Dia inválido'
      
      const data = new Date(ano, mes - 1, dia)
      if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) {
        e.data_nascimento = 'Data inexistente (ex: 31 de abril)'
      }

      const hoje = new Date()
      let idade = hoje.getFullYear() - ano
      const m = hoje.getMonth() - (mes - 1)
      if (m < 0 || (m === 0 && hoje.getDate() < dia)) idade--
      
      if (idade < 18) e.data_nascimento = 'Cliente deve ter mais de 18 anos'
    }

    // Numero: somente numeros
    if (form.numero && !/^\d+$/.test(form.numero)) e.numero = 'Número deve conter apenas dígitos'

    // CEP: 8 digitos
    const cepLimpo = form.cep.replace(/\D/g, '')
    if (form.cep && cepLimpo.length !== 8) e.cep = 'CEP deve ter 8 dígitos'

    setErrors(e)
    return Object.keys(e).length === 0
  }

  function sanitizar(val: string, max = 100) {
    // Remove tags HTML/Script para segurança e limita tamanho
    return val.replace(/<[^>]*>?/gm, '').substring(0, max)
  }

  async function salvar() {
    if (!validar()) return

    const dadosParaSalvar = {
      ...form,
      nome: sanitizar(form.nome),
      logradouro: sanitizar(form.logradouro),
      bairro: sanitizar(form.bairro),
      cidade: sanitizar(form.cidade),
      estado: form.estado,
      complemento: sanitizar(form.complemento, 50),
      telefone: form.telefones.filter(t => t.trim() !== '').join('; ')
    }

    let res;
    if (editando) res = await invoke<{sucesso: boolean, erro?: string}>('clientes:atualizar', { id: editando.id, dados: dadosParaSalvar })
    else res = await invoke<{sucesso: boolean, erro?: string}>('clientes:criar', dadosParaSalvar)
    
    if (res && !res.sucesso) {
      toast.error(res.erro || 'Erro ao salvar cliente');
      return;
    }

    setShowForm(false);
    await load();
  }

  // Lógica de Filtragem e Ordenação Combinada
  const filtrados = useMemo(() => {
    let result = clientes.filter(c => 
      !termo || 
      c.nome.toLowerCase().includes(termo.toLowerCase()) || 
      (c.cpf && c.cpf.includes(termo))
    )

    return result.sort((a, b) => {
      let valA: any = a[orderBy as keyof Cliente] || 0
      let valB: any = b[orderBy as keyof Cliente] || 0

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
            placeholder="Buscar por nome..." 
            className="w-full h-11 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all placeholder:text-white/20" 
          />
        </div>
      </div>

      <div className="bg-bg-card border border-border rounded-2xl overflow-hidden shadow-2xl flex-1">
        <div className="overflow-auto max-h-[calc(100vh-270px)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-sidebar/80 sticky top-0 z-10">
                <SortHeader col="nome" label="Nome do Cliente" />
                <SortHeader col="telefone" label="Contato" className="w-48" />
                <SortHeader col="bairro" label="Bairro" />
                <SortHeader col="saldo_vale_troca" label="Vale-Troca" align="right" />
                <SortHeader col="saldo_cashback" label="Cashback" align="right" />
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
                  <td className="px-6 py-4 min-w-0 max-w-[220px]">
                    <p className="font-bold text-text-primary text-sm group-hover:text-accent transition-colors truncate" title={c.nome}>{c.nome}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs text-text-secondary font-bold">{c.telefone ? formatarTelefone(c.telefone) : '—'}</span>
                  </td>
                  <td className="px-6 py-4 text-text-muted text-xs">
                    {c.bairro || '—'}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="text-sm font-black text-accent-light">{formatarMoeda(c.saldo_vale_troca)}</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="text-sm font-black text-success">{formatarMoeda(c.saldo_cashback)}</span>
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-bg-card border border-border rounded-3xl p-8 w-full max-w-2xl animate-fade-in shadow-2xl overflow-y-auto max-h-[95vh] custom-scrollbar">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="text-2xl font-black text-white uppercase tracking-tight">{editando ? 'Editar' : 'Novo'} Cliente</h3>
                <p className="text-xs text-text-muted uppercase font-bold tracking-widest mt-1">Informações Cadastrais</p>
              </div>
              <button onClick={() => setShowForm(false)} className="w-10 h-10 flex items-center justify-center bg-white/5 hover:bg-white/10 text-white rounded-xl transition-all"><X size={20} /></button>
            </div>
            
            <div className="space-y-8">
              {/* Grupo 1: Informações Básicas */}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Nome Completo *</label>
                  <input id="input-cliente-nome" value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} className={`w-full h-12 px-4 bg-bg-input border ${errors.nome ? 'border-error' : 'border-border'} rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all shadow-inner`} />
                  {errors.nome && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.nome}</p>}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">CPF</label>
                  <input 
                    value={form.cpf} 
                    onChange={e => {
                      const v = e.target.value.replace(/\D/g, '').substring(0, 11)
                      setForm(p => ({ ...p, cpf: v }))
                    }} 
                    placeholder="00000000000" 
                    className={`w-full h-12 px-4 bg-bg-input border ${errors.cpf ? 'border-error' : 'border-border'} rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all`} 
                    id="input-cliente-cpf"
                  />
                  {errors.cpf && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.cpf}</p>}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1 flex justify-between items-center">
                    Telefones
                    <button 
                      onClick={() => setForm(p => ({ ...p, telefones: [...p.telefones, ''] }))}
                      className="p-1 text-accent hover:bg-accent/10 rounded-lg transition-all"
                      title="Adicionar outro contato"
                    >
                      <Plus size={14} strokeWidth={3} />
                    </button>
                  </label>
                  <div className="space-y-2">
                    {form.telefones.map((tel, idx) => (
                      <div key={idx} className="flex flex-col gap-1">
                        <div className="flex gap-2">
                          <input 
                            value={tel} 
                            onChange={e => {
                              const v = e.target.value.replace(/\D/g, '').substring(0, 11)
                              const newTels = [...form.telefones]
                              newTels[idx] = v
                              setForm(p => ({ ...p, telefones: newTels }))
                            }} 
                            placeholder="00000000000"
                            className={`flex-1 h-12 px-4 bg-bg-input border ${errors[`telefone_${idx}`] ? 'border-error' : 'border-border'} rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all`} 
                            id={`input-cliente-telefone-${idx}`}
                          />
                          {form.telefones.length > 1 && (
                            <button 
                              onClick={() => {
                                const newTels = form.telefones.filter((_, i) => i !== idx)
                                setForm(p => ({ ...p, telefones: newTels }))
                              }}
                              className="w-12 h-12 flex items-center justify-center bg-white/5 hover:bg-error/10 text-text-muted hover:text-error rounded-xl transition-all"
                            >
                              <X size={18} />
                            </button>
                          )}
                        </div>
                        {errors[`telefone_${idx}`] && <p className="text-[10px] text-error font-bold ml-1 uppercase">{errors[`telefone_${idx}`]}</p>}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Data de Nascimento</label>
                  <input id="input-cliente-data-nasc" type="date" value={form.data_nascimento} onChange={e => setForm(p => ({ ...p, data_nascimento: e.target.value }))} className={`w-full h-12 px-4 bg-bg-input border ${errors.data_nascimento ? 'border-error' : 'border-border'} rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all`} />
                  {errors.data_nascimento && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.data_nascimento}</p>}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">E-mail</label>
                  <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Saldo Cashback (R$)</label>
                  <input type="number" step="0.01" value={form.saldo_cashback} onChange={e => setForm(p => ({ ...p, saldo_cashback: parseFloat(e.target.value) || 0 }))} className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-bold focus:border-accent outline-none transition-all" />
                </div>
              </div>

              {/* Grupo 2: Endereço */}
              <div className="pt-6 border-t border-white/5">
                <p className="text-[10px] font-black text-accent uppercase tracking-widest mb-6 flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" /> Endereço Completo
                </p>
                
                <div className="grid grid-cols-6 gap-4">
                  <div className="col-span-4">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Logradouro (Rua/Av)</label>
                    <input value={form.logradouro} onChange={e => setForm(p => ({ ...p, logradouro: e.target.value }))} className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Número</label>
                    <input 
                      value={form.numero} 
                      onChange={e => {
                        const v = e.target.value.replace(/\D/g, '')
                        setForm(p => ({ ...p, numero: v }))
                      }} 
                      className={`w-full h-12 px-4 bg-bg-input border ${errors.numero ? 'border-error' : 'border-border'} rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all`} 
                    />
                    {errors.numero && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.numero}</p>}
                  </div>
                  
                  <div className="col-span-3">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Complemento</label>
                    <input value={form.complemento} onChange={e => setForm(p => ({ ...p, complemento: e.target.value }))} className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all" />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Bairro</label>
                    <input value={form.bairro} onChange={e => setForm(p => ({ ...p, bairro: e.target.value }))} className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all" />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Cidade</label>
                    <input value={form.cidade} onChange={e => setForm(p => ({ ...p, cidade: e.target.value }))} className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">Estado (UF)</label>
                    <div className="relative">
                      <select 
                        value={form.estado} 
                        onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} 
                        className="w-full h-12 pl-4 pr-10 bg-bg-input border border-border rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all appearance-none cursor-pointer"
                      >
                        <option value="">Selecione...</option>
                        {UFS.map(uf => (
                          <option key={uf} value={uf} className="bg-bg-card">{uf}</option>
                        ))}
                      </select>
                      <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-text-muted uppercase mb-1.5 ml-1">CEP</label>
                    <input 
                      value={form.cep} 
                      onChange={e => {
                        const v = e.target.value.replace(/\D/g, '').substring(0, 8)
                        setForm(p => ({ ...p, cep: v }))
                      }} 
                      placeholder="00000000" 
                      className={`w-full h-12 px-4 bg-bg-input border ${errors.cep ? 'border-error' : 'border-border'} rounded-xl text-white text-sm font-medium focus:border-accent outline-none transition-all`} 
                    />
                    {errors.cep && <p className="text-[10px] text-error font-bold mt-1 ml-1 uppercase">{errors.cep}</p>}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-4 mt-12 pt-8 border-t border-white/5">
              <button onClick={() => setShowForm(false)} className="flex-1 h-14 border border-border text-text-secondary rounded-2xl hover:bg-white/5 text-xs font-black uppercase transition-all tracking-widest">Cancelar</button>
              <button id="btn-cliente-salvar" onClick={salvar} className="flex-[2] h-14 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-2xl text-xs font-black uppercase transition-all shadow-xl shadow-accent/20 tracking-widest">Confirmar e Salvar</button>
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
              <div className="col-span-1 flex flex-col gap-4">
                <div className="bg-bg-sidebar border border-border rounded-2xl p-5">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Saldo Vale-Troca</p>
                  <p id="saldo-vale-troca-modal" className="text-2xl font-black text-accent-light mb-4 tracking-tight">{formatarMoeda(editando.saldo_vale_troca)}</p>
                  
                  <div className="pt-4 border-t border-white/5">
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

                <div className="bg-bg-sidebar border border-border rounded-2xl p-5">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Saldo Cashback</p>
                  <p className="text-2xl font-black text-success tracking-tight">{formatarMoeda(editando.saldo_cashback)}</p>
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
