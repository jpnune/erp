import { Shield, User, Lock } from 'lucide-react'

interface PDVAuthModalProps {
  showAuthModal: boolean
  setShowAuthModal: (v: boolean) => void
  authForm: { login: string; senha: string }
  setAuthForm: React.Dispatch<React.SetStateAction<{ login: string; senha: string }>>
  confirmarAutorizacao: () => void
}

export default function PDVAuthModal({
  showAuthModal,
  setShowAuthModal,
  authForm,
  setAuthForm,
  confirmarAutorizacao
}: PDVAuthModalProps) {
  if (!showAuthModal) return null

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100]">
      <div className="bg-bg-card border border-border rounded-3xl p-8 w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mb-4">
            <Shield size={32} className="text-accent-light" />
          </div>
          <h3 className="text-xl font-bold text-text-primary">Autorização Necessária</h3>
          <p className="text-sm text-text-muted mt-1">Um Gerente ou Administrador deve autorizar esta operação.</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase mb-2 ml-1">Login do Gerente</label>
            <div className="relative">
              <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
              <input 
                type="text"
                autoFocus
                value={authForm.login}
                onChange={e => setAuthForm(p => ({ ...p, login: e.target.value }))}
                className="w-full h-12 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none transition-colors"
                placeholder="Digite o login..."
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase mb-2 ml-1">Senha</label>
            <div className="relative">
              <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
              <input 
                type="password"
                value={authForm.senha}
                onChange={e => setAuthForm(p => ({ ...p, senha: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && confirmarAutorizacao()}
                className="w-full h-12 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none transition-colors"
                placeholder="••••••••"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 mt-8">
          <button 
            onClick={confirmarAutorizacao}
            className="h-12 bg-accent hover:bg-accent-hover text-bg-sidebar font-bold rounded-xl transition-all shadow-lg shadow-accent/20"
          >
            Confirmar Autorização
          </button>
          <button 
            onClick={() => setShowAuthModal(false)}
            className="h-12 text-text-muted hover:text-text-primary font-bold transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}
