import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { logger } from '@/utils/logger'

interface ItemCotacao {
  id: string
  nome: string
  categoria: string
  quantidade: number
  preco_base: number
  frete_item: number
  outros_item: number
  margem_tipo: 'percent' | 'fixed'
  margem_valor: number
}

interface CotacaoState {
  itens: ItemCotacao[]
  freteGlobal: number
  outrasDespesas: number
  limiteFreteBom: number    // Novo: Limite para cor verde
  limiteFreteMedio: number  // Novo: Limite para cor laranja
  
  // Ações
  adicionarItem: (item: ItemCotacao) => void
  removerItem: (id: string) => void
  setFreteGlobal: (valor: number) => void
  setOutrasDespesas: (valor: number) => void
  setLimiteFreteBom: (valor: number) => void
  setLimiteFreteMedio: (valor: number) => void
  atualizarItem: (id: string, updates: Partial<ItemCotacao>) => void
  limparCotacao: () => void
}

export const useCotacaoStore = create<CotacaoState>()(
  persist(
    (set) => ({
      itens: [],
      freteGlobal: 0,
      outrasDespesas: 0,
      limiteFreteBom: 10,   // Padrão: 10%
      limiteFreteMedio: 13, // Padrão: 13%

      adicionarItem: (item) => {
        logger.info('CotacaoStore', `Adicionando item: ${item.nome}`)
        set((state) => ({ 
          itens: [...(state.itens || []), item] 
        }))
      },

      removerItem: (id) => {
        logger.info('CotacaoStore', `Removendo item: ${id}`)
        set((state) => ({ 
          itens: (state.itens || []).filter((i) => i.id !== id) 
        }))
      },

      atualizarItem: (id, updates) => {
        logger.info('CotacaoStore', `Atualizando item: ${id}`)
        set((state) => ({
          itens: (state.itens || []).map((item) => 
            item.id === id ? { ...item, ...updates } : item
          )
        }))
      },

      setFreteGlobal: (valor) => {
        logger.info('CotacaoStore', `Novo frete global: ${valor}`)
        set({ freteGlobal: valor })
      },

      setOutrasDespesas: (valor) => {
        logger.info('CotacaoStore', `Novas despesas globais: ${valor}`)
        set({ outrasDespesas: valor })
      },

      setLimiteFreteBom: (valor) => set({ limiteFreteBom: valor }),
      setLimiteFreteMedio: (valor) => set({ limiteFreteMedio: valor }),

      limparCotacao: () => {
        logger.warn('CotacaoStore', 'Limpando toda a cotação')
        set({ itens: [], freteGlobal: 0, outrasDespesas: 0 })
      },
    }),
    {
      name: 'cotacao-storage',
      // Salva apenas os itens e as configurações de limites. 
      // Frete e Despesas zeram ao fechar o app para evitar valores "lixo".
      partialize: (state) => ({
        itens: state.itens,
        limiteFreteBom: state.limiteFreteBom,
        limiteFreteMedio: state.limiteFreteMedio
      }),
    }
  )
)
