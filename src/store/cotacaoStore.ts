import { create } from 'zustand'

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
  
  // Ações
  adicionarItem: (item: ItemCotacao) => void
  removerItem: (id: string) => void
  setFreteGlobal: (valor: number) => void
  setOutrasDespesas: (valor: number) => void
  limparCotacao: () => void
}

export const useCotacaoStore = create<CotacaoState>((set) => ({
  itens: [],
  freteGlobal: 0,
  outrasDespesas: 0,

  adicionarItem: (item) => set((state) => ({ 
    itens: [...state.itens, item] 
  })),

  removerItem: (id) => set((state) => ({ 
    itens: state.itens.filter((i) => i.id !== id) 
  })),

  setFreteGlobal: (valor) => set({ freteGlobal: valor }),
  setOutrasDespesas: (valor) => set({ outrasDespesas: valor }),

  limparCotacao: () => set({ itens: [], freteGlobal: 0, outrasDespesas: 0 }),
}))
