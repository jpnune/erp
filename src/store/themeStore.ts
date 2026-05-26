import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Tema = 'dark' | 'light'

interface ThemeState {
  tema: Tema
  setTema: (tema: Tema) => void
  toggleTema: () => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      tema: 'dark',
      setTema: (tema: Tema) => {
        set({ tema })
        applyTheme(tema)
      },
      toggleTema: () => {
        const novoTema = get().tema === 'dark' ? 'light' : 'dark'
        set({ tema: novoTema })
        applyTheme(novoTema)
      },
    }),
    {
      name: 'theme-storage',
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyTheme(state.tema)
        }
      },
    }
  )
)

function applyTheme(tema: Tema) {
  const root = document.documentElement
  if (tema === 'light') {
    root.setAttribute('data-theme', 'light')
  } else {
    root.removeAttribute('data-theme')
  }
}
