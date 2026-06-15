import { useState } from 'react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import type { Caixa, Cliente, Venda, Usuario } from '@/types'

export function usePDVCheckout(
  caixa: Caixa | null,
  usuario: Usuario | null,
  carrinho: any[],
  subtotal: number,
  descontoGlobal: number,
  total: number,
  clienteSelecionado: Cliente | null,
  limparPDV: () => void,
  setVendaVisualizar: (v: Venda | null) => void,
  loadClientes: () => Promise<void>
) {
  const [showPagamento, setShowPagamento] = useState(false)
  const [formaSelecionada, setFormaSelecionada] = useState<string | null>(null)
  const [valorRecebidoDinheiro, setValorRecebidoDinheiro] = useState('')

  // Estados para pagamentos múltiplos
  const [isMultiplosPagamentos, setIsMultiplosPagamentos] = useState(false)
  const [pagamentosLancados, setPagamentosLancados] = useState<{ forma: string; valor: number; troco: number }[]>([])
  const [valorPagamentoParcial, setValorPagamentoParcial] = useState('')
  const [valorDinheiroRecebido, setValorDinheiroRecebido] = useState('')

  function resetCheckoutState() {
    limparPDV()
    setShowPagamento(false)
    setFormaSelecionada(null)
    setValorRecebidoDinheiro('')
    setIsMultiplosPagamentos(false)
    setPagamentosLancados([])
    setValorPagamentoParcial('')
    setValorDinheiroRecebido('')
    loadClientes()
  }

  async function finalizarVenda(forma: string, troco: number = 0) {
    if (carrinho.length === 0 || !caixa) return
    const valorPago = forma === 'dinheiro' ? (total + troco) : total
    const res = await invoke<{ sucesso: boolean; numero?: string; erro?: string; vendaId?: number }>('vendas:criar', {
      itens: carrinho, subtotal, total, pagamentos: [{ forma, valor: valorPago, troco }],
      operador_id: usuario?.id, cliente_id: clienteSelecionado?.id || null, caixa_id: caixa.id, desconto: descontoGlobal
    })
    
    if (res.sucesso) {
      resetCheckoutState()
      if (res.vendaId) {
        const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId: res.vendaId })
        if (vendaCompleta) setVendaVisualizar(vendaCompleta)
      } else {
        toast.success(`Venda ${res.numero} realizada com sucesso!`)
      }
    } else {
      toast.error(`Erro ao finalizar venda: ${res.erro}`)
    }
  }

  async function finalizarVendaMultipla(pagamentos: { forma: string; valor: number; troco: number }[]) {
    if (carrinho.length === 0 || !caixa) return
    const res = await invoke<{ sucesso: boolean; numero?: string; erro?: string; vendaId?: number }>('vendas:criar', {
      itens: carrinho, subtotal, total, pagamentos,
      operador_id: usuario?.id, cliente_id: clienteSelecionado?.id || null, caixa_id: caixa.id, desconto: descontoGlobal
    })
    
    if (res.sucesso) {
      resetCheckoutState()
      if (res.vendaId) {
        const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId: res.vendaId })
        if (vendaCompleta) setVendaVisualizar(vendaCompleta)
      } else {
        toast.success(`Venda ${res.numero} realizada com sucesso!`)
      }
    } else {
      toast.error(`Erro ao finalizar venda: ${res.erro}`)
    }
  }

  function handleFormaPagamento(forma: string) {
    if (forma === 'dinheiro') {
      setFormaSelecionada('dinheiro')
      setValorRecebidoDinheiro(total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
    } else if (forma === 'vale') {
      if (!clienteSelecionado) return toast.error('Selecione um cliente para usar o Vale-Troca')
      if (clienteSelecionado.saldo_vale_troca < total) {
        return toast.error(`Saldo insuficiente! O cliente tem R$ ${clienteSelecionado.saldo_vale_troca.toFixed(2)}`)
      }
      finalizarVenda('vale')
    } else {
      finalizarVenda(forma)
    }
  }

  return {
    showPagamento, setShowPagamento,
    formaSelecionada, setFormaSelecionada,
    valorRecebidoDinheiro, setValorRecebidoDinheiro,
    isMultiplosPagamentos, setIsMultiplosPagamentos,
    pagamentosLancados, setPagamentosLancados,
    valorPagamentoParcial, setValorPagamentoParcial,
    valorDinheiroRecebido, setValorDinheiroRecebido,
    finalizarVenda,
    finalizarVendaMultipla,
    handleFormaPagamento
  }
}
