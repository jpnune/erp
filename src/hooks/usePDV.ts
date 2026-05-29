import { useEffect } from 'react'
import { useAuthStore } from '@/store/authStore'
import { usePDVStore } from '@/store/pdvStore'
import { usePDVBase } from './usePDVBase'
import { usePDVTransactions } from './usePDVTransactions'
import { usePDVCheckout } from './usePDVCheckout'

export function usePDV() {
  const { usuario } = useAuthStore()
  const {
    carrinho,
    setCarrinho,
    clienteSelecionado,
    setClienteSelecionado,
    isConsumidorFinal,
    setIsConsumidorFinal,
    descontoGlobal,
    setDescontoGlobal,
    limparPDV
  } = usePDVStore()

  const base = usePDVBase()
  
  const transactions = usePDVTransactions(
    base.caixa,
    usuario,
    base.checkCaixa,
    base.setCaixa
  )

  const checkout = usePDVCheckout(
    base.caixa,
    usuario,
    carrinho,
    carrinho.reduce((sum, item) => sum + item.subtotal, 0),
    descontoGlobal,
    Math.max(0, carrinho.reduce((sum, item) => sum + item.subtotal, 0) - descontoGlobal),
    clienteSelecionado,
    limparPDV,
    base.setVendaVisualizar,
    base.loadClientes
  )

  useEffect(() => {
    base.checkCaixa()
    base.loadClientes()
  }, [])

  const subtotal = carrinho.reduce((sum, item) => sum + item.subtotal, 0)
  const total = Math.max(0, subtotal - descontoGlobal)
  const totalAbatido = checkout.pagamentosLancados.reduce((s, p) => s + (p.valor - p.troco), 0)
  const saldoRestante = Math.max(0, total - totalAbatido)

  return {
    usuario,
    carrinho,
    setCarrinho,
    clienteSelecionado,
    setClienteSelecionado,
    isConsumidorFinal,
    setIsConsumidorFinal,
    descontoGlobal,
    setDescontoGlobal,
    subtotal,
    total,
    totalAbatido,
    saldoRestante,
    ...base,
    ...transactions,
    ...checkout
  }
}
