import { formatarMoeda } from '@/utils/formatters'

interface PDVMenuCaixaConferenciaProps {
  conferenciaFechamento: any
  finalizarFechamentoCaixa: () => void
  setMenuCaixaAcao: (v: any) => void
  fechar: () => void
}

export default function PDVMenuCaixaConferencia({
  conferenciaFechamento,
  finalizarFechamentoCaixa,
  setMenuCaixaAcao,
  fechar
}: PDVMenuCaixaConferenciaProps) {
  const dif = conferenciaFechamento?.diferenca || 0
  const isMatch = Math.abs(dif) < 0.01

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex justify-between items-center mb-2 pb-4 border-b border-border">
        <h4 className="text-lg font-bold text-text-primary">Conferência Final</h4>
        <button onClick={() => setMenuCaixaAcao('fechamento')} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Corrigir Valor</button>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-bg-input border border-border rounded-xl">
            <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Esperado em Gaveta</p>
            <p className="text-xl font-black text-text-primary">{formatarMoeda(conferenciaFechamento?.saldo_dinheiro || 0)}</p>
          </div>
          <div className="p-4 bg-bg-input border border-border rounded-xl">
            <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Valor Contado</p>
            <p className="text-xl font-black text-accent-light">{formatarMoeda(conferenciaFechamento?.contado || 0)}</p>
          </div>
        </div>

        <div className={`p-5 rounded-2xl text-center border-2 ${isMatch ? 'bg-success/10 border-success/30' : 'bg-danger/10 border-danger/30'}`}>
          <p className="text-xs font-bold uppercase mb-1">
            {dif > 0 ? 'Sobra de Caixa' : dif < 0 ? 'Falta de Caixa' : 'Caixa Batido'}
          </p>
          <p className={`text-3xl font-black ${isMatch ? 'text-success' : 'text-danger'}`}>
            {formatarMoeda(dif)}
          </p>
        </div>

        <div className="p-4 bg-bg-input/50 border border-white/5 rounded-xl space-y-2 text-[11px] text-text-secondary">
          <div className="flex justify-between"><span>Fundo Inicial:</span><span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.fundo_inicial || 0)}</span></div>
          <div className="flex justify-between"><span>Vendas (Dinheiro):</span><span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_dinheiro || 0)}</span></div>
          <div className="flex justify-between"><span>Vendas (Crédito):</span><span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_credito || 0)}</span></div>
          <div className="flex justify-between"><span>Vendas (Débito):</span><span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_debito || 0)}</span></div>
          <div className="flex justify-between"><span>Vendas (PIX):</span><span className="text-text-primary font-bold">{formatarMoeda(conferenciaFechamento?.vendas_pix || 0)}</span></div>
          <div className="flex justify-between"><span>Suprimentos/Sangrias:</span><span className="text-text-primary font-bold">{formatarMoeda((conferenciaFechamento?.suprimentos || 0) - (conferenciaFechamento?.sangrias || 0))}</span></div>
        </div>
      </div>

      <div className="flex gap-4">
        <button onClick={fechar} className="flex-1 h-14 bg-bg-hover text-text-primary font-bold rounded-xl transition-colors">Cancelar</button>
        <button 
          id="btn-finalizar-encerramento"
          onClick={finalizarFechamentoCaixa} 
          className="flex-[2] h-14 bg-success hover:bg-success/80 text-[#1B5E20] font-black text-lg rounded-xl transition-colors shadow-lg shadow-success/20"
        >
          Encerrar e Fechar Caixa
        </button>
      </div>
    </div>
  )
}
