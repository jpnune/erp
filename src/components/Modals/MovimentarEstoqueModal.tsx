import { useState } from 'react'
import { X, Save, ArrowUpCircle, ArrowDownCircle, Info } from 'lucide-react'
import type { Produto } from '@/types'

interface MovimentarEstoqueModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (tipo: 'entrada' | 'saida' | 'ajuste', qtd: number, motivo: string) => Promise<void>
  produto: Produto | null
}

export default function MovimentarEstoqueModal({ isOpen, onClose, onSave, produto }: MovimentarEstoqueModalProps) {
  const [tipo, setTipo] = useState<'entrada' | 'saida' | 'ajuste'>('entrada')
  const [quantidade, setQuantidade] = useState('1')
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)

  if (!isOpen || !produto) return null

  const handleSave = async () => {
    try {
      setLoading(true)
      const qtd = parseInt(quantidade)
      if (isNaN(qtd) || qtd <= 0) throw new Error('Quantidade inválida')
      await onSave(tipo, qtd, motivo || (tipo === 'entrada' ? 'Entrada de mercadoria' : 'Saída manual'))
      onClose()
      setQuantidade('1')
      setMotivo('')
    } catch (err: any) {
      alert(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[110]">
      <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-md animate-fade-in shadow-[0_0_50px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-accent/10 rounded-lg text-accent">
              <ArrowUpCircle size={24} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-text-primary uppercase tracking-tight">Movimentar Estoque</h3>
              <p className="text-[10px] text-text-muted font-black uppercase tracking-widest">{produto.nome}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors"><X size={20} /></button>
        </div>

        <div className="space-y-6">
          {/* TIPO DE MOVIMENTAÇÃO */}
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => setTipo('entrada')}
              className={`h-12 rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase transition-all border ${
                tipo === 'entrada' ? 'bg-success/10 border-success text-success' : 'bg-white/5 border-border text-text-muted opacity-40'
              }`}
            >
              <ArrowUpCircle size={18} /> Entrada
            </button>
            <button 
              onClick={() => setTipo('saida')}
              className={`h-12 rounded-xl flex items-center justify-center gap-2 text-xs font-black uppercase transition-all border ${
                tipo === 'saida' ? 'bg-danger/10 border-danger text-danger' : 'bg-white/5 border-border text-text-muted opacity-40'
              }`}
            >
              <ArrowDownCircle size={18} /> Saída
            </button>
          </div>

          <div className="bg-white/5 p-4 rounded-xl border border-white/5 flex items-center gap-3">
            <Info size={16} className="text-accent" />
            <div>
              <p className="text-[10px] text-text-muted font-bold uppercase">Estoque Atual</p>
              <p className="text-sm font-black text-white">{produto.estoque_atual} unidades</p>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black text-text-muted uppercase mb-1.5">Quantidade</label>
            <input 
              type="number"
              min="1"
              value={quantidade}
              onChange={e => setQuantidade(e.target.value)}
              className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-lg font-black focus:border-accent outline-none text-center"
              placeholder="0"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black text-text-muted uppercase mb-1.5">Motivo (Opcional)</label>
            <input 
              type="text"
              value={motivo}
              onChange={e => setMotivo(e.target.value)}
              className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none"
              placeholder="Ex: Chegada de lote, Troca..."
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 h-12 border border-border text-text-secondary rounded-xl hover:bg-white/5 transition-colors text-xs font-black uppercase">Cancelar</button>
            <button 
              onClick={handleSave}
              disabled={loading || !quantidade || parseInt(quantidade) <= 0}
              className={`flex-1 h-12 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 shadow-lg ${
                tipo === 'entrada' ? 'bg-success text-white shadow-success/20' : 'bg-danger text-white shadow-danger/20'
              } disabled:opacity-50`}
            >
              {loading ? 'Processando...' : <><Save size={18} /> Confirmar {tipo === 'entrada' ? 'Entrada' : 'Saída'}</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
