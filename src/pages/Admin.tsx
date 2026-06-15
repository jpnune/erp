import { useState, useEffect } from 'react'
import { invoke } from '@/utils/api'
import { useSync } from '@/hooks/useSync'
import { toast } from 'react-hot-toast'
import type { Usuario, AuditLog } from '@/types'
import { PERFIL_LABELS, formatarDataHora } from '@/utils/formatters'
import { Shield, Users, ScrollText, HardDrive, Plus, X, UserCheck, UserX, KeyRound, Pencil, Trash2, Lock, Cloud, CloudLightning, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

function mascararEmail(email: string): string {
  if (!email) return 'não configurado'
  const partes = email.split('@')
  if (partes.length !== 2) return email
  const [local, dominio] = partes
  const primeirasTres = local.substring(0, Math.min(3, local.length))
  const ultimaLetra = local.length > 0 ? local.slice(-1) : ''
  return `${primeirasTres}*****${ultimaLetra}@${dominio}`
}

export default function Admin() {
  const usuarioLogado = useAuthStore(state => state.usuario)
  const isAdmin = usuarioLogado?.perfil === 'admin'
  const isGerente = usuarioLogado?.perfil === 'gerente'
  const isAdmInicial = usuarioLogado?.id === 1
  const podeDeletar = isAdmInicial
  const [tab, setTab] = useState<'usuarios' | 'audit' | 'backup' | 'configs'>('usuarios')
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [auditLog, setAuditLog] = useState<AuditLog[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingUserId, setEditingUserId] = useState<number | null>(null)
  const [form, setForm] = useState({ nome: '', cpf: '', login: '', senha: '', email: '', perfil: 'vendedor', senha_offline: '', liberado_offline: 0 })
  const [configs, setConfigs] = useState({ nome_loja: '', endereco_loja: '', telefone_loja: '', cnpj_loja: '', sync_node_id: '1', largura_bobina_mm: '56' })
  
  // Estados de Segurança
  const [showSecurityPrompt, setShowSecurityPrompt] = useState(false)
  const [securityPassword, setSecurityPassword] = useState('')
  const [isSecurityValidated, setIsSecurityValidated] = useState(false)
  const [securityConfigs, setSecurityConfigs] = useState({
    alert_email: '',
    novaSenhaMestra: '',
    novaSenhaConfig: '',
    smtpHost: '',
    smtpPort: '',
    smtpUser: '',
    smtpPass: '',
    hasSmtpPass: false
  })

  // Estados do Supabase Sync
  const [syncStatus, setSyncStatus] = useState<{ success: string; error: string }>({ success: '', error: '' })
  const [isSyncing, setIsSyncing] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [dbUrl, setDbUrl] = useState('')

  // Observabilidade (Logs)
  const [logs, setLogs] = useState('')
  const [isLoadingLogs, setIsLoadingLogs] = useState(false)

  useEffect(() => {
    if (tab === 'usuarios') loadUsuarios()
    if (tab === 'audit') {
      loadAudit()
      if (isAdmInicial) loadLogs()
    }
    if (tab === 'backup') loadSyncStatus()
    if (tab === 'configs') loadConfigs()
  }, [tab])

  useSync(async () => {
    if (tab === 'usuarios') await loadUsuarios()
    if (tab === 'audit') {
      await loadAudit()
      if (isAdmInicial) await loadLogs()
    }
    if (tab === 'backup') await loadSyncStatus()
    if (tab === 'configs') await loadConfigs()
  })

  async function loadLogs() {
    setIsLoadingLogs(true)
    try {
      const logsTexto = await invoke<string>('logs:obter')
      setLogs(logsTexto || 'Nenhum log técnico encontrado.')
    } catch (err) {
      setLogs('Erro ao ler logs do sistema.')
    }
    setIsLoadingLogs(false)
  }

  useEffect(() => {
    if (showSecurityPrompt) {
      loadSecurityEmail()
    }
  }, [showSecurityPrompt])

  async function loadUsuarios() { setUsuarios((await invoke<Usuario[]>('usuarios:listar')) || []) }
  async function loadAudit() { setAuditLog((await invoke<AuditLog[]>('audit:listar', { limit: 200, offset: 0 })) || []) }
  
  async function loadSecurityEmail() {
    const email = await invoke<string>('seguranca:obter-email')
    const smtp = await invoke<{ smtpHost: string; smtpPort: string; smtpUser: string; hasSmtpPass: boolean }>('seguranca:obter-smtp')
    setSecurityConfigs(p => ({
      ...p,
      alert_email: email || '',
      smtpHost: smtp?.smtpHost || '',
      smtpPort: smtp?.smtpPort || '',
      smtpUser: smtp?.smtpUser || '',
      hasSmtpPass: smtp?.hasSmtpPass || false,
      smtpPass: ''
    }))
  }

  async function loadSyncStatus() {
    try {
      const res = await invoke<{ sucesso: boolean; last_success: string; last_error: string }>('sync:status')
      if (res && res.sucesso) {
        setSyncStatus({ 
          success: res.last_success || 'Nenhuma sincronização realizada ainda', 
          error: res.last_error || '' 
        })
      }
      const savedUrl = await invoke<string>('config:get', { chave: 'supabase_database_url' })
      setDbUrl(savedUrl || '')
    } catch (err) {
      console.error('Erro ao ler status de sincronização:', err)
    }
  }

  async function salvarDbUrl() {
    try {
      await invoke('config:set', { chave: 'supabase_database_url', valor: dbUrl.trim() })
      toast.success('Chave de registro salva com sucesso!')
    } catch (err: any) {
      toast.error('Erro ao salvar chave: ' + err.message)
    }
  }

  async function loadConfigs() {
    const todos = await invoke<Record<string, string>>('config:todos')
    if (todos) {
      setConfigs({
        nome_loja: todos.nome_loja || '',
        endereco_loja: todos.endereco_loja || '',
        telefone_loja: todos.telefone_loja || '',
        cnpj_loja: todos.cnpj_loja || '',
        sync_node_id: todos.sync_node_id || '1',
        largura_bobina_mm: todos.largura_bobina_mm || '56'
      })
    }
    await loadSecurityEmail()
    await loadSyncStatus()
  }

  async function dispararSincronizacao() {
    setIsSyncing(true)
    const toastId = toast.loading('Sincronizando com a nuvem, aguarde...')
    try {
      const res = await invoke<{ sucesso: boolean; registros?: number; duracao?: string; erro?: string }>('sync:agora')
      if (res && res.sucesso) {
        if (res.registros === 0) {
          toast.success('Sincronização concluída!\n\nNão existem novos registros para serem enviados.', { id: toastId })
        } else {
          toast.success(`Sincronização concluída com sucesso!\n\n👉 Enviados ${res.registros} novos registros para o Supabase.`, { id: toastId })
        }
      } else {
        toast.error(`Falha na sincronização:\n❌ ${res.erro || 'Erro desconhecido'}`, { id: toastId })
      }
      await loadSyncStatus()
    } catch (err: any) {
      toast.error(`Erro na sincronização: ${err.message}`, { id: toastId })
    } finally {
      setIsSyncing(false)
    }
  }

  async function testarConexaoSupabase() {
    setIsTesting(true)
    const toastId = toast.loading('Testando conexão com o servidor em nuvem...')
    try {
      const res = await invoke<{ sucesso: boolean; erro?: string }>('sync:testar')
      if (res && res.sucesso) {
        toast.success('Conexão com a rede de dados estabelecida! ⚡', { id: toastId })
      } else {
        toast.error(`Falha na ativação da chave:\n❌ ${res.erro || 'Verifique o código inserido e o status de sua conexão de rede.'}`, { id: toastId })
      }
    } catch (err: any) {
      toast.error(`Erro no teste: ${err.message}`, { id: toastId })
    } finally {
      setIsTesting(false)
    }
  }

  async function validarSenhaSeguranca() {
    console.log(`[1. GATILHO] Botão Acessar/Enter disparado. Enviando senha para o canal IPC...`);
    
    try {
      const ok = await invoke<boolean>('seguranca:verificar-senha-config', { senha: securityPassword.trim() })
      
      console.log(`[4. RESPOSTA] Backend confirmou: ${ok ? 'SENHA CORRETA' : 'SENHA INCORRETA'}`);
      
      if (ok) {
        console.log('[5. SUCESSO] Fechando modal e liberando configurações.');
        setIsSecurityValidated(true)
        setShowSecurityPrompt(false)
        setSecurityPassword('')
        setTab('configs')
      } else {
        console.warn('[AVISO] Senha de segurança inválida!');
        toast.error('Senha de segurança incorreta!')
      }
    } catch (err) {
      console.error('[ERRO] Falha na comunicação com o banco:', err);
    }
  }

  async function handleRedefinirSenha() {
    if (!securityConfigs.alert_email) {
      setTimeout(() => toast.error('Por favor, configure um e-mail de alerta antes de enviar a redefinição.'), 10)
      return
    }

    if (!confirm('Deseja realmente redefinir a senha de configurações e enviar as instruções para o e-mail cadastrado?')) return
    
    try {
      const res = await invoke<{ sucesso: boolean; email: string; erro?: string }>('seguranca:redefinir-via-email')
      if (res.sucesso) {
        await loadSecurityEmail()
        setTimeout(() => {
          toast.success(`Sucesso!\n\nAs instruções de redefinição foram enviadas para o e-mail cadastrado:\n👉 ${mascararEmail(res.email)}`)
          document.getElementById('input-admin-senha-seguranca')?.focus()
        }, 10)
      } else {
        setTimeout(() => toast.error('Erro ao tentar redefinir senha: ' + (res.erro || 'verifique se o e-mail está configurado corretamente.')), 10)
      }
    } catch (err) {
      console.error('Erro na redefinição:', err)
      setTimeout(() => toast.error('Falha ao comunicar com o servidor de redefinição.'), 10)
    }
  }

  async function salvarSeguranca() {
    const res = await invoke<{ sucesso: boolean; erro?: string }>('seguranca:atualizar', {
      email: securityConfigs.alert_email,
      novaSenhaMestra: securityConfigs.novaSenhaMestra || null,
      novaSenhaConfig: securityConfigs.novaSenhaConfig || null
    })
    if (res.sucesso) {
      toast.success('Configurações de segurança atualizadas!')
      setSecurityConfigs(p => ({ ...p, novaSenhaMestra: '', novaSenhaConfig: '' }))
      await loadSecurityEmail()
    } else {
      toast.error('Erro: ' + res.erro)
    }
  }

  async function salvarConfigs() {
    await invoke('config:set', { chave: 'nome_loja', valor: configs.nome_loja })
    await invoke('config:set', { chave: 'endereco_loja', valor: configs.endereco_loja })
    await invoke('config:set', { chave: 'telefone_loja', valor: configs.telefone_loja })
    await invoke('config:set', { chave: 'cnpj_loja', valor: configs.cnpj_loja })
    await invoke('config:set', { chave: 'sync_node_id', valor: configs.sync_node_id.toString() })
    await invoke('config:set', { chave: 'largura_bobina_mm', valor: configs.largura_bobina_mm })
    toast.success('Configurações salvas!')
  }

  async function salvarUsuario() {
    const loginFinal = isAdmin ? form.login : (form.login || form.cpf);
    
    if (!form.nome.trim()) {
      toast.error('O campo Nome é obrigatório.');
      return;
    }
    if (!form.cpf.trim()) {
      toast.error('O campo CPF é obrigatório.');
      return;
    }
    if (!loginFinal.trim()) {
      toast.error('O campo Login é obrigatório.');
      return;
    }
    if (!editingUserId && !form.senha.trim()) {
      toast.error('A Senha é obrigatória para novos usuários.');
      return;
    }

    let res: any;
    if (editingUserId) {
      res = await invoke('usuarios:atualizar', { id: editingUserId, dados: { nome: form.nome, cpf: form.cpf, login: loginFinal, email: form.email, senha: form.senha, perfil: form.perfil, senha_offline: form.senha_offline, liberado_offline: form.liberado_offline } })
    } else {
      res = await invoke('usuarios:criar', { ...form, login: loginFinal })
    }

    if (res && res.sucesso === false) {
      toast.error('Erro ao salvar: ' + res.erro);
      return;
    }

    setShowForm(false);
    setEditingUserId(null);
    loadUsuarios()
  }

  async function handleResetSenhaUsuario() {
    if (!editingUserId) return;
    if (!confirm('Deseja realmente redefinir a senha e enviar as instruções para o e-mail deste usuário?')) return;
    try {
      const res = await invoke<{ sucesso: boolean; mensagem?: string; erro?: string }>('usuarios:enviar-reset-senha', { id: editingUserId })
      if (res && res.sucesso) {
        toast.success(res.mensagem || 'E-mail enviado!')
      } else {
        toast.error('Erro: ' + res?.erro)
      }
    } catch (err) {
      console.error(err)
      toast.error('Falha ao redefinir senha.')
    }
  }

  async function toggleStatus(u: Usuario) {
    await invoke('usuarios:alterar-status', { id: u.id, ativo: !u.ativo })
    loadUsuarios()
  }

  async function deletarUsuario(u: Usuario) {
    if (!confirm(`Tem certeza que deseja excluir o usuário ${u.nome}?`)) return
    const res = await invoke<{ sucesso: boolean; erro?: string }>('usuarios:deletar', { id: u.id })
    if (res?.sucesso) {
      loadUsuarios()
    } else {
      toast.error(res?.erro || 'Erro ao deletar usuário.')
    }
  }

  async function criarBackup() {
    const pasta = await invoke<string | null>('backup:escolher-pasta')
    if (!pasta) return
    const res = await invoke<{ sucesso: boolean; caminho?: string; erro?: string }>('backup:criar', { pastaDestino: pasta })
    if (res.sucesso) {
      toast.success(`Backup salvo em:\n${res.caminho}`)
    } else {
      toast.error(`Erro: ${res.erro}`)
    }
  }

  async function restaurarBackup() {
    const arquivo = await invoke<string | null>('backup:escolher-arquivo')
    if (!arquivo) return
    const res = await invoke<{ sucesso: boolean; erro?: string }>('backup:restaurar', { arquivoBackup: arquivo })
    if (res.sucesso) {
      toast.success('Backup restaurado com sucesso! O aplicativo será recarregado.')
      window.location.reload()
    } else {
      toast.error(`Erro ao restaurar: ${res.erro}`)
    }
  }


  const tabs = [
    { id: 'usuarios' as const, label: 'Usuários', icon: <Users size={16} /> },
    ...(isAdmin || isGerente ? [
      { id: 'backup' as const, label: isAdmin ? 'Backup & Nuvem' : 'Sincronização', icon: <Cloud size={16} /> },
    ] : []),
    ...(isAdmin ? [
      { id: 'audit' as const, label: 'Log de Auditoria', icon: <ScrollText size={16} /> },
      { id: 'configs' as const, label: 'Configurações', icon: <Shield size={16} /> },
    ] : [])
  ]

  if (usuarioLogado?.offline) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-6 bg-bg-card border border-border rounded-2xl max-w-xl mx-auto space-y-4">
        <div className="w-16 h-16 bg-danger/10 rounded-full flex items-center justify-center text-danger">
          <Lock size={32} />
        </div>
        <h2 className="text-xl font-bold text-text-primary">Acesso Bloqueado Offline</h2>
        <p className="text-sm text-text-secondary leading-relaxed">
          Por motivos de segurança, a área de Administração não pode ser acessada enquanto o sistema estiver operando em modo offline.
        </p>
        <p className="text-xs text-text-muted">
          Conecte-se à internet para revalidar a sua sessão e obter acesso total às configurações.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-text-primary flex items-center gap-2"><Shield size={24} className="text-accent-light" /> Administração</h1><p className="text-text-secondary text-sm mt-1">Gerenciamento do sistema</p></div>

      <div className="flex gap-2 border-b border-border pb-0">
        {tabs.map(t => (
          <button 
            key={t.id} 
            id={`tab-admin-${t.id}`}
            onClick={() => {
              if (t.id === 'configs') {
                if (!isSecurityValidated) {
                  setShowSecurityPrompt(true)
                } else {
                  setTab('configs')
                }
              } else {
                setIsSecurityValidated(false)
                setTab(t.id)
              }
            }} 
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? 'border-accent text-accent-light' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* Usuários */}
      {tab === 'usuarios' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button id="btn-admin-usuario-novo" onClick={() => { setEditingUserId(null); setForm({ nome: '', cpf: '', login: '', senha: '', email: '', perfil: 'vendedor', senha_offline: '', liberado_offline: 0 }); setShowForm(true) }} className="flex items-center gap-2 h-10 px-4 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-sm font-medium"><Plus size={16} /> Novo Usuário</button>
          </div>
          <div className="bg-bg-card border border-border rounded-xl overflow-auto max-h-[calc(100vh-320px)]">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-bg-sidebar">
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Nome</th>
                {isAdmin && <th className="text-left px-4 py-3 text-text-secondary font-medium">Login</th>}
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Perfil</th>
                <th className="text-center px-4 py-3 text-text-secondary font-medium">Status</th>
                <th className="text-center px-4 py-3 text-text-secondary font-medium">Ações</th>
              </tr></thead>
              <tbody className="divide-y divide-border/50">
                {usuarios.filter(u => {
                  if (isAdmInicial) return true;
                  if (isAdmin) {
                    return u.id === usuarioLogado?.id || u.perfil === 'gerente' || u.perfil === 'vendedor';
                  }
                  if (usuarioLogado?.perfil === 'gerente') {
                    return u.id === usuarioLogado?.id || u.perfil === 'vendedor';
                  }
                  return false;
                }).map(u => (
                  <tr key={u.id} className="hover:bg-bg-hover/50">
                    <td className="px-4 py-3 font-medium text-text-primary">{u.nome}</td>
                    {isAdmin && <td className="px-4 py-3 text-text-secondary font-mono text-xs">{u.login}</td>}
                    <td className="px-4 py-3 text-text-secondary">{PERFIL_LABELS[u.perfil] || u.perfil}</td>
                    <td className="px-4 py-3 text-center"><span className={`text-xs px-2 py-0.5 rounded-full ${u.ativo ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger'}`}>{u.ativo ? 'Ativo' : 'Bloqueado'}</span></td>
                    <td className="px-4 py-3 text-center flex items-center justify-center gap-2">
                      <button onClick={() => { setEditingUserId(u.id); setForm({ nome: u.nome, cpf: u.cpf || '', login: u.login, email: u.email || '', senha: '', perfil: u.perfil, senha_offline: '', liberado_offline: u.liberado_offline || 0 }); setShowForm(true) }} title="Editar Usuário" className="text-text-muted hover:text-accent-light"><Pencil size={16} /></button>
                      {u.id !== usuarioLogado?.id && u.id !== 1 && (
                        <button onClick={() => toggleStatus(u)} title={u.ativo ? 'Bloquear' : 'Ativar'} className="text-text-muted hover:text-accent-light">{u.ativo ? <UserX size={16} /> : <UserCheck size={16} />}</button>
                      )}
                      {podeDeletar && u.id !== usuarioLogado?.id && u.id !== 1 && (
                        <button onClick={() => deletarUsuario(u)} title="Excluir Usuário" className="text-text-muted hover:text-danger"><Trash2 size={16} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Log */}
      {tab === 'audit' && (
        <div className="space-y-6">
          <div className="bg-bg-card border border-border rounded-xl overflow-auto max-h-[calc(100vh-320px)]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-bg-sidebar"><tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Data/Hora</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Usuário</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Ação</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Módulo</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Descrição</th>
              </tr></thead>
              <tbody className="divide-y divide-border/50">
                {auditLog.map(a => (
                  <tr key={a.id} className="hover:bg-bg-hover/50">
                    <td className="px-4 py-2 text-text-muted text-xs">{formatarDataHora(a.data_hora)}</td>
                    <td className="px-4 py-2 text-text-secondary text-xs">{a.usuario_nome || '—'}</td>
                    <td className="px-4 py-2"><span className="text-xs px-2 py-0.5 rounded bg-accent/10 text-accent-light font-mono">{a.acao}</span></td>
                    <td className="px-4 py-2 text-text-secondary text-xs">{a.modulo || '—'}</td>
                    <td className="px-4 py-2 text-text-secondary text-xs">{a.descricao || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isAdmInicial && (
            <div className="bg-bg-card border border-border rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2.5 bg-danger/10 rounded-xl text-danger">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-text-primary">Observabilidade do Sistema</h3>
                  <p className="text-xs text-text-secondary mt-0.5">Acesso restrito ao administrador master. Logs técnicos e diagnóstico de erros.</p>
                </div>
              </div>

              <div className="bg-[#1e1e1e] border border-[#333] rounded-xl p-4 h-64 overflow-y-auto">
                {isLoadingLogs ? (
                  <div className="h-full flex items-center justify-center text-text-secondary gap-2">
                    <RefreshCw className="animate-spin" size={16} /> Carregando logs técnicos...
                  </div>
                ) : (
                  <pre className="text-xs text-[#00FF00] font-mono whitespace-pre-wrap">
                    {logs}
                  </pre>
                )}
              </div>
              <div className="flex justify-end">
                <button 
                  onClick={loadLogs} 
                  disabled={isLoadingLogs}
                  className="px-4 py-2 bg-bg-input border border-border hover:bg-bg-hover text-text-primary rounded-lg text-sm font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  <RefreshCw size={14} className={isLoadingLogs ? 'animate-spin' : ''} />
                  Atualizar Logs
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Backup */}
      {tab === 'backup' && (
        <div className="space-y-6 max-w-4xl">
          {/* Card do Supabase Sync (Nuvem) */}
          <div className="bg-bg-card border border-border rounded-xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-accent/10 rounded-xl text-accent-light">
                <Cloud size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-text-primary">Sincronização na Nuvem (Supabase)</h3>
                <p className="text-xs text-text-secondary mt-0.5">Mantenha seus dados seguros e atualizados no Supabase PostgreSQL</p>
              </div>
            </div>

            {/* Campo da URL de Conexão (Tratado como Chave de Registro do Sistema) */}
            <div className="bg-bg-sidebar border border-border rounded-xl p-4 space-y-3">
              <label className="block text-xs font-bold text-accent-light">
                Chave de Registro e Ativação
              </label>
              <div className="flex gap-2">
                <input 
                  type="password" 
                  value={dbUrl} 
                  onChange={e => setDbUrl(e.target.value)}
                  placeholder="••••-••••-••••-••••"
                  className="flex-1 h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-xs font-mono focus:border-accent"
                />
                <button 
                  onClick={salvarDbUrl}
                  className="px-4 bg-success hover:bg-success/80 text-[#1B5E20] rounded-lg text-xs font-semibold transition-colors shrink-0"
                >
                  Ativar Chave
                </button>
              </div>
              <p className="text-[10px] text-text-muted">
                Insira a sua chave de registro para ativar as funcionalidades em nuvem. Em caso de dúvidas ou redefinição, entre em contato com o suporte técnico.
              </p>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={testarConexaoSupabase} 
                disabled={isTesting || isSyncing}
                className="flex-1 h-11 border border-border hover:bg-bg-hover disabled:opacity-50 text-text-primary rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                {isTesting ? <RefreshCw className="animate-spin" size={16} /> : null}
                Testar Conexão
              </button>
              <button 
                onClick={dispararSincronizacao}
                disabled={isSyncing || isTesting}
                className="flex-[2] h-11 bg-accent hover:bg-accent-hover disabled:opacity-50 text-[#4A148C] rounded-lg font-bold transition-all shadow-lg shadow-accent/20 flex items-center justify-center gap-2"
              >
                {isSyncing ? <RefreshCw className="animate-spin" size={16} /> : <CloudLightning size={16} />}
                {isSyncing ? 'Sincronizando...' : 'Sincronizar Banco Agora'}
              </button>
            </div>

            {/* Status do Sincronismo - Visível apenas para Admin */}
            {isAdmin && (syncStatus.success || syncStatus.error) && (
              <div className="p-4 bg-bg-sidebar rounded-xl border border-border space-y-2 text-sm">
                {syncStatus.success && (
                  <div className="flex items-center gap-2 text-success">
                    <CheckCircle2 size={16} className="shrink-0" />
                    <span>Último Sincronismo com Sucesso: <strong className="font-mono text-xs">{syncStatus.success}</strong></span>
                  </div>
                )}
                {syncStatus.error && (
                  <div className="flex items-center gap-2 text-danger">
                    <AlertTriangle size={16} className="shrink-0" />
                    <span>Última Falha de Sincronismo: <strong className="font-mono text-xs">{syncStatus.error}</strong></span>
                  </div>
                )}
              </div>
            )}

            <p className="text-[10px] text-text-muted text-center leading-relaxed">
              O sistema sincroniza automaticamente em segundo plano a cada 2 horas. Acesso restrito a gerentes e administradores.
            </p>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-bg-card border border-border rounded-xl p-6 space-y-6">
                <div className="text-center"><HardDrive size={40} className="mx-auto mb-3 text-accent-light opacity-60" /><h3 className="text-lg font-semibold text-text-primary">Backup Local</h3><p className="text-sm text-text-secondary mt-1">Salve uma cópia do arquivo de dados no seu pendrive ou HD</p></div>
                <button onClick={criarBackup} className="w-full h-12 border border-border hover:bg-bg-hover text-text-primary rounded-xl font-semibold transition-colors">Escolher Pasta e Criar Backup</button>
                <p className="text-xs text-text-muted text-center">Útil como garantia extra caso fique offline muito tempo.</p>
              </div>
              
              <div className="bg-bg-card border border-border rounded-xl p-6 space-y-6">
                <div className="text-center"><Shield size={40} className="mx-auto mb-3 text-danger opacity-60" /><h3 className="text-lg font-semibold text-text-primary">Restaurar Local</h3><p className="text-sm text-text-secondary mt-1">Atenção: Substituirá os dados locais atuais pelo arquivo.</p></div>
                <button onClick={restaurarBackup} className="w-full h-12 bg-danger hover:bg-danger/80 text-[#5C1B1B] rounded-xl font-semibold transition-colors">Selecionar Arquivo e Restaurar</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Configurações */}
      {tab === 'configs' && (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-bg-card border border-border rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-bold text-text-primary mb-4">Dados da Loja</h3>
            <div className="space-y-4">
              <div><label className="block text-sm font-medium text-text-secondary mb-1">Nome da Loja</label><input value={configs.nome_loja} onChange={e => setConfigs({ ...configs, nome_loja: e.target.value })} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" /></div>
              <div><label className="block text-sm font-medium text-text-secondary mb-1">CNPJ</label><input value={configs.cnpj_loja} onChange={e => setConfigs({ ...configs, cnpj_loja: e.target.value })} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" /></div>
              <div><label className="block text-sm font-medium text-text-secondary mb-1">Telefone / Contato</label><input value={configs.telefone_loja} onChange={e => setConfigs({ ...configs, telefone_loja: e.target.value })} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" /></div>
              <div><label className="block text-sm font-medium text-text-secondary mb-1">Endereço Completo</label><input value={configs.endereco_loja} onChange={e => setConfigs({ ...configs, endereco_loja: e.target.value })} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" /></div>
              <div className="pt-2 border-t border-border mt-2">
                <label className="block text-sm font-bold text-accent-light mb-1">ID da Máquina (Node ID) *</label>
                <input type="number" min="1" max="99" value={configs.sync_node_id} onChange={e => setConfigs({ ...configs, sync_node_id: e.target.value })} className="w-full h-10 px-3 bg-bg-input border border-accent/30 focus:border-accent rounded-lg text-text-primary font-bold" />
                <p className="text-xs text-text-muted mt-1">Ex: 1 para a loja principal, 2 para suporte. Define o prefixo dos IDs (Ex: 10.000.000) para evitar conflitos na nuvem. Reinicie o sistema após alterar.</p>
              </div>
              <div className="pt-2 border-t border-border mt-2">
                <label className="block text-sm font-bold text-accent-light mb-1">Largura da Bobina de Impressão *</label>
                <select value={configs.largura_bobina_mm} onChange={e => setConfigs({ ...configs, largura_bobina_mm: e.target.value })} className="w-full h-10 px-3 bg-bg-input border border-accent/30 focus:border-accent rounded-lg text-text-primary font-bold">
                  <option value="80">80mm (Padrão)</option>
                  <option value="56">56mm (Compacta)</option>
                </select>
                <p className="text-xs text-text-muted mt-1">Define o layout e tamanho de fonte dos cupons de venda exibidos e impressos no PDV.</p>
              </div>
            </div>
            <button onClick={salvarConfigs} className="w-full h-11 bg-success hover:bg-success/80 text-[#1B5E20] rounded-lg font-medium transition-colors">Salvar Configurações</button>
          </div>

          <div className="bg-bg-card border border-border rounded-xl p-6 space-y-6">
            <h3 className="text-lg font-bold text-accent-light mb-4 flex items-center gap-2">
              <KeyRound size={20} /> Segurança Avançada
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">E-mail para Alertas de Emergência</label>
                <input 
                  type="email"
                  value={securityConfigs.alert_email} 
                  onChange={e => setSecurityConfigs({ ...securityConfigs, alert_email: e.target.value })} 
                  className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" 
                  placeholder="exemplo@gmail.com"
                />
              </div>

              <div className="pt-4 border-t border-border/30 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-1">Nova Senha Mestra (Bypass)</label>
                  <input 
                    type="password"
                    value={securityConfigs.novaSenhaMestra} 
                    onChange={e => setSecurityConfigs({ ...securityConfigs, novaSenhaMestra: e.target.value })} 
                    className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" 
                    placeholder="Deixe vazio para manter"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-1">Nova Senha de Configurações</label>
                  <input 
                    type="password"
                    value={securityConfigs.novaSenhaConfig} 
                    onChange={e => setSecurityConfigs({ ...securityConfigs, novaSenhaConfig: e.target.value })} 
                    className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary" 
                    placeholder="Deixe vazio para manter"
                  />
                </div>
              </div>
            </div>
            <button onClick={salvarSeguranca} className="w-full h-11 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-lg font-bold transition-all shadow-lg shadow-accent/20 mt-4">
              Atualizar Credenciais de Segurança
            </button>
          </div>

        </div>
      )}

      {/* Modal de Senha de Segurança */}
      {showSecurityPrompt && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[60]">
          <div className="bg-bg-card border border-accent/30 rounded-2xl p-8 w-full max-w-sm animate-in zoom-in-95 duration-200 shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-4 text-accent-light">
                <Lock size={32} />
              </div>
              <h3 className="text-xl font-bold text-text-primary">Acesso Restrito</h3>
              <p className="text-sm text-text-secondary mt-2">Informe a senha de configurações para continuar.</p>
            </div>
            <div className="space-y-4">
              <input 
                id="input-admin-senha-seguranca"
                type="password" 
                autoFocus
                value={securityPassword}
                onChange={e => setSecurityPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && validarSenhaSeguranca()}
                placeholder="Senha de segurança"
                className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-center text-lg font-bold text-text-primary focus:border-accent transition-all"
              />
              <div className="text-xs text-text-secondary px-3 py-2 bg-bg-input border border-border rounded-xl">
                E-mail de recuperação: <span className="font-medium text-text-primary">{mascararEmail(securityConfigs.alert_email)}</span>
              </div>

              <button 
                type="button"
                onClick={handleRedefinirSenha}
                className="text-xs text-accent-light hover:underline text-center w-full block transition-all opacity-80 hover:opacity-100 py-1"
              >
                Esqueceu a senha? Enviar redefinição por e-mail
              </button>
              <div className="flex gap-3">
                <button onClick={() => setShowSecurityPrompt(false)} className="flex-1 h-12 border border-border text-text-secondary rounded-xl hover:bg-bg-hover font-medium">Cancelar</button>
                <button onClick={validarSenhaSeguranca} className="flex-1 h-12 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl font-bold shadow-lg shadow-accent/20">Acessar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal novo usuário */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-md animate-fade-in">
            <div className="flex items-center justify-between mb-6"><h3 className="text-lg font-bold text-text-primary">{editingUserId ? 'Editar Usuário' : 'Novo Usuário'}</h3><button onClick={() => { setShowForm(false); setEditingUserId(null); }} className="text-text-muted hover:text-text-primary"><X size={20} /></button></div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium text-text-secondary mb-1">Nome *</label><input id="input-admin-usuario-nome" autoFocus value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" /></div>
                <div><label className="block text-xs font-medium text-text-secondary mb-1">CPF *</label><input id="input-admin-usuario-cpf" value={form.cpf} onChange={e => setForm(p => ({ ...p, cpf: e.target.value.replace(/\D/g, '').slice(0, 11) }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" placeholder="Apenas números" /></div>
              </div>
              <div><label className="block text-xs font-medium text-text-secondary mb-1">E-mail</label><input id="input-admin-usuario-email" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" /></div>
              {isAdmin && (
                <div><label className="block text-xs font-medium text-text-secondary mb-1">Login *</label><input id="input-admin-usuario-login" value={form.login} onChange={e => setForm(p => ({ ...p, login: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" /></div>
              )}
              {(!editingUserId || isAdmin) && (
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">{editingUserId ? 'Nova Senha (opcional)' : 'Senha *'}</label>
                  <input id="input-admin-usuario-senha" type="password" value={form.senha} onChange={e => setForm(p => ({ ...p, senha: e.target.value }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm" />
                </div>
              )}
              <div><label className="block text-xs font-medium text-text-secondary mb-1">Perfil *</label>
                <select id="select-admin-usuario-perfil" value={form.perfil} onChange={e => setForm(p => ({ ...p, perfil: e.target.value, senha_offline: '', liberado_offline: 0 }))} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm">
                  <option value="vendedor">Vendedor</option>
                  <option value="gerente">Gerente</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              
              {/* Condicionais para Segurança Offline */}
              {form.perfil === 'vendedor' ? (
                <div className="flex items-center gap-2 py-2">
                  <input 
                    type="checkbox" 
                    id="checkbox-liberado-offline"
                    checked={form.liberado_offline === 1}
                    onChange={e => setForm(p => ({ ...p, liberado_offline: e.target.checked ? 1 : 0 }))}
                    className="w-4 h-4 rounded border-border text-accent bg-bg-input focus:ring-accent"
                  />
                  <label htmlFor="checkbox-liberado-offline" className="text-xs font-medium text-text-secondary cursor-pointer select-none">
                    Permitir Acesso Offline (Vendedor)
                  </label>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    {editingUserId ? 'Nova Segunda Senha Offline (opcional)' : 'Segunda Senha (Acesso Offline) *'}
                  </label>
                  <input 
                    type="password" 
                    id="input-admin-usuario-senha-offline"
                    value={form.senha_offline} 
                    onChange={e => setForm(p => ({ ...p, senha_offline: e.target.value }))} 
                    className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm font-bold"
                    placeholder={editingUserId ? "Deixe vazio para manter" : "Senha exclusiva para uso offline"}
                  />
                </div>
              )}

              {isAdmin && editingUserId && (
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">Data de Cadastro</label>
                  <input disabled value={new Date(usuarios.find(u => u.id === editingUserId)?.criado_em || '').toLocaleDateString('pt-BR')} className="w-full h-10 px-3 bg-bg-input border border-border rounded-lg text-text-secondary text-sm opacity-70 cursor-not-allowed" />
                </div>
              )}
            </div>
            {editingUserId && (
              <div className="mt-4 pt-4 border-t border-border/50">
                <button type="button" onClick={handleResetSenhaUsuario} className="text-sm font-medium text-accent hover:text-accent-hover flex items-center justify-center w-full h-10 border border-accent/20 rounded-xl hover:bg-accent/10 transition-colors">
                  <KeyRound size={16} className="mr-2" />
                  Gerar nova senha e enviar por e-mail
                </button>
              </div>
            )}
            <div className="flex gap-3 mt-6">
              <button onClick={() => { setShowForm(false); setEditingUserId(null); }} className="flex-1 h-10 border border-border text-text-secondary rounded-xl hover:bg-bg-hover text-sm">Cancelar</button>
              <button id="btn-admin-usuario-salvar" onClick={salvarUsuario} className="flex-1 h-10 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-sm font-medium">{editingUserId ? 'Salvar Alterações' : 'Criar Usuário'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
