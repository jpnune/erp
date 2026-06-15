import { useState } from 'react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import type { Caixa, Venda, Usuario } from '@/types'

export function usePDVTransactions(
  caixa: Caixa | null,
  usuario: Usuario | null,
  checkCaixa: () => Promise<void>,
  setCaixa: (c: Caixa | null) => void
) {
  const [fundoTroco, setFundoTroco] = useState('')
  const [showMenuCaixa, setShowMenuCaixa] = useState(false)
  const [menuCaixaAcao, setMenuCaixaAcao] = useState<'sangria' | 'suprimento' | 'fechamento' | 'historico' | 'resumo' | 'conferencia' | 'desconto' | null>(null)
  const [resumoCaixa, setResumoCaixa] = useState<any>(null)
  const [conferenciaFechamento, setConferenciaFechamento] = useState<any>(null)
  const [acaoValor, setAcaoValor] = useState('')
  const [acaoMotivo, setAcaoMotivo] = useState('')
  const [vendasHoje, setVendasHoje] = useState<Venda[]>([])
  
  // Autorização gerencial
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authForm, setAuthForm] = useState({ login: '', senha: '' })
  const [authCallback, setAuthCallback] = useState<(() => void) | null>(null)

  async function abrirCaixa() {
    const valor = parseFloat(fundoTroco.replace(/\./g, '').replace(',', '.')) || 0
    const res = await invoke<{ sucesso: boolean; erro?: string }>('caixa:abrir', { fundoTroco: valor, operadorId: usuario?.id })
    if (res.sucesso) {
      setFundoTroco('')
      await checkCaixa()
    } else {
      toast.error('Erro ao abrir caixa: ' + (res.erro || 'Erro desconhecido'))
    }
  }

  async function executarAcaoCaixa() {
    if (!caixa || !menuCaixaAcao) return
    const valor = parseFloat(acaoValor.replace(/\./g, '').replace(',', '.')) || 0

    if (menuCaixaAcao === 'sangria' || menuCaixaAcao === 'suprimento') {
      if (valor <= 0 || !acaoMotivo.trim()) return toast.error('Informe valor e motivo')
      const endpoint = menuCaixaAcao === 'sangria' ? 'caixa:sangria' : 'caixa:suprimento'
      const res = await invoke<{ sucesso: boolean; erro?: string }>(endpoint, {
        caixa_id: caixa.id, valor, motivo: acaoMotivo, usuario_id: usuario?.id
      })
      if (res.sucesso) {
        toast.success(`${menuCaixaAcao === 'sangria' ? 'Sangria' : 'Suprimento'} realizada!`)
        await checkCaixa()
        setShowMenuCaixa(false)
        setMenuCaixaAcao(null)
        setAcaoValor('')
        setAcaoMotivo('')
      } else {
        toast.error('Erro: ' + res.erro)
      }
    } else if (menuCaixaAcao === 'fechamento') {
      if (valor <= 0) return toast.error('Informe o valor contado em caixa')
      const resumo = await invoke<any>('caixa:resumo', { caixaId: caixa.id })
      setConferenciaFechamento({ ...resumo, contado: valor, diferenca: valor - resumo.saldo_dinheiro })
      setMenuCaixaAcao('conferencia')
    }
  }

  async function finalizarFechamentoCaixa() {
    if (!caixa || !conferenciaFechamento) return
    const res = await invoke<{ sucesso: boolean; erro?: string }>('caixa:fechar', {
      caixaId: caixa.id, valorContado: conferenciaFechamento.contado, operadorId: usuario?.id
    })
    if (res.sucesso) {
      toast.success('Caixa Encerrado com Sucesso!')
      setCaixa(null)
      setFundoTroco('')
      setShowMenuCaixa(false)
      setMenuCaixaAcao(null)
      setConferenciaFechamento(null)
      setAcaoValor('')
      setAcaoMotivo('')
    } else {
      toast.error('Erro ao fechar caixa: ' + res.erro)
    }
  }

  async function abrirResumoGerencial() {
    if (!caixa) return
    const res = await invoke<any>('caixa:resumo', { caixaId: caixa.id })
    setResumoCaixa(res)
    setMenuCaixaAcao('resumo')
  }

  async function abrirSangriaComSenha() {
    setAuthForm({ login: '', senha: '' })
    setAuthCallback(() => () => {
      setShowMenuCaixa(false)
      setMenuCaixaAcao('sangria')
    })
    setShowAuthModal(true)
  }

  async function confirmarAutorizacao() {
    if (!authForm.login || !authForm.senha) return toast.error('Informe login e senha')
    const res = await invoke<{ sucesso: boolean; usuario?: any; erro?: string }>('auth:login', { login: authForm.login, senha: authForm.senha })
    if (res && res.sucesso) {
      if (res.usuario && (res.usuario.perfil === 'admin' || res.usuario.perfil === 'gerente')) {
        setShowAuthModal(false)
        if (authCallback) authCallback()
      } else {
        toast.error('Este usuário não tem permissão de Gerente ou Administrador.')
      }
    } else {
      toast.error('Falha na autorização: ' + (res?.erro || 'Usuário não encontrado ou senha incorreta'))
    }
  }

  async function loadVendasHoje() {
    const res = await invoke<Venda[]>('vendas:listar-hoje')
    setVendasHoje(res || [])
    setMenuCaixaAcao('historico')
  }

  async function cancelarVendaHistorico(vendaId: number) {
    const motivo = prompt('Motivo do cancelamento:')
    if (!motivo) return
    const res = await invoke<{ sucesso: boolean; erro?: string }>('vendas:cancelar', { vendaId, motivo, usuarioId: usuario?.id })
    if (res.sucesso) {
      toast.success('Venda cancelada')
      await loadVendasHoje()
    } else {
      toast.error('Erro: ' + res.erro)
    }
  }

  return {
    fundoTroco, setFundoTroco,
    showMenuCaixa, setShowMenuCaixa,
    menuCaixaAcao, setMenuCaixaAcao,
    resumoCaixa, setResumoCaixa,
    conferenciaFechamento, setConferenciaFechamento,
    acaoValor, setAcaoValor,
    acaoMotivo, setAcaoMotivo,
    vendasHoje, setVendasHoje,
    showAuthModal, setShowAuthModal,
    authForm, setAuthForm,
    abrirCaixa,
    executarAcaoCaixa,
    finalizarFechamentoCaixa,
    abrirResumoGerencial,
    abrirSangriaComSenha,
    confirmarAutorizacao,
    loadVendasHoje,
    cancelarVendaHistorico
  }
}

