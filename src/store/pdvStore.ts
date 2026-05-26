import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ItemCarrinho, Cliente } from '@/types'

interface PDVState {
  carrinho: ItemCarrinho[]
  clienteSelecionado: Cliente | null
  isConsumidorFinal: boolean
  descontoGlobal: number

  setCarrinho: (itens: ItemCarrinho[] | ((prev: ItemCarrinho[]) => ItemCarrinho[])) => void
  setClienteSelecionado: (cliente: Cliente | null) => void
  setIsConsumidorFinal: (val: boolean) => void
  setDescontoGlobal: (desconto: number) => void
  limparPDV: () => void
}

export const usePDVStore = create<PDVState>()(
  persist(
    (set, get) => ({
      carrinho: [],
      clienteSelecionado: null,
      isConsumidorFinal: false,
      descontoGlobal: 0,

      setCarrinho: (itens) => {
        if (typeof itens === 'function') {
          set({ carrinho: itens(get().carrinho) })
        } else {
          set({ carrinho: itens })
        }
      },
      setClienteSelecionado: (cliente) => set({ clienteSelecionado: cliente, isConsumidorFinal: false }),
      // Só limpa o clienteSelecionado ao ativar consumidor final (val=true)
      // Quando val=false, apenas desativa a flag sem apagar o cliente
      setIsConsumidorFinal: (val) => set(val ? { isConsumidorFinal: true, clienteSelecionado: null } : { isConsumidorFinal: false }),
      setDescontoGlobal: (desconto) => set({ descontoGlobal: desconto }),
      limparPDV: () => set({ carrinho: [], clienteSelecionado: null, isConsumidorFinal: false, descontoGlobal: 0 }),
    }),
    {
      name: 'pdv-storage',
    }
  )
)
