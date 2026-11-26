import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { Lock, User, Candy, Eye, EyeOff, AlertTriangle, Clock } from 'lucide-react'
import { invoke } from '@/utils/api'

export default function Login() {
  const [login, setLogin] = useState('')
  const [senha, setSenha] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const { login: doLogin, loading, erro, clearErro } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isTimeout = searchParams.get('timeout') === 'true'
  const [versao, setVersao] = useState('1.0.0')

  useEffect(() => {
    async function obterVersao() {
      try {
        const v = await invoke<string>('app:versao')
        if (v) setVersao(v)
      } catch (err) {
        console.error('Erro ao obter versão do app:', err)
      }
    }
    obterVersao()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!login.trim() || !senha.trim()) return
    const ok = await doLogin(login.trim(), senha)
    if (ok) navigate('/', { replace: true })
  }

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-bg-primary relative overflow-hidden">
      {/* Background decorativo */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-accent/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-accent/3 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/2 rounded-full blur-3xl" />
      </div>

      {/* Card de login */}
      <div className="relative z-10 w-full max-w-md mx-4 animate-fade-in">
        <div className="glass rounded-2xl p-8 shadow-2xl shadow-black/40">
          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center mb-4 shadow-lg shadow-accent/30 animate-pulse-glow">
              <Candy size={32} className="text-text-primary" />
            </div>
            <h1 className="text-2xl font-bold gradient-text">ERP Lollipop</h1>
            <p className="text-text-muted text-sm mt-1">Sistema de Gestão — Loja de Roupas</p>

            {/* Dica de Acesso */}
            <div className="mt-4 px-4 py-2 rounded-xl bg-accent/15 border border-accent/30 text-center flex items-center justify-center gap-2">
              <span className="text-xs text-text-secondary font-medium">Acesso:</span>
              <span className="text-xs font-semibold text-text-primary">
                Login: <span className="text-accent font-bold cursor-pointer hover:underline" onClick={() => setLogin('adm')}>adm</span>
              </span>
              <span className="text-text-muted text-xs">•</span>
              <span className="text-xs font-semibold text-text-primary">
                Senha: <span className="text-accent font-bold cursor-pointer hover:underline" onClick={() => setSenha('123')}>123</span>
              </span>
            </div>
          </div>

          {/* Timeout */}
          {isTimeout && !erro && (
            <div className="flex items-start gap-3 bg-warning-bg border border-warning/20 rounded-xl p-4 mb-6 animate-fade-in">
              <Clock size={18} className="text-warning shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-warning font-medium">Sessão expirada</p>
                <p className="text-xs text-warning/80 mt-0.5">Sua sessão expirou por inatividade. Por favor, faça login novamente.</p>
              </div>
            </div>
          )}

          {/* Erro */}
          {erro && (
            <div className="flex items-start gap-3 bg-danger-bg border border-danger/20 rounded-xl p-4 mb-6 animate-fade-in">
              <AlertTriangle size={18} className="text-danger shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-danger font-medium">Acesso negado</p>
                <p className="text-xs text-danger/80 mt-0.5">{erro}</p>
              </div>
            </div>
          )}

          {/* Formulário */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">Usuário</label>
              <div className="relative">
                <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  id="login-input"
                  type="text"
                  value={login}
                  onChange={(e) => { setLogin(e.target.value); clearErro() }}
                  placeholder="Digite seu login (ex: adm)"
                  autoFocus
                  className="w-full h-12 pl-11 pr-4 bg-bg-input border border-border rounded-xl text-text-primary placeholder:text-text-muted text-sm transition-colors focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">Senha</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  id="senha-input"
                  type={showPassword ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => { setSenha(e.target.value); clearErro() }}
                  placeholder="Digite sua senha (ex: 123)"
                  className="w-full h-12 pl-11 pr-12 bg-bg-input border border-border rounded-xl text-text-primary placeholder:text-text-muted text-sm transition-colors focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              id="login-btn"
              type="submit"
              disabled={loading || !login.trim() || !senha.trim()}
              className="w-full h-12 bg-accent hover:bg-accent-hover text-[#4A148C] font-semibold rounded-xl text-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-accent/25 hover:shadow-accent/40 active:scale-[0.98]"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Autenticando...
                </span>
              ) : (
                'Entrar no sistema'
              )}
            </button>
          </form>


        </div>

        {/* Versão */}
        <p className="text-center text-xs text-text-muted mt-4">ERP Lollipop v{versao} • 100% Offline</p>
      </div>
    </div>
  )
}
