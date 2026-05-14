import { create } from 'zustand'
import type { Usuario } from '@/types'
import { invoke } from '@/utils/api'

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

export const useAuthStore = create<AuthState>((set) => ({
  usuario: null,
  isAuthenticated: false,
  loading: false,
  erro: null,

  login: async (login: string, senha: string) => {
    set({ loading: true, erro: null })
    try {
      const result = await invoke<LoginResponse>('auth:login', { login, senha })
      if (result.sucesso && result.usuario) {
        set({ usuario: result.usuario, isAuthenticated: true, loading: false, erro: null })
        return true
      } else {
        set({ loading: false, erro: result.erro || 'Erro desconhecido' })
        return false
      }
    } catch {
      set({ loading: false, erro: 'Erro de conexão com o sistema' })
      return false
    }
  },

  logout: () => {
    set({ usuario: null, isAuthenticated: false, erro: null })
  },

  clearErro: () => set({ erro: null }),
}))
