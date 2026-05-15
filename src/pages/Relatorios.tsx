import { useState } from 'react'
import { invoke } from '@/utils/api'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'
import { BarChart3, Calendar, Download } from 'lucide-react'

interface VendaRelatorio {
  id: number; numero: string; data_hora: string; total: number; operador_nome: string; status: string
}

interface EstoqueRelatorio {
  id: number; nome: string; sku: string; fornecedor_nome: string; estoque_atual: number; preco_custo: number; preco_venda: number; valor_custo: number; valor_venda: number
}

interface FluxoCaixaRelatorio {
  data: string; vendas: number; sangrias: number; suprimentos: number
}

export default function Relatorios() {
  const [tipo, setTipo] = useState('vendas')
  const [dataInicio, setDataInicio] = useState(() => new Date().toISOString().slice(0, 10))
  const [dataFim, setDataFim] = useState(() => new Date().toISOString().slice(0, 10))
  const [dadosVendas, setDadosVendas] = useState<VendaRelatorio[]>([])
  const [dadosEstoque, setDadosEstoque] = useState<EstoqueRelatorio[]>([])
  const [dadosFluxo, setDadosFluxo] = useState<FluxoCaixaRelatorio[]>([])

  async function gerarRelatorio() {
    setDadosVendas([])
    setDadosEstoque([])
    setDadosFluxo([])
    
    if (tipo === 'vendas') {
      const res = await invoke<VendaRelatorio[]>('vendas:relatorio', { dataInicio, dataFim })
      setDadosVendas(res || [])
    } else if (tipo === 'estoque') {
      const res = await invoke<EstoqueRelatorio[]>('relatorios:estoque')
      setDadosEstoque(res || [])
    } else if (tipo === 'fluxo_caixa') {
      const res = await invoke<FluxoCaixaRelatorio[]>('relatorios:fluxo-caixa', { dataInicio, dataFim })
      setDadosFluxo(res || [])
    }
  }

  const totalVendas = dadosVendas.reduce((s, v) => s + v.total, 0)
  const totalCustoEstoque = dadosEstoque.reduce((s, p) => s + p.valor_custo, 0)
  const totalVendaEstoque = dadosEstoque.reduce((s, p) => s + p.valor_venda, 0)

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-text-primary">Relatórios</h1><p className="text-text-secondary text-sm mt-1">Análise de vendas e desempenho</p></div>

      <div className="bg-bg-card border border-border rounded-xl p-5 flex items-end gap-4">
        <div><label className="block text-xs font-medium text-text-secondary mb-1">Tipo</label>
          <select value={tipo} onChange={e => setTipo(e.target.value)} className="h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm">
            <option value="vendas">Vendas por Período</option>
            <option value="fluxo_caixa">Fluxo de Caixa</option>
            <option value="estoque">Estoque Atual</option>
          </select>
        </div>
        {tipo !== 'estoque' && (
          <>
            <div><label className="block text-xs font-medium text-text-secondary mb-1">Data Início</label>
              <div className="relative"><Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className="h-10 pl-9 pr-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm w-36" /></div>
            </div>
            <div><label className="block text-xs font-medium text-text-secondary mb-1">Data Fim</label>
              <div className="relative"><Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="h-10 pl-9 pr-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm w-36" /></div>
            </div>
          </>
        )}
        <button onClick={gerarRelatorio} className="h-10 px-5 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-sm font-medium transition-colors flex items-center gap-2"><Download size={16} /> Gerar</button>
      </div>

      {tipo === 'vendas' && dadosVendas.length > 0 && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex gap-4">
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Total de Vendas</p><p className="text-2xl font-bold text-text-primary">{dadosVendas.length}</p></div>
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Valor Total</p><p className="text-2xl font-bold text-accent-light">{formatarMoeda(totalVendas)}</p></div>
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Ticket Médio</p><p className="text-2xl font-bold text-success">{formatarMoeda(totalVendas / dadosVendas.length)}</p></div>
          </div>
          <div className="bg-bg-card border border-border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-bg-sidebar">
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Nº</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Data/Hora</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Operador</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Total</th>
                <th className="text-center px-4 py-3 text-text-secondary font-medium">Status</th>
              </tr></thead>
              <tbody className="divide-y divide-border/50">
                {dadosVendas.map(v => (
                  <tr key={v.id} className="hover:bg-bg-hover/50">
                    <td className="px-4 py-3 font-mono text-accent-light text-xs">{v.numero}</td>
                    <td className="px-4 py-3 text-text-secondary text-xs">{formatarDataHora(v.data_hora)}</td>
                    <td className="px-4 py-3 text-text-primary">{v.operador_nome}</td>
                    <td className="px-4 py-3 text-right font-medium text-text-primary">{formatarMoeda(v.total)}</td>
                    <td className="px-4 py-3 text-center"><span className={`text-xs px-2 py-0.5 rounded-full ${v.status === 'concluida' ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger'}`}>{v.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tipo === 'estoque' && dadosEstoque.length > 0 && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex gap-4">
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Itens Cadastrados</p><p className="text-2xl font-bold text-text-primary">{dadosEstoque.length}</p></div>
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Total Custo (Estoque Atual)</p><p className="text-2xl font-bold text-warning">{formatarMoeda(totalCustoEstoque)}</p></div>
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Total Venda (Potencial)</p><p className="text-2xl font-bold text-success">{formatarMoeda(totalVendaEstoque)}</p></div>
          </div>
          <div className="bg-bg-card border border-border rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-bg-sidebar">
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Produto</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">SKU</th>
                <th className="text-center px-4 py-3 text-text-secondary font-medium">Qtd Atual</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Preço Custo</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Preço Venda</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Valor Custo Total</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Valor Venda Total</th>
              </tr></thead>
              <tbody className="divide-y divide-border/50">
                {dadosEstoque.map(p => (
                  <tr key={p.id} className="hover:bg-bg-hover/50">
                    <td className="px-4 py-3 text-text-primary font-medium">{p.nome}</td>
                    <td className="px-4 py-3 text-text-secondary text-xs">{p.sku}</td>
                    <td className="px-4 py-3 text-center text-text-primary font-bold">{p.estoque_atual}</td>
                    <td className="px-4 py-3 text-right text-text-secondary">{formatarMoeda(p.preco_custo)}</td>
                    <td className="px-4 py-3 text-right text-accent-light font-medium">{formatarMoeda(p.preco_venda)}</td>
                    <td className="px-4 py-3 text-right text-warning/80">{formatarMoeda(p.valor_custo)}</td>
                    <td className="px-4 py-3 text-right text-success">{formatarMoeda(p.valor_venda)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tipo === 'fluxo_caixa' && dadosFluxo.length > 0 && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-bg-card border border-border rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-bg-sidebar">
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Data (Fechamento)</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Total Vendas</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Sangrias (Retiradas)</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Suprimentos (Entradas)</th>
                <th className="text-right px-4 py-3 text-text-secondary font-medium">Resultado Final</th>
              </tr></thead>
              <tbody className="divide-y divide-border/50">
                {dadosFluxo.map((f, i) => {
                  const resultado = f.vendas + f.suprimentos - f.sangrias;
                  return (
                    <tr key={i} className="hover:bg-bg-hover/50">
                      <td className="px-4 py-3 text-text-primary font-medium">{f.data.split('-').reverse().join('/')}</td>
                      <td className="px-4 py-3 text-right text-success font-medium">{formatarMoeda(f.vendas)}</td>
                      <td className="px-4 py-3 text-right text-danger">{formatarMoeda(f.sangrias)}</td>
                      <td className="px-4 py-3 text-right text-info">{formatarMoeda(f.suprimentos)}</td>
                      <td className="px-4 py-3 text-right font-bold text-accent-light">{formatarMoeda(resultado)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dadosVendas.length === 0 && dadosEstoque.length === 0 && dadosFluxo.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-text-muted">
          <BarChart3 size={48} className="mb-3 opacity-20" />
          <p className="text-sm">Selecione o período e clique em "Gerar" para ver o relatório</p>
        </div>
      )}
    </div>
  )
}
