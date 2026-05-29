import { CreditCard, X, DollarSign, QrCode, RefreshCcw, Plus } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'
import PDVPaymentDinheiro from './PDVPaymentDinheiro'
import PDVPaymentMultiplo from './PDVPaymentMultiplo'
import type { Cliente } from '@/types'

interface PDVPaymentModalProps {
  showPagamento: boolean
  setShowPagamento: (v: boolean) => void
  total: number
  clienteSelecionado: Cliente | null
  formaSelecionada: string | null
  setFormaSelecionada: (v: string | null) => void
  valorRecebidoDinheiro: string
  setValorRecebidoDinheiro: (v: string) => void
  isMultiplosPagamentos: boolean
  setIsMultiplosPagamentos: (v: boolean) => void
  pagamentosLancados: any[]
  setPagamentosLancados: React.Dispatch<React.SetStateAction<any[]>>
  valorPagamentoParcial: string
  setValorPagamentoParcial: (v: string) => void
  valorDinheiroRecebido: string
  setValorDinheiroRecebido: (v: string) => void
  finalizarVenda: (forma: string, troco?: number) => void
  finalizarVendaMultipla: (pagamentos: any[]) => void
  handleFormaPagamento: (forma: string) => void
}

export default function PDVPaymentModal({
  showPagamento,
  setShowPagamento,
  total,
  clienteSelecionado,
  formaSelecionada,
  setFormaSelecionada,
  valorRecebidoDinheiro,
  setValorRecebidoDinheiro,
  isMultiplosPagamentos,
  setIsMultiplosPagamentos,
  pagamentosLancados,
  setPagamentosLancados,
  valorPagamentoParcial,
  setValorPagamentoParcial,
  valorDinheiroRecebido,
  setValorDinheiroRecebido,
  finalizarVenda,
  finalizarVendaMultipla,
  handleFormaPagamento
}: PDVPaymentModalProps) {
  if (!showPagamento) return null

  const totalAbatido = pagamentosLancados.reduce((s, p) => s + (p.valor - p.troco), 0)
  const saldoRestante = Math.max(0, total - totalAbatido)

  function fechar() {
    setShowPagamento(false)
    setFormaSelecionada(null)
    setIsMultiplosPagamentos(false)
    setPagamentosLancados([])
    setValorPagamentoParcial('')
    setValorDinheiroRecebido('')
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-bg-sidebar border border-border rounded-2xl p-8 w-full max-w-md animate-in fade-in zoom-in-95 duration-200 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-text-primary flex items-center gap-2">
            <CreditCard size={20} className="text-accent-light" /> 
            {isMultiplosPagamentos ? 'Dividir Pagamento' : 'Forma de Pagamento'}
          </h3>
          <button onClick={fechar} className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted hover:text-text-primary transition-colors"><X size={18} /></button>
        </div>

        {isMultiplosPagamentos ? (
          <div className="grid grid-cols-3 gap-2 mb-6 text-center">
            <div className="bg-bg-input border border-border rounded-xl p-2">
              <p className="text-[10px] font-bold text-text-muted uppercase">Total</p>
              <p className="text-sm font-black text-text-primary">{formatarMoeda(total)}</p>
            </div>
            <div className="bg-bg-input border border-border rounded-xl p-2">
              <p className="text-[10px] font-bold text-text-muted uppercase">Lançado</p>
              <p className="text-sm font-black text-info">{formatarMoeda(totalAbatido)}</p>
            </div>
            <div className={`border rounded-xl p-2 ${saldoRestante === 0 ? 'bg-success/10 border-success/30' : 'bg-bg-input border-border'}`}>
              <p className="text-[10px] font-bold text-text-muted uppercase">Restante</p>
              <p className={`text-sm font-black ${saldoRestante === 0 ? 'text-success' : 'text-accent-light'}`}>{formatarMoeda(saldoRestante)}</p>
            </div>
          </div>
        ) : (
          <div className="bg-bg-input border border-border rounded-xl p-4 mb-6 text-center">
            <p className="text-xs font-bold text-text-muted uppercase mb-1">Total a Pagar</p>
            <p className="text-3xl font-black text-accent-light leading-none">{formatarMoeda(total)}</p>
          </div>
        )}

        {!isMultiplosPagamentos ? (
          <>
            {!formaSelecionada ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { forma: 'dinheiro', label: 'Dinheiro', icon: <DollarSign size={24} />, color: 'text-success' },
                    { forma: 'credito', label: 'Crédito', icon: <CreditCard size={24} />, color: 'text-accent-light' },
                    { forma: 'debito', label: 'Débito', icon: <CreditCard size={24} />, color: 'text-info' },
                    { forma: 'pix', label: 'PIX', icon: <QrCode size={24} />, color: 'text-[#32BCAD]' },
                    { forma: 'vale', label: 'Vale-Troca', icon: <RefreshCcw size={24} />, color: 'text-warning' },
                  ].map(p => (
                    <button 
                      key={p.forma} 
                      onClick={() => handleFormaPagamento(p.forma)} 
                      className="flex flex-col items-center justify-center gap-3 p-5 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/50 transition-colors group"
                    >
                      <span className={`${p.color} group-hover:scale-110 transition-transform`}>{p.icon}</span>
                      <span className="text-sm font-bold text-text-primary">{p.label}</span>
                    </button>
                  ))}
                </div>
                <button 
                  onClick={() => setIsMultiplosPagamentos(true)}
                  className="w-full h-12 border border-dashed border-accent/40 hover:border-accent hover:bg-accent/5 text-accent-light font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Plus size={16} /> Dividir Pagamento (Múltiplas Formas)
                </button>
              </div>
            ) : formaSelecionada === 'dinheiro' ? (
              <PDVPaymentDinheiro
                total={total}
                valorRecebido={valorRecebidoDinheiro}
                setValorRecebido={setValorRecebidoDinheiro}
                finalizarVenda={finalizarVenda}
                setFormaSelecionada={setFormaSelecionada}
              />
            ) : null}
          </>
        ) : (
          <PDVPaymentMultiplo
            saldoRestante={saldoRestante}
            pagamentosLancados={pagamentosLancados}
            setPagamentosLancados={setPagamentosLancados}
            formaSelecionada={formaSelecionada}
            setFormaSelecionada={setFormaSelecionada}
            valorPagamentoParcial={valorPagamentoParcial}
            setValorPagamentoParcial={setValorPagamentoParcial}
            valorDinheiroRecebido={valorDinheiroRecebido}
            setValorDinheiroRecebido={setValorDinheiroRecebido}
            clienteSelecionado={clienteSelecionado}
            finalizarVendaMultipla={finalizarVendaMultipla}
            setIsMultiplosPagamentos={setIsMultiplosPagamentos}
          />
        )}
      </div>
    </div>
  )
}
