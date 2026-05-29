import { useRef, useEffect } from 'react'
import { useReactToPrint } from 'react-to-print'
import { usePDV } from '@/hooks/usePDV'
import { Cupom } from '@/components/Cupom'

// Subcomponentes isolados do PDV
import PDVOpenCaixa from '@/components/PDV/PDVOpenCaixa'
import PDVLeftPanel from '@/components/PDV/PDVLeftPanel'
import PDVRightPanel from '@/components/PDV/PDVRightPanel'
import PDVPaymentModal from '@/components/PDV/Payment/PDVPaymentModal'
import PDVMenuCaixaModal from '@/components/PDV/MenuCaixa/PDVMenuCaixaModal'
import PDVAuthModal from '@/components/PDV/PDVAuthModal'
import PDVCupomModal from '@/components/PDV/PDVCupomModal'
import PDVSangriaModal from '@/components/Modals/PDVSangriaModal'

export default function PDV() {
  const pdv = usePDV()
  const cupomRef = useRef<HTMLDivElement>(null)

  // Suporte à Impressão Física do Cupom Não Fiscal
  const handlePrint = useReactToPrint({
    contentRef: cupomRef,
    documentTitle: 'Cupom',
    onAfterPrint: () => pdv.setVendaParaImprimir(null)
  })

  useEffect(() => { 
    if (pdv.vendaParaImprimir) {
      handlePrint()
    }
  }, [pdv.vendaParaImprimir])

  // Se o caixa estiver fechado, renderiza a tela de abertura de caixa
  if (!pdv.caixa) {
    return (
      <PDVOpenCaixa
        fundoTroco={pdv.fundoTroco}
        setFundoTroco={pdv.setFundoTroco}
        abrirCaixa={pdv.abrirCaixa}
      />
    )
  }

  return (
    <div className="flex gap-6 h-[calc(100vh-5rem)] relative animate-fade-in">
      {/* Lado esquerdo — busca + carrinho */}
      <PDVLeftPanel
        termoBusca={pdv.termoBusca}
        setTermoBusca={pdv.setTermoBusca}
        buscarProduto={pdv.buscarProduto}
        resultados={pdv.resultados}
        adicionarAoCarrinho={pdv.adicionarAoCarrinho}
        buscou={pdv.buscou}
        carrinho={pdv.carrinho}
        limparPDV={pdv.limparPDV}
        alterarQuantidade={pdv.alterarQuantidade}
        removerItem={pdv.removerItem}
      />

      {/* Lado direito — resumo + selecao de cliente */}
      <PDVRightPanel
        carrinho={pdv.carrinho}
        subtotal={pdv.subtotal}
        descontoGlobal={pdv.descontoGlobal}
        total={pdv.total}
        clienteSelecionado={pdv.clienteSelecionado}
        setClienteSelecionado={pdv.setClienteSelecionado}
        isConsumidorFinal={pdv.isConsumidorFinal}
        setIsConsumidorFinal={pdv.setIsConsumidorFinal}
        termoBuscaCliente={pdv.termoBuscaCliente}
        setTermoBuscaCliente={pdv.setTermoBuscaCliente}
        showBuscaCliente={pdv.showBuscaCliente}
        setShowBuscaCliente={pdv.setShowBuscaCliente}
        clientes={pdv.clientes}
        setShowMenuCaixa={pdv.setShowMenuCaixa}
        setShowPagamento={pdv.setShowPagamento}
      />

      {/* Modal de Pagamento Simples e Múltiplo */}
      <PDVPaymentModal
        showPagamento={pdv.showPagamento}
        setShowPagamento={pdv.setShowPagamento}
        total={pdv.total}
        clienteSelecionado={pdv.clienteSelecionado}
        formaSelecionada={pdv.formaSelecionada}
        setFormaSelecionada={pdv.setFormaSelecionada}
        valorRecebidoDinheiro={pdv.valorRecebidoDinheiro}
        setValorRecebidoDinheiro={pdv.setValorRecebidoDinheiro}
        isMultiplosPagamentos={pdv.isMultiplosPagamentos}
        setIsMultiplosPagamentos={pdv.setIsMultiplosPagamentos}
        pagamentosLancados={pdv.pagamentosLancados}
        setPagamentosLancados={pdv.setPagamentosLancados}
        valorPagamentoParcial={pdv.valorPagamentoParcial}
        setValorPagamentoParcial={pdv.setValorPagamentoParcial}
        valorDinheiroRecebido={pdv.valorDinheiroRecebido}
        setValorDinheiroRecebido={pdv.setValorDinheiroRecebido}
        finalizarVenda={pdv.finalizarVenda}
        finalizarVendaMultipla={pdv.finalizarVendaMultipla}
        handleFormaPagamento={pdv.handleFormaPagamento}
      />

      {/* Modal de Opções de Caixa (Administrativo) */}
      <PDVMenuCaixaModal
        showMenuCaixa={pdv.showMenuCaixa}
        setShowMenuCaixa={pdv.setShowMenuCaixa}
        menuCaixaAcao={pdv.menuCaixaAcao}
        setMenuCaixaAcao={pdv.setMenuCaixaAcao}
        resumoCaixa={pdv.resumoCaixa}
        setResumoCaixa={pdv.setResumoCaixa}
        conferenciaFechamento={pdv.conferenciaFechamento}
        acaoValor={pdv.acaoValor}
        setAcaoValor={pdv.setAcaoValor}
        acaoMotivo={pdv.acaoMotivo}
        setAcaoMotivo={pdv.setAcaoMotivo}
        vendasHoje={pdv.vendasHoje}
        abrirSangriaComSenha={pdv.abrirSangriaComSenha}
        executarAcaoCaixa={pdv.executarAcaoCaixa}
        finalizarFechamentoCaixa={pdv.finalizarFechamentoCaixa}
        abrirResumoGerencial={pdv.abrirResumoGerencial}
        loadVendasHoje={pdv.loadVendasHoje}
        cancelarVendaHistorico={pdv.cancelarVendaHistorico}
        reimprimirVenda={pdv.reimprimirVenda}
      />

      {/* Modal de Autorização de Supervisor */}
      <PDVAuthModal
        showAuthModal={pdv.showAuthModal}
        setShowAuthModal={pdv.setShowAuthModal}
        authForm={pdv.authForm}
        setAuthForm={pdv.setAuthForm}
        confirmarAutorizacao={pdv.confirmarAutorizacao}
      />

      {/* Modal de Sangria com senha */}
      <PDVSangriaModal
        isOpen={pdv.menuCaixaAcao === 'sangria'}
        onClose={() => pdv.setMenuCaixaAcao(null)}
        caixaId={pdv.caixa?.id || 0}
        usuarioId={pdv.usuario?.id || 0}
        onSuccess={() => pdv.checkCaixa()}
      />

      {/* Modal de Visualização de Cupom Não Fiscal (Bobina Térmica) */}
      <PDVCupomModal
        vendaVisualizar={pdv.vendaVisualizar}
        setVendaVisualizar={pdv.setVendaVisualizar}
        setVendaParaImprimir={pdv.setVendaParaImprimir}
      />

      {/* Componente Oculto para Impressão Física */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
        <Cupom ref={cupomRef} venda={pdv.vendaParaImprimir} />
      </div>
    </div>
  )
}
