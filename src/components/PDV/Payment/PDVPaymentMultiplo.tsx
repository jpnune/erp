import { DollarSign, CreditCard, QrCode, RefreshCcw, Trash2, Check } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'
import { toast } from 'react-hot-toast'
import type { Cliente } from '@/types'

interface PDVPaymentMultiploProps {
  saldoRestante: number
  pagamentosLancados: any[]
  setPagamentosLancados: React.Dispatch<React.SetStateAction<any[]>>
  formaSelecionada: string | null
  setFormaSelecionada: (v: string | null) => void
  valorPagamentoParcial: string
  setValorPagamentoParcial: (v: string) => void
  valorDinheiroRecebido: string
  setValorDinheiroRecebido: (v: string) => void
  clienteSelecionado: Cliente | null
  finalizarVendaMultipla: (pagamentos: any[]) => void
  setIsMultiplosPagamentos: (v: boolean) => void
}

export default function PDVPaymentMultiplo({
  saldoRestante,
  pagamentosLancados,
  setPagamentosLancados,
  formaSelecionada,
  setFormaSelecionada,
  valorPagamentoParcial,
  setValorPagamentoParcial,
  valorDinheiroRecebido,
  setValorDinheiroRecebido,
  clienteSelecionado,
  finalizarVendaMultipla,
  setIsMultiplosPagamentos
}: PDVPaymentMultiploProps) {
  
  const dinheiroVal = parseFloat(valorDinheiroRecebido.replace(/\./g, '').replace(',', '.') || '0')
  const parcialVal = parseFloat(valorPagamentoParcial.replace(/\./g, '').replace(',', '.') || '0')
  
  function lancarDinheiro() {
    const recebido = parseFloat(valorDinheiroRecebido.replace(/\./g, '').replace(',', '.') || '0')
    if (recebido <= 0) return
    const troco = recebido > saldoRestante ? recebido - saldoRestante : 0
    setPagamentosLancados(p => [...p, { forma: 'dinheiro', valor: recebido, troco }])
    setFormaSelecionada(null)
    setValorDinheiroRecebido('')
  }

  function lancarOutro(forma: string) {
    const v = parseFloat(valorPagamentoParcial.replace(/\./g, '').replace(',', '.') || '0')
    if (forma === 'vale') {
      if (!clienteSelecionado) return toast.error('Selecione um cliente para usar o vale')
      const valeGasto = pagamentosLancados.filter(p => p.forma === 'vale').reduce((s, p) => s + p.valor, 0)
      if (clienteSelecionado.saldo_vale_troca - valeGasto < v) return toast.error('Saldo de Vale-Troca insuficiente')
    }
    if (v > 0 && v <= (saldoRestante + 0.001)) {
      setPagamentosLancados(p => [...p, { forma, valor: v, troco: 0 }])
      setFormaSelecionada(null)
      setValorPagamentoParcial('')
    } else {
      toast.error('Valor inválido ou acima do saldo restante!')
    }
  }

  return (
    <div className="space-y-4">
      {/* Lista de Lançamentos */}
      {pagamentosLancados.length > 0 && (
        <div className="mb-4 space-y-2 max-h-36 overflow-y-auto border border-border rounded-xl p-3 bg-black/20">
          {pagamentosLancados.map((p, idx) => (
            <div key={idx} className="flex justify-between items-center text-xs font-bold text-text-primary bg-bg-input p-2 rounded-lg border border-border">
              <div className="flex flex-col">
                <span className="uppercase text-accent-light text-[10px]">
                  {p.forma === 'pix' ? 'PIX' : p.forma === 'credito' ? 'CARTÃO CRÉDITO' : p.forma === 'debito' ? 'CARTÃO DÉBITO' : p.forma === 'vale' ? 'VALE-TROCA' : 'DINHEIRO'}
                </span>
                {p.forma === 'dinheiro' && p.troco > 0 && (
                  <span className="text-[9px] text-text-muted">Recebido: {formatarMoeda(p.valor)} \| Troco: {formatarMoeda(p.troco)}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span>{formatarMoeda(p.forma === 'dinheiro' ? (p.valor - p.troco) : p.valor)}</span>
                <button onClick={() => setPagamentosLancados(prev => prev.filter((_, i) => i !== idx))} className="text-text-muted hover:text-danger transition-colors"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {saldoRestante > 0 ? (
        <>
          {!formaSelecionada ? (
            <div className="space-y-3">
              <p className="text-xs font-bold text-text-secondary uppercase">Escolha a forma para adicionar:</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { forma: 'dinheiro', label: 'Dinheiro', icon: <DollarSign size={16} />, color: 'text-success' },
                  { forma: 'credito', label: 'Crédito', icon: <CreditCard size={16} />, color: 'text-accent-light' },
                  { forma: 'debito', label: 'Débito', icon: <CreditCard size={16} />, color: 'text-info' },
                  { forma: 'pix', label: 'PIX', icon: <QrCode size={16} />, color: 'text-[#32BCAD]' },
                  { forma: 'vale', label: 'Vale', icon: <RefreshCcw size={16} />, color: 'text-warning' },
                ].map(p => (
                  <button 
                    key={p.forma} 
                    onClick={() => {
                      setFormaSelecionada(p.forma)
                      if (p.forma === 'dinheiro') setValorDinheiroRecebido(saldoRestante.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
                      else setValorPagamentoParcial(saldoRestante.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
                    }} 
                    className="flex flex-col items-center gap-2 p-3 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/40 transition-colors group"
                  >
                    <span className={`${p.color} group-hover:scale-110 transition-transform`}>{p.icon}</span>
                    <span className="text-[11px] font-bold text-text-primary">{p.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 bg-bg-input p-4 rounded-xl border border-border">
              <h4 className="text-xs font-bold text-accent-light uppercase">Lançar {formaSelecionada}</h4>
              {formaSelecionada === 'dinheiro' ? (
                <div className="space-y-3">
                  <input 
                    type="text" 
                    autoFocus 
                    value={valorDinheiroRecebido} 
                    onChange={e => {
                      const cleanVal = e.target.value.replace(/\D/g, '')
                      if (!cleanVal) {
                        setValorDinheiroRecebido('')
                        return
                      }
                      const cents = parseInt(cleanVal, 10)
                      const formatted = (cents / 100).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })
                      setValorDinheiroRecebido(formatted)
                    }} 
                    className="w-full h-11 px-3 bg-bg-sidebar border border-border rounded-lg text-text-primary text-lg font-bold focus:border-accent outline-none" 
                  />
                  <div className="flex justify-between text-xs font-bold text-text-secondary">
                    <span>Valor a abater:</span><span>{formatarMoeda(Math.min(dinheiroVal, saldoRestante))}</span>
                  </div>
                  {dinheiroVal > saldoRestante && (
                    <div className="flex justify-between text-xs font-bold text-success">
                      <span>Troco a devolver:</span><span>{formatarMoeda(dinheiroVal - saldoRestante)}</span>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2 border-t border-border">
                    <button onClick={() => setFormaSelecionada(null)} className="flex-1 h-9 bg-bg-sidebar hover:bg-bg-hover text-text-secondary font-bold text-xs rounded-lg">Voltar</button>
                    <button onClick={lancarDinheiro} disabled={dinheiroVal <= 0} className="flex-1 h-9 bg-success hover:bg-success/80 text-[#1B5E20] font-bold text-xs rounded-lg disabled:opacity-40">Adicionar</button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input 
                    type="text" 
                    autoFocus 
                    value={valorPagamentoParcial} 
                    onChange={e => {
                      const cleanVal = e.target.value.replace(/\D/g, '')
                      if (!cleanVal) {
                        setValorPagamentoParcial('')
                        return
                      }
                      const cents = parseInt(cleanVal, 10)
                      const formatted = (cents / 100).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })
                      setValorPagamentoParcial(formatted)
                    }} 
                    className="w-full h-11 px-3 bg-bg-sidebar border border-border rounded-lg text-text-primary text-lg font-bold focus:border-accent outline-none" 
                  />
                  {formaSelecionada === 'vale' && clienteSelecionado && (
                    <div className="p-2 bg-warning/10 border border-warning/20 rounded-lg text-[10px] font-bold text-warning text-center">
                      Saldo de Vale: {formatarMoeda(clienteSelecionado.saldo_vale_troca)}
                    </div>
                  )}
                  <div className="flex gap-2 pt-2 border-t border-border">
                    <button onClick={() => setFormaSelecionada(null)} className="flex-1 h-9 bg-bg-sidebar hover:bg-bg-hover text-text-secondary font-bold text-xs rounded-lg">Voltar</button>
                    <button onClick={() => lancarOutro(formaSelecionada)} disabled={parcialVal <= 0 || parcialVal > (saldoRestante + 0.01)} className="flex-1 h-9 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-xs rounded-lg disabled:opacity-40">Adicionar</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="p-4 bg-success/10 border border-success/20 rounded-xl text-center">
            <p className="text-sm font-black text-success">PAGAMENTO CONCLUÍDO!</p>
          </div>
          <button id="btn-confirmar-pagamento" onClick={() => finalizarVendaMultipla(pagamentosLancados)} className="w-full h-14 bg-success hover:bg-success/80 text-[#1B5E20] text-lg font-black rounded-xl transition-all shadow-lg shadow-success/20 flex items-center justify-center gap-2">
            <Check size={20} /> CONCLUIR COMPRA
          </button>
        </div>
      )}
      
      <button onClick={() => { setIsMultiplosPagamentos(false); setFormaSelecionada(null); setPagamentosLancados([]); setValorPagamentoParcial(''); setValorDinheiroRecebido(''); }} className="w-full py-2 hover:bg-bg-hover text-text-muted hover:text-text-primary text-xs font-bold rounded-lg transition-colors border border-dashed border-border mt-2">
        Voltar para Pagamento Rápido
      </button>
    </div>
  )
}
