import { useRef, useEffect, useState } from 'react'
import { usePDV } from '@/hooks/usePDV'
import { Cupom } from '@/components/Cupom'
import { invoke } from '@/utils/api'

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
  const [configsLoja, setConfigsLoja] = useState({ nome_loja: '', endereco_loja: '', telefone_loja: '', cnpj_loja: '', largura_bobina_mm: '56' })

  useEffect(() => {
    async function loadConfigs() {
      try {
        const todos = await invoke<Record<string, string>>('config:todos')
        if (todos) {
          setConfigsLoja({
            nome_loja: todos.nome_loja || 'ERP Lollipop',
            endereco_loja: todos.endereco_loja || 'Rua das Flores, 123',
            telefone_loja: todos.telefone_loja || '(00) 0000-0000',
            cnpj_loja: todos.cnpj_loja || '00.000.000/0001-00',
            largura_bobina_mm: todos.largura_bobina_mm || '56'
          })
        }
      } catch (err) {
        console.error('Erro ao carregar configuracoes da loja no PDV:', err)
      }
    }
    loadConfigs()
  }, [])

  useEffect(() => { 
    if (pdv.vendaParaImprimir) {
      setTimeout(async () => {
        if (cupomRef.current) {
          const html = cupomRef.current.innerHTML
          const is56 = configsLoja.largura_bobina_mm === '56'
          const widthVal = is56 ? '210px' : '300px'
          const fontSizeVal = is56 ? '10px' : '12px'
          const fontSizeHeaderVal = is56 ? '12px' : '14px'

          const fullHtml = `
            <!DOCTYPE html>
            <html>
              <head>
                <meta charset="utf-8">
                <style>
                  body {
                    margin: 0;
                    padding: 8px;
                    font-family: monospace;
                    font-size: ${fontSizeVal};
                    background: white;
                    color: black;
                  }
                  @page {
                    size: auto;
                    margin: 0mm;
                  }
                  .w-\\[300px\\] { width: ${widthVal}; }
                  .text-center { text-align: center; }
                  .mb-4 { margin-bottom: 16px; }
                  .mb-2 { margin-bottom: 8px; }
                  .mb-1 { margin-bottom: 4px; }
                  .mt-2 { margin-top: 8px; }
                  .mt-4 { margin-top: 16px; }
                  .mt-6 { margin-top: 24px; }
                  .font-bold { font-weight: bold; }
                  .uppercase { text-transform: uppercase; }
                  .flex { display: flex; }
                  .justify-between { justify-content: space-between; }
                  .truncate { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                  .space-y-1 > * + * { margin-top: 4px; }
                  .space-y-0\\.5 > * + * { margin-top: 2px; }
                  .pl-2 { padding-left: 8px; }
                  .text-\\[14px\\] { font-size: ${fontSizeHeaderVal}; }
                  .text-\\[11px\\] { font-size: ${fontSizeVal}; }
                  .text-\\[10px\\] { font-size: ${fontSizeVal}; }
                  .text-gray-500 { color: #6b7280; }
                  .text-gray-700 { color: #374151; }
                </style>
              </head>
              <body>
                ${html}
              </body>
            </html>
          `
          try {
            await window.electronAPI.invoke('imprimir:cupom', { html: fullHtml })
          } catch (err) {
            console.error('Erro ao chamar canal de impressao:', err)
          } finally {
            pdv.setVendaParaImprimir(null)
          }
        }
      }, 100)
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
        nomeLoja={configsLoja.nome_loja}
        enderecoLoja={configsLoja.endereco_loja}
        cnpjLoja={configsLoja.cnpj_loja}
        telefoneLoja={configsLoja.telefone_loja}
        larguraBobina={parseInt(configsLoja.largura_bobina_mm || '80')}
      />

      {/* Componente Oculto para Impressão Física */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
        <Cupom 
          ref={cupomRef} 
          venda={pdv.vendaParaImprimir} 
          nomeLoja={configsLoja.nome_loja}
          enderecoLoja={configsLoja.endereco_loja}
          cnpjLoja={configsLoja.cnpj_loja}
          telefoneLoja={configsLoja.telefone_loja}
          larguraBobina={parseInt(configsLoja.largura_bobina_mm || '80')}
        />
      </div>
    </div>
  )
}
