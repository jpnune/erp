import { useState, useEffect } from 'react'
import { invoke } from '@/utils/api'
import type { MovEstoque } from '@/types'
import { Warehouse, ArrowDownCircle, ArrowUpCircle, RefreshCw } from 'lucide-react'
import { formatarDataHora } from '@/utils/formatters'

export default function Estoque() {
  const [historico, setHistorico] = useState<MovEstoque[]>([])

  useEffect(() => { loadHistorico() }, [])

  async function loadHistorico() {
    const res = await invoke<MovEstoque[]>('estoque:historico', { produtoId: null, limit: 100 })
    setHistorico(res || [])
  }

  const tipoIcon = (tipo: string) => {
    if (tipo === 'entrada') return <ArrowDownCircle size={16} className="text-success" />
    if (tipo === 'saida') return <ArrowUpCircle size={16} className="text-danger" />
    return <RefreshCw size={16} className="text-warning" />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Movimentação de Estoque</h1>
        <p className="text-text-secondary text-sm mt-1">Histórico de entradas, saídas e ajustes</p>
      </div>

      <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-bg-sidebar">
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Tipo</th>
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Produto</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Qtd</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Antes</th>
              <th className="text-right px-4 py-3 text-text-secondary font-medium">Depois</th>
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Motivo</th>
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Usuário</th>
              <th className="text-left px-4 py-3 text-text-secondary font-medium">Data</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {historico.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-text-muted"><Warehouse size={32} className="mx-auto mb-2 opacity-30" />Nenhuma movimentação registrada</td></tr>
            ) : historico.map(m => (
              <tr key={m.id} className="hover:bg-bg-hover/50">
                <td className="px-4 py-3 flex items-center gap-2">{tipoIcon(m.tipo)} <span className="capitalize text-text-primary">{m.tipo}</span></td>
                <td className="px-4 py-3 text-text-primary">{m.produto_nome}</td>
                <td className="px-4 py-3 text-right font-medium text-text-primary">{m.quantidade}</td>
                <td className="px-4 py-3 text-right text-text-secondary">{m.saldo_anterior}</td>
                <td className="px-4 py-3 text-right text-text-primary font-medium">{m.saldo_posterior}</td>
                <td className="px-4 py-3 text-text-secondary">{m.motivo || '—'}</td>
                <td className="px-4 py-3 text-text-secondary">{m.usuario_nome}</td>
                <td className="px-4 py-3 text-text-muted text-xs">{formatarDataHora(m.criado_em)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
