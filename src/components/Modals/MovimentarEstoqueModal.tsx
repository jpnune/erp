import { useState, useEffect } from 'react'
import { X, Save, ArrowUpCircle, ArrowDownCircle, Info, RefreshCw } from 'lucide-react'
import { toast } from 'react-hot-toast'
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

  useEffect(() => {
    if (produto && isOpen) {
      if (produto.estoque_atual < 0) {
        setTipo('ajuste')
        setQuantidade('0')
      } else {
        setTipo('entrada')
        setQuantidade('1')
      }
      setMotivo('')
    }
  }, [produto, isOpen])

  if (!isOpen || !produto) return null

  const handleSave = async () => {
    try {
      setLoading(true)
      const qtd = parseInt(quantidade)
      if (isNaN(qtd)) throw new Error('Quantidade inválida')
      if (tipo !== 'ajuste' && qtd <= 0) throw new Error('A quantidade de entrada/saída deve ser maior que zero')
      if (tipo === 'ajuste' && qtd < 0) throw new Error('O novo estoque não pode ser menor que zero')
      
      await onSave(
        tipo, 
        qtd, 
        motivo || (tipo === 'entrada' ? 'Entrada de mercadoria' : tipo === 'saida' ? 'Saída manual' : 'Ajuste de inventário')
      )
      onClose()
      setQuantidade('1')
      setMotivo('')
    } catch (err: any) {
      toast.error(err.message)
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
              <RefreshCw size={24} />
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
          <div className="grid grid-cols-3 gap-2">
            <button 
              onClick={() => setTipo('entrada')}
              className={`h-11 rounded-xl flex items-center justify-center gap-1.5 text-[10px] font-black uppercase transition-all border ${
                tipo === 'entrada' ? 'bg-success/10 border-success text-success font-black' : 'bg-white/5 border-border text-text-muted opacity-40'
              }`}
            >
              <ArrowUpCircle size={14} /> Entrada
            </button>
            <button 
              onClick={() => setTipo('saida')}
              className={`h-11 rounded-xl flex items-center justify-center gap-1.5 text-[10px] font-black uppercase transition-all border ${
                tipo === 'saida' ? 'bg-danger/10 border-danger text-danger font-black' : 'bg-white/5 border-border text-text-muted opacity-40'
              }`}
            >
              <ArrowDownCircle size={14} /> Saída
            </button>
            <button 
              onClick={() => setTipo('ajuste')}
              className={`h-11 rounded-xl flex items-center justify-center gap-1.5 text-[10px] font-black uppercase transition-all border ${
                tipo === 'ajuste' ? 'bg-accent/10 border-accent text-accent font-black' : 'bg-white/5 border-border text-text-muted opacity-40'
              }`}
            >
              <RefreshCw size={14} /> Ajustar
            </button>
          </div>

          <div className={`p-4 rounded-xl border flex items-center gap-3 ${
            produto.estoque_atual < 0 
              ? 'bg-danger/10 border-danger/20 text-danger' 
              : 'bg-white/5 border-white/5 text-white'
          }`}>
            {produto.estoque_atual < 0 ? <X size={18} className="animate-pulse" /> : <Info size={16} className="text-accent" />}
            <div>
              <p className={`text-[10px] font-bold uppercase ${produto.estoque_atual < 0 ? 'text-danger' : 'text-text-muted'}`}>
                {produto.estoque_atual < 0 ? 'Estoque Negativo Detectado!' : 'Estoque Atual'}
              </p>
              <p className="text-sm font-black">{produto.estoque_atual} unidades</p>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black text-text-muted uppercase mb-1.5">
              {tipo === 'ajuste' ? 'Novo Estoque Atual (Saldo Absoluto)' : 'Quantidade'}
            </label>
            <input 
              type="number"
              min={tipo === 'ajuste' ? '0' : '1'}
              value={quantidade}
              onChange={e => setQuantidade(e.target.value)}
              className="w-full h-12 px-4 bg-bg-input border border-border rounded-xl text-white text-lg font-black focus:border-accent outline-none text-center"
              placeholder={tipo === 'ajuste' ? 'Defina o novo estoque' : '0'}
            />
          </div>

          <div>
            <label className="block text-[10px] font-black text-text-muted uppercase mb-1.5">Motivo (Opcional)</label>
            <input 
              type="text"
              value={motivo}
              onChange={e => setMotivo(e.target.value)}
              className="w-full h-11 px-4 bg-bg-input border border-border rounded-xl text-white text-sm focus:border-accent outline-none"
              placeholder={tipo === 'ajuste' ? 'Ex: Inventário de estoque, Correção...' : 'Ex: Chegada de lote, Troca...'}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 h-12 border border-border text-text-secondary rounded-xl hover:bg-white/5 transition-colors text-xs font-black uppercase">Cancelar</button>
            <button 
              onClick={handleSave}
              disabled={loading || quantidade === '' || parseInt(quantidade) < 0 || (tipo !== 'ajuste' && parseInt(quantidade) === 0)}
              className={`flex-1 h-12 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 shadow-lg ${
                tipo === 'entrada' ? 'bg-success text-white shadow-success/20' : 
                tipo === 'saida' ? 'bg-danger text-white shadow-danger/20' :
                'bg-accent text-[#4A148C] shadow-accent/20 hover:bg-accent-light'
              } disabled:opacity-50`}
            >
              {loading ? 'Processando...' : (
                <>
                  <Save size={18} /> 
                  Confirmar {tipo === 'entrada' ? 'Entrada' : tipo === 'saida' ? 'Saída' : 'Ajuste'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
