import { Settings, X, ArrowUpCircle, ArrowDownCircle, ShoppingCart, Lock, ShieldCheck } from 'lucide-react'
import PDVMenuCaixaResumo from './PDVMenuCaixaResumo'
import PDVMenuCaixaHistorico from './PDVMenuCaixaHistorico'
import PDVMenuCaixaConferencia from './PDVMenuCaixaConferencia'

interface PDVMenuCaixaModalProps {
  showMenuCaixa: boolean
  setShowMenuCaixa: (v: boolean) => void
  menuCaixaAcao: 'sangria' | 'suprimento' | 'fechamento' | 'historico' | 'resumo' | 'conferencia' | null
  setMenuCaixaAcao: (v: any) => void
  resumoCaixa: any
  setResumoCaixa: (v: any) => void
  conferenciaFechamento: any
  acaoValor: string
  setAcaoValor: (v: string) => void
  acaoMotivo: string
  setAcaoMotivo: (v: string) => void
  vendasHoje: any[]
  abrirSangriaComSenha: () => void
  executarAcaoCaixa: () => void
  finalizarFechamentoCaixa: () => void
  abrirResumoGerencial: () => void
  loadVendasHoje: () => void
  cancelarVendaHistorico: (id: number) => void
  reimprimirVenda: (id: number) => void
}

export default function PDVMenuCaixaModal({
  showMenuCaixa,
  setShowMenuCaixa,
  menuCaixaAcao,
  setMenuCaixaAcao,
  resumoCaixa,
  setResumoCaixa,
  conferenciaFechamento,
  acaoValor,
  setAcaoValor,
  acaoMotivo,
  setAcaoMotivo,
  vendasHoje,
  abrirSangriaComSenha,
  executarAcaoCaixa,
  finalizarFechamentoCaixa,
  abrirResumoGerencial,
  loadVendasHoje,
  cancelarVendaHistorico,
  reimprimirVenda
}: PDVMenuCaixaModalProps) {
  if (!showMenuCaixa) return null

  function fechar() {
    setShowMenuCaixa(false)
    setMenuCaixaAcao(null)
    setAcaoValor('')
    setAcaoMotivo('')
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-bg-sidebar border border-border rounded-2xl p-8 w-full max-w-lg animate-in fade-in zoom-in-95 duration-200 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-8 shrink-0">
          <h3 className="text-xl font-bold text-text-primary flex items-center gap-2">
            <Settings size={20} className="text-accent-light" /> Opções do Caixa
          </h3>
          <button onClick={fechar} className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted hover:text-text-primary transition-colors"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
          {!menuCaixaAcao ? (
            <div className="grid grid-cols-2 gap-4">
              <button onClick={abrirSangriaComSenha} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-warning/50 transition-colors group">
                <ArrowUpCircle size={28} className="text-warning group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-text-primary">Sangria</span>
              </button>
              <button onClick={() => setMenuCaixaAcao('suprimento')} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-info/50 transition-colors group">
                <ArrowDownCircle size={28} className="text-info group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-text-primary">Suprimento</span>
              </button>
              <button onClick={loadVendasHoje} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-border rounded-xl hover:bg-bg-hover hover:border-accent/50 transition-colors group">
                <ShoppingCart size={28} className="text-accent-light group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-text-primary">Histórico do Dia</span>
              </button>
              <button onClick={() => setMenuCaixaAcao('fechamento')} className="flex flex-col items-center gap-3 p-6 bg-bg-input border border-danger/20 rounded-xl hover:bg-danger/10 hover:border-danger/50 transition-colors group">
                <Lock size={28} className="text-danger group-hover:scale-110 transition-transform" /> <span className="text-sm font-bold text-danger">Fechar Caixa</span>
              </button>
              <button onClick={abrirResumoGerencial} className="col-span-2 flex items-center justify-center gap-3 p-4 bg-accent/10 border border-accent/20 rounded-xl hover:bg-accent/20 transition-colors group">
                <ShieldCheck size={20} className="text-accent-light" /> <span className="text-sm font-bold text-accent-light">Resumo Gerencial</span>
              </button>
            </div>
          ) : menuCaixaAcao === 'resumo' ? (
            <PDVMenuCaixaResumo resumoCaixa={resumoCaixa} voltar={() => { setMenuCaixaAcao(null); setResumoCaixa(null); }} />
          ) : menuCaixaAcao === 'historico' ? (
            <PDVMenuCaixaHistorico vendasHoje={vendasHoje} reimprimirVenda={reimprimirVenda} cancelarVendaHistorico={cancelarVendaHistorico} voltar={() => { setMenuCaixaAcao(null); }} />
          ) : menuCaixaAcao === 'conferencia' ? (
            <PDVMenuCaixaConferencia conferenciaFechamento={conferenciaFechamento} finalizarFechamentoCaixa={finalizarFechamentoCaixa} setMenuCaixaAcao={setMenuCaixaAcao} fechar={fechar} />
          ) : (
            <div className="space-y-6">
              <div className="flex justify-between items-center mb-2 pb-4 border-b border-border">
                <h4 className="text-lg font-bold text-text-primary capitalize">{menuCaixaAcao}</h4>
                <button onClick={() => { setMenuCaixaAcao(null); setAcaoValor(''); setAcaoMotivo(''); }} className="text-sm font-bold text-text-secondary hover:text-text-primary transition-colors">Voltar</button>
              </div>
              <div>
                <label className="block text-xs font-bold text-text-secondary uppercase mb-2">{menuCaixaAcao === 'fechamento' ? 'Valor Físico em Caixa (R$)' : 'Valor (R$)'}</label>
                <input 
                  id="input-valor-contado"
                  type="text" 
                  value={acaoValor} 
                  onChange={e => setAcaoValor(e.target.value.replace(/[^0-9.,]/g, ''))} 
                  onBlur={() => {
                    if (acaoValor) {
                      const num = parseFloat(acaoValor.replace(',', '.'))
                      if (!isNaN(num)) setAcaoValor(num.toFixed(2).replace('.', ','))
                    }
                  }}
                  placeholder="0,00"
                  className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-xl font-bold focus:border-accent outline-none" 
                />
              </div>
              {menuCaixaAcao !== 'fechamento' && (
                <div>
                  <label className="block text-xs font-bold text-text-secondary uppercase mb-2">Motivo / Justificativa</label>
                  <input type="text" value={acaoMotivo} onChange={e => setAcaoMotivo(e.target.value)} className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none" />
                </div>
              )}
              <button 
                id="btn-verificar-conferencia"
                onClick={executarAcaoCaixa} 
                disabled={!acaoValor} 
                className="w-full h-14 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-lg rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors mt-4"
              >
                {menuCaixaAcao === 'fechamento' ? 'Analisar Fechamento' : `Confirmar ${menuCaixaAcao}`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
