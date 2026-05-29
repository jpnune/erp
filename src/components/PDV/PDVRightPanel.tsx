import { Settings, Check } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'
import PDVClienteSeletor from './PDVClienteSeletor'
import type { Cliente } from '@/types'

interface PDVRightPanelProps {
  carrinho: any[]
  subtotal: number
  descontoGlobal: number
  total: number
  clienteSelecionado: Cliente | null
  setClienteSelecionado: (c: Cliente | null) => void
  isConsumidorFinal: boolean
  setIsConsumidorFinal: (v: boolean) => void
  termoBuscaCliente: string
  setTermoBuscaCliente: (v: string) => void
  showBuscaCliente: boolean
  setShowBuscaCliente: (v: boolean) => void
  clientes: Cliente[]
  setShowMenuCaixa: (v: boolean) => void
  setShowPagamento: (v: boolean) => void
}

export default function PDVRightPanel({
  carrinho,
  subtotal,
  descontoGlobal,
  total,
  clienteSelecionado,
  setClienteSelecionado,
  isConsumidorFinal,
  setIsConsumidorFinal,
  termoBuscaCliente,
  setTermoBuscaCliente,
  showBuscaCliente,
  setShowBuscaCliente,
  clientes,
  setShowMenuCaixa,
  setShowPagamento
}: PDVRightPanelProps) {
  return (
    <div className="w-[340px] flex flex-col gap-4">
      {/* Opções de Gerenciamento */}
      <div className="bg-bg-sidebar border border-white/5 rounded-2xl p-2 shadow-lg flex gap-2">
        <button 
          onClick={() => setShowMenuCaixa(true)} 
          className="flex-1 h-12 bg-white/5 hover:bg-accent/20 text-white rounded-xl flex items-center justify-center gap-2 text-sm font-bold transition-all hover:text-accent-light border border-transparent hover:border-accent/30"
        >
          <Settings size={18} /> Menu do Caixa
        </button>
      </div>

      {/* Seletor de Cliente */}
      <PDVClienteSeletor
        carrinho={carrinho}
        clienteSelecionado={clienteSelecionado}
        setClienteSelecionado={setClienteSelecionado}
        isConsumidorFinal={isConsumidorFinal}
        setIsConsumidorFinal={setIsConsumidorFinal}
        termoBuscaCliente={termoBuscaCliente}
        setTermoBuscaCliente={setTermoBuscaCliente}
        showBuscaCliente={showBuscaCliente}
        setShowBuscaCliente={setShowBuscaCliente}
        clientes={clientes}
      />

      {/* Resumo Financeiro */}
      <div className="bg-bg-sidebar border border-border rounded-xl p-6 shadow-sm flex-1 flex flex-col relative overflow-hidden">
        <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider mb-4">Resumo da Compra</h3>
        
        <div className="space-y-3 mb-auto">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-text-secondary">Subtotal</span>
            <span className="text-sm font-bold text-text-primary">{formatarMoeda(subtotal)}</span>
          </div>
          {descontoGlobal > 0 && (
            <div className="flex justify-between items-center text-danger bg-danger/5 p-2 rounded-lg border border-danger/10">
              <span className="text-sm font-bold">Desconto</span>
              <span className="text-sm font-black">-{formatarMoeda(descontoGlobal)}</span>
            </div>
          )}
        </div>

        <div className="mt-6 pt-6 border-t border-border">
          <p className="text-xs font-bold text-text-muted uppercase mb-1">Total a Pagar</p>
          <p className="text-2xl font-black text-success leading-none mb-6">
            {formatarMoeda(total)}
          </p>
          
          <button 
            disabled={carrinho.length === 0 || (!clienteSelecionado && !isConsumidorFinal)}
            onClick={() => setShowPagamento(true)}
            className="w-full py-4 disabled:bg-bg-hover disabled:text-text-muted rounded-xl font-black text-lg shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95 group enabled:bg-accent enabled:hover:bg-accent-light enabled:text-white enabled:shadow-accent/20"
          >
            <Check size={24} className="group-hover:scale-125 transition-transform" />
            {carrinho.length === 0 
              ? 'CARRINHO VAZIO' 
              : (!clienteSelecionado && !isConsumidorFinal 
                ? 'SELECIONE O CLIENTE' 
                : 'FINALIZAR VENDA (F8)')}
          </button>
        </div>
      </div>
    </div>
  )
}
