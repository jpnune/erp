import { useState } from 'react'
import { invoke } from '@/utils/api'
import { toast } from 'react-hot-toast'
import { X, ArrowUpCircle } from 'lucide-react'

interface PDVSangriaModalProps {
  isOpen: boolean
  onClose: () => void
  caixaId: number
  usuarioId: number
  onSuccess: () => void
}

export default function PDVSangriaModal({ isOpen, onClose, caixaId, usuarioId, onSuccess }: PDVSangriaModalProps) {
  const [valor, setValor] = useState('')
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)

  if (!isOpen) return null

  async function confirmar() {
    const valorNum = parseFloat(valor.replace(',', '.'))
    if (isNaN(valorNum) || valorNum <= 0 || !motivo.trim()) {
      toast.error('Informe um valor válido e um motivo')
      return
    }

    setLoading(true)
    try {
      const res = await invoke<{ sucesso: boolean; erro?: string }>('caixa:sangria', {
        caixa_id: caixaId,
        valor: valorNum,
        motivo: motivo.trim(),
        usuario_id: usuarioId
      })

      if (res.sucesso) {
        toast.success('Sangria realizada com sucesso!')
        setValor('')
        setMotivo('')
        onSuccess()
        onClose()
      } else {
        toast.error('Erro ao realizar sangria: ' + res.erro)
      }
    } catch (err: any) {
      toast.error('Erro de comunicação: ' + (err.message || err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-bg-sidebar border border-border rounded-2xl p-8 w-full max-w-md animate-in fade-in zoom-in-95 duration-200 shadow-2xl">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-xl font-bold text-text-primary flex items-center gap-2">
            <ArrowUpCircle size={20} className="text-warning" /> Sangria de Caixa
          </h3>
          <button 
            onClick={onClose} 
            className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted hover:text-text-primary transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase mb-2">Valor da Sangria (R$)</label>
            <input 
              id="input-valor-sangria"
              type="text" 
              value={valor} 
              onChange={e => {
                const val = e.target.value.replace(/[^0-9.,]/g, '')
                setValor(val)
              }} 
              onBlur={() => {
                if (valor) {
                  const num = parseFloat(valor.replace(',', '.'))
                  if (!isNaN(num)) {
                    setValor(num.toFixed(2).replace('.', ','))
                  }
                }
              }}
              placeholder="0,00"
              autoFocus
              className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary text-xl font-bold focus:border-accent outline-none transition-colors" 
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase mb-2">Motivo / Justificativa</label>
            <input 
              id="input-motivo-sangria"
              type="text" 
              value={motivo} 
              onChange={e => setMotivo(e.target.value)} 
              placeholder="Ex: Retirada de excesso de dinheiro"
              className="w-full h-14 px-4 bg-bg-input border border-border rounded-xl text-text-primary focus:border-accent outline-none transition-colors" 
            />
          </div>

          <button 
            id="btn-confirmar-sangria"
            onClick={confirmar} 
            disabled={!valor || !motivo.trim() || loading} 
            className="w-full h-14 bg-accent hover:bg-accent-hover text-[#4A148C] font-bold text-lg rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors mt-4"
          >
            Confirmar Sangria
          </button>
        </div>
      </div>
    </div>
  )
}
