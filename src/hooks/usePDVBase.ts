import { useState, useEffect } from 'react'
import { invoke } from '@/utils/api'
import { usePDVStore } from '@/store/pdvStore'
import { toast } from 'react-hot-toast'
import type { Cliente, Caixa, Venda } from '@/types'

interface ProdutoBusca {
  id: number; nome: string; sku: string; preco_venda: number; estoque_atual: number; codigo_barras?: string
}

export function usePDVBase() {
  const { setCarrinho, limparPDV } = usePDVStore()
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  
  // Estados de busca de produtos
  const [termoBusca, setTermoBusca] = useState('')
  const [resultados, setResultados] = useState<ProdutoBusca[]>([])
  const [buscou, setBuscou] = useState(false)
  
  // Estados de busca de clientes
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [termoBuscaCliente, setTermoBuscaCliente] = useState('')
  const [showBuscaCliente, setShowBuscaCliente] = useState(false)

  // Estados de visualização e impressão de cupons
  const [vendaVisualizar, setVendaVisualizar] = useState<Venda | null>(null)
  const [vendaParaImprimir, setVendaParaImprimir] = useState<Venda | null>(null)

  useEffect(() => {
    if (termoBusca === '') {
      setResultados([])
      setBuscou(false)
    } else {
      setBuscou(false)
    }
  }, [termoBusca])

  async function loadClientes() {
    const res = await invoke<Cliente[]>('clientes:listar', {})
    setClientes(res || [])
  }

  async function checkCaixa() {
    const cx = await invoke<Caixa | null>('caixa:status')
    setCaixa(cx)
  }

  async function buscarProduto() {
    if (!termoBusca.trim()) return
    const res = await invoke<ProdutoBusca[]>('produtos:buscar', { termo: termoBusca })
    setResultados(res || [])
    setBuscou(true)
  }

  function adicionarAoCarrinho(prod: ProdutoBusca) {
    if (prod.estoque_atual <= 0) {
      toast.error(`Produto "${prod.nome}" está esgotado no estoque!`)
      return
    }
    
    let estoqueExcedido = false;
    
    setCarrinho(prev => {
      const existe = prev.find(i => i.produto_id === prod.id)
      if (existe) {
        if (existe.quantidade >= prod.estoque_atual) {
          estoqueExcedido = true;
          return prev;
        }
        return prev.map(i => i.produto_id === prod.id ? { ...i, quantidade: i.quantidade + 1, subtotal: i.preco_unitario * (i.quantidade + 1) } : i)
      }
      return [...prev, { 
        produto_id: prod.id, 
        produto_nome: prod.nome, 
        sku: prod.sku, 
        preco_unitario: prod.preco_venda, 
        quantidade: 1, 
        desconto_item: 0, 
        subtotal: prod.preco_venda,
        estoque_disponivel: prod.estoque_atual
      }]
    })
    
    if (estoqueExcedido) {
      toast.error(`Quantidade excede o estoque disponível de ${prod.estoque_atual} unidades!`)
      return
    }
    
    setTermoBusca('')
    setResultados([])
  }

  function alterarQuantidade(prodId: number, delta: number) {
    let estoqueExcedido = false;
    let estoqueMax = 0;
    
    setCarrinho(prev => prev.map(i => {
      if (i.produto_id !== prodId) return i
      const novaQtd = Math.max(1, i.quantidade + delta)
      const maxDisponivel = i.estoque_disponivel ?? 99999
      if (delta > 0 && novaQtd > maxDisponivel) {
        estoqueExcedido = true;
        estoqueMax = maxDisponivel;
        return i
      }
      return { ...i, quantidade: novaQtd, subtotal: i.preco_unitario * novaQtd - i.desconto_item }
    }))
    
    if (estoqueExcedido) {
      toast.error(`Limite de estoque atingido! Estoque máximo disponível: ${estoqueMax} unidades.`)
    }
  }

  function removerItem(prodId: number) {
    setCarrinho(prev => prev.filter(i => i.produto_id !== prodId))
  }

  async function reimprimirVenda(vendaId: number) {
    const vendaCompleta = await invoke<Venda>('vendas:buscar', { vendaId })
    if (vendaCompleta) setVendaVisualizar(vendaCompleta)
  }

  return {
    caixa, setCaixa,
    termoBusca, setTermoBusca,
    resultados, setResultados,
    buscou, setBuscou,
    clientes, setClientes,
    termoBuscaCliente, setTermoBuscaCliente,
    showBuscaCliente, setShowBuscaCliente,
    vendaVisualizar, setVendaVisualizar,
    vendaParaImprimir, setVendaParaImprimir,
    loadClientes,
    checkCaixa,
    buscarProduto,
    adicionarAoCarrinho,
    alterarQuantidade,
    removerItem,
    limparPDV,
    reimprimirVenda
  }
}
