import { formatarMoeda } from '@/utils/formatters'

interface PDVPaymentDinheiroProps {
  total: number
  valorRecebido: string
  setValorRecebido: (v: string) => void
  finalizarVenda: (forma: string, troco?: number) => void
  setFormaSelecionada: (v: string | null) => void
}

export default function PDVPaymentDinheiro({
  total,
  valorRecebido,
  setValorRecebido,
  finalizarVenda,
  setFormaSelecionada
}: PDVPaymentDinheiroProps) {
  const recebidoNum = parseFloat(valorRecebido.replace(/\./g, '').replace(',', '.') || '0')
  const troco = Math.max(0, recebidoNum - total)

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-xs font-bold text-text-secondary uppercase mb-2">Valor Recebido (R$)</label>
        <input 
          type="text" 
          autoFocus
          value={valorRecebido} 
          onChange={e => {
            const cleanVal = e.target.value.replace(/\D/g, '')
            if (!cleanVal) {
              setValorRecebido('')
              return
            }
            const cents = parseInt(cleanVal, 10)
            const formatted = (cents / 100).toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            })
            setValorRecebido(formatted)
          }} 
          className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-2xl font-bold focus:border-accent outline-none transition-colors" 
        />
      </div>
      
      {recebidoNum >= total && (
        <div className="p-4 bg-success/10 border border-success/20 rounded-xl text-center animate-in fade-in duration-200">
          <p className="text-xs font-bold text-success uppercase mb-1">Troco a devolver</p>
          <p className="text-2xl font-black text-success leading-none">{formatarMoeda(troco)}</p>
        </div>
      )}
      
      <div className="flex gap-3 pt-4 border-t border-border">
        <button 
          onClick={() => setFormaSelecionada(null)} 
          className="flex-1 h-12 bg-bg-input hover:bg-bg-hover text-text-secondary hover:text-text-primary font-bold rounded-xl transition-colors"
        >
          Voltar
        </button>
        <button 
          id="btn-confirmar-pagamento"
          onClick={() => finalizarVenda('dinheiro', troco)}
          disabled={recebidoNum < total}
          className="flex-1 h-12 bg-success hover:bg-success/80 text-[#1B5E20] font-bold rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Confirmar Pagamento
        </button>
      </div>
    </div>
  )
}
