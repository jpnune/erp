import { Wallet } from 'lucide-react'

interface PDVOpenCaixaProps {
  fundoTroco: string
  setFundoTroco: (v: string) => void
  abrirCaixa: () => void
}

export default function PDVOpenCaixa({ fundoTroco, setFundoTroco, abrirCaixa }: PDVOpenCaixaProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full">
      <div className="bg-bg-sidebar border border-accent/20 rounded-2xl p-10 max-w-md w-full text-center shadow-xl animate-in fade-in zoom-in-95 duration-300">
        <div className="relative w-16 h-16 mx-auto mb-6">
          <div className="w-full h-full rounded-2xl bg-accent/10 flex items-center justify-center">
            <Wallet size={28} className="text-accent-light" />
          </div>
        </div>
        
        <h2 className="text-2xl font-bold text-text-primary mb-2">Caixa Fechado</h2>
        <p className="text-sm font-medium text-text-secondary mb-8">Informe o Fundo de Troco inicial para iniciar suas vendas hoje.</p>
        
        <div className="relative mb-6">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-text-muted select-none pointer-events-none">R$</span>
          <input 
            type="text" 
            value={fundoTroco} 
            onChange={e => {
              const cleanVal = e.target.value.replace(/\D/g, '')
              if (!cleanVal) {
                setFundoTroco('')
                return
              }
              const cents = parseInt(cleanVal, 10)
              const formatted = (cents / 100).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
              })
              setFundoTroco(formatted)
            }} 
            onFocus={e => e.target.select()}
            autoFocus
            placeholder="0,00" 
            className="w-full h-14 pl-12 pr-4 bg-bg-input border border-border rounded-xl text-text-primary text-center text-2xl font-bold focus:border-accent outline-none transition-colors" 
          />
        </div>
        
        <button 
          onClick={abrirCaixa} 
          className="w-full h-12 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-base rounded-xl transition-colors"
        >
          Abrir Caixa Agora
        </button>
      </div>
    </div>
  )
}
