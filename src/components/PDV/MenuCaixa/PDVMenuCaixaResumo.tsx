import { DollarSign, ArrowDownCircle, ArrowUpCircle } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'

interface PDVMenuCaixaResumoProps {
  resumoCaixa: any
  voltar: () => void
}

export default function PDVMenuCaixaResumo({ resumoCaixa, voltar }: PDVMenuCaixaResumoProps) {
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex justify-between items-center mb-2 pb-4 border-b border-border">
        <h4 className="text-lg font-bold text-text-primary">Resumo do Dia</h4>
        <button onClick={voltar} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Voltar</button>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 bg-bg-input border border-border rounded-xl">
          <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Fundo Inicial</p>
          <p className="text-lg font-black text-text-primary">{formatarMoeda(resumoCaixa?.fundo_inicial || 0)}</p>
        </div>
        <div className="p-4 bg-bg-input border border-border rounded-xl">
          <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Total Vendas (Geral)</p>
          <p className="text-lg font-black text-accent-light">{formatarMoeda(resumoCaixa?.vendas_total || 0)}</p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between items-center p-4 bg-bg-input border border-border rounded-xl">
          <span className="text-sm font-medium text-text-secondary flex items-center gap-2"><DollarSign size={14} className="text-success" /> Vendas em Dinheiro</span>
          <span className="text-base font-bold text-text-primary">{(resumoCaixa?.vendas_dinheiro || 0) >= 0 ? '+' : ''} {formatarMoeda(resumoCaixa?.vendas_dinheiro || 0)}</span>
        </div>
        <div className="flex justify-between items-center p-4 bg-bg-input border border-border rounded-xl">
          <span className="text-sm font-medium text-text-secondary flex items-center gap-2"><ArrowDownCircle size={14} className="text-info" /> Suprimentos</span>
          <span className="text-base font-bold text-text-primary">{(resumoCaixa?.suprimentos || 0) >= 0 ? '+' : ''} {formatarMoeda(resumoCaixa?.suprimentos || 0)}</span>
        </div>
        <div className="flex justify-between items-center p-4 bg-bg-input border border-border rounded-xl">
          <span className="text-sm font-medium text-text-secondary flex items-center gap-2"><ArrowUpCircle size={14} className="text-warning" /> Sangrias</span>
          <span className="text-base font-bold text-text-primary">{(resumoCaixa?.sangrias || 0) > 0 ? '-' : ''} {formatarMoeda(resumoCaixa?.sangrias || 0)}</span>
        </div>
      </div>

      <div className="p-5 bg-accent/10 border border-accent/20 rounded-2xl text-center">
        <p className="text-xs font-bold text-accent-light uppercase mb-1">Saldo em Gaveta (Dinheiro)</p>
        <p className="text-3xl font-black text-white">{formatarMoeda(resumoCaixa?.saldo_dinheiro || 0)}</p>
      </div>
    </div>
  )
}
