import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Usuario } from '@/types'
import { invoke } from '@/utils/api'
import { logger } from '@/utils/logger'

interface AuthState {
  usuario: Usuario | null
  isAuthenticated: boolean
  loading: boolean
  erro: string | null

  login: (login: string, senha: string) => Promise<boolean>
  logout: () => void
  clearErro: () => void
}

interface LoginResponse {
  sucesso: boolean
  usuario?: Usuario
  erro?: string
  bloqueado?: boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      usuario: null,
      isAuthenticated: false,
      loading: false,
      erro: null,

      login: async (login: string, senha: string) => {
        logger.info('AuthStore', `Tentativa de login: ${login}`)
        set({ loading: true, erro: null })
        try {
          const result = await invoke<LoginResponse>('auth:login', { login, senha })
          if (result.sucesso && result.usuario) {
            logger.info('AuthStore', 'Login bem sucedido', result.usuario)
            // Certifica de marcar a propriedade offline no usuário se ela estiver presente na resposta ou no usuário
            const usuarioObj = {
              ...result.usuario,
              offline: result.usuario.offline ?? false
            }
            set({ usuario: usuarioObj, isAuthenticated: true, loading: false, erro: null })
            return true
          } else {
            logger.error('AuthStore', `Falha no login: ${result.erro}`)
            set({ loading: false, erro: result.erro || 'Erro desconhecido' })
            return false
          }
        } catch (err) {
          logger.error('AuthStore', 'Erro na requisição de login', err)
          set({ loading: false, erro: 'Erro de conexão com o sistema' })
          return false
        }
      },

      logout: () => {
        logger.warn('AuthStore', 'Executando logout')
        set({ usuario: null, isAuthenticated: false, erro: null })
      },

      clearErro: () => set({ erro: null }),
    }),
    {
      name: 'auth-storage',
    }
  )
)
