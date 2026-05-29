import { Printer } from 'lucide-react'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'

interface PDVMenuCaixaHistoricoProps {
  vendasHoje: any[]
  reimprimirVenda: (id: number) => void
  cancelarVendaHistorico: (id: number) => void
  voltar: () => void
}

export default function PDVMenuCaixaHistorico({
  vendasHoje,
  reimprimirVenda,
  cancelarVendaHistorico,
  voltar
}: PDVMenuCaixaHistoricoProps) {
  return (
    <div className="flex-1 space-y-3 animate-in fade-in duration-200">
      <div className="flex justify-between items-center mb-4 pb-4 border-b border-border">
        <h4 className="text-lg font-bold text-text-primary">Vendas de Hoje</h4>
        <button onClick={voltar} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Voltar</button>
      </div>
      {vendasHoje.length === 0 ? (
        <p className="text-sm text-text-muted text-center py-8">Nenhuma venda hoje.</p>
      ) : vendasHoje.map(v => (
        <div key={v.id} className={`p-4 rounded-xl border ${v.status === 'cancelada' ? 'bg-danger/5 border-danger/20' : 'bg-bg-input border-border'} flex justify-between items-center`}>
          <div>
            <p className="font-mono text-accent-light text-xs font-bold mb-1">{v.numero}</p>
            <p className="text-xs font-medium text-text-muted mb-1">{formatarDataHora(v.data_hora)}</p>
            <p className="text-base font-black text-text-primary">{formatarMoeda(v.total)}</p>
          </div>
          {v.status === 'concluida' ? (
            <div className="flex flex-col gap-2">
              <button onClick={() => reimprimirVenda(v.id)} title="Reimprimir Cupom" className="flex items-center justify-center gap-2 h-9 px-3 bg-bg-hover text-text-primary hover:bg-accent/10 hover:text-accent-light font-bold rounded-lg transition-colors"><Printer size={14} /> Reimprimir</button>
              <button onClick={() => cancelarVendaHistorico(v.id)} className="flex items-center justify-center gap-2 h-9 px-3 bg-danger/10 text-danger hover:bg-danger hover:text-white font-bold rounded-lg transition-colors text-sm">Cancelar</button>
            </div>
          ) : (
            <span className="text-xs font-black text-danger uppercase px-3 py-1.5 bg-danger/10 rounded-lg">Cancelada</span>
          )}
        </div>
      ))}
    </div>
  )
}
