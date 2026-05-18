import { useState } from 'react'
import { invoke } from '@/utils/api'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'
import { BarChart3, Calendar, Download, X } from 'lucide-react'

interface VendaRelatorio {
  id: number; numero: string; data_hora: string; total: number; operador_nome: string; status: string
}

interface EstoqueRelatorio {
  id: number; nome: string; sku: string; publico: string; fornecedor_nome: string; estoque_atual: number; preco_custo: number; preco_venda: number; valor_custo: number; valor_venda: number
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
  const [carregando, setCarregando] = useState(false)
  const [gerado, setGerado] = useState(false)
  const [vendaSelecionada, setVendaSelecionada] = useState<any | null>(null)

  function exportarCSV() {
    let csv = ''
    let filename = `relatorio_${tipo}_${dataInicio}_${dataFim}.csv`

    if (tipo === 'vendas' && dadosVendas.length > 0) {
      csv = 'Numero,Data,Operador,Total,Status\n'
      dadosVendas.forEach(v => {
        csv += `${v.numero},${v.data_hora},${v.operador_nome},${v.total},${v.status}\n`
      })
    } else if (tipo === 'estoque' && dadosEstoque.length > 0) {
      csv = 'Produto,SKU,Publico,Estoque,Custo,Venda\n'
      dadosEstoque.forEach(p => {
        csv += `${p.nome},${p.sku},${p.publico},${p.estoque_atual},${p.preco_custo},${p.preco_venda}\n`
      })
    } else if (tipo === 'fluxo_caixa' && dadosFluxo.length > 0) {
      csv = 'Data,Vendas,Sangrias,Suprimentos,Resultado\n'
      dadosFluxo.forEach(f => {
        csv += `${f.data},${f.vendas},${f.sangrias},${f.suprimentos},${f.vendas + f.suprimentos - f.sangrias}\n`
      })
    }

    if (!csv) return

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  async function gerarRelatorio() {
    setCarregando(true)
    setGerado(false)
    setDadosVendas([])
    setDadosEstoque([])
    setDadosFluxo([])
    
    try {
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
      setGerado(true)
    } finally {
      setCarregando(false)
    }
  }

  async function verDetalhesVenda(vendaId: number) {
    try {
      const v = await invoke<any>('vendas:buscar', { vendaId })
      if (v) setVendaSelecionada(v)
    } catch (err) {
      console.error(err)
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
          <select id="select-relatorio-tipo" value={tipo} onChange={e => setTipo(e.target.value)} className="h-10 px-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm">
            <option value="vendas">Vendas por Período</option>
            <option value="fluxo_caixa">Fluxo de Caixa</option>
            <option value="estoque">Estoque Atual</option>
          </select>
        </div>
        {tipo !== 'estoque' && (
          <>
            <div><label className="block text-xs font-medium text-text-secondary mb-1">Data Início</label>
              <div className="relative"><Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><input id="input-relatorio-data-inicio" type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className="h-10 pl-9 pr-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm w-36" /></div>
            </div>
            <div><label className="block text-xs font-medium text-text-secondary mb-1">Data Fim</label>
              <div className="relative"><Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" /><input id="input-relatorio-data-fim" type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="h-10 pl-9 pr-3 bg-bg-input border border-border rounded-lg text-text-primary text-sm w-36" /></div>
            </div>
          </>
        )}
        <button 
          id="btn-relatorio-gerar"
          onClick={gerarRelatorio} 
          disabled={carregando}
          className="h-10 px-5 bg-accent hover:bg-accent-hover disabled:opacity-50 text-[#4A148C] rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
        >
          {carregando ? 'Gerando...' : <><BarChart3 size={16} /> Gerar</>}
        </button>
        {gerado && (
          <button 
            id="btn-relatorio-exportar"
            onClick={exportarCSV} 
            className="h-10 px-5 bg-white/5 hover:bg-white/10 border border-border text-text-primary rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Download size={16} /> Exportar CSV
          </button>
        )}
      </div>

      {tipo === 'vendas' && dadosVendas.length > 0 && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex gap-4">
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Total de Vendas</p><p className="text-2xl font-bold text-text-primary">{dadosVendas.length}</p></div>
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Valor Total</p><p className="text-2xl font-bold text-accent-light">{formatarMoeda(totalVendas)}</p></div>
            <div className="bg-bg-card border border-border rounded-xl p-4 flex-1"><p className="text-xs text-text-muted">Ticket Médio</p><p className="text-2xl font-bold text-success">{formatarMoeda(totalVendas / dadosVendas.length)}</p></div>
          </div>
          <div className="bg-bg-card border border-border rounded-xl overflow-auto max-h-[calc(100vh-320px)]">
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
                  <tr 
                    key={v.id} 
                    onClick={() => verDetalhesVenda(v.id)}
                    className="hover:bg-bg-hover/50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-accent-light text-xs">{v.numero}</td>
                    <td className="px-4 py-3 text-text-secondary text-xs">{formatarDataHora(v.data_hora)}</td>
                    <td className="px-4 py-3 text-text-primary">{v.operador_nome}</td>
                    <td className="px-4 py-3 text-right font-medium text-text-primary">{formatarMoeda(v.total)}</td>
                    <td className="px-4 py-3 text-center"><span className={`text-xs px-2 py-0.5 rounded-full ${v.status === 'concluida' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>{v.status}</span></td>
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
          <div className="bg-bg-card border border-border rounded-xl overflow-auto max-h-[calc(100vh-320px)]">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-bg-sidebar">
                <th className="text-left px-4 py-3 text-text-secondary font-medium">Produto</th>
                <th className="text-left px-4 py-3 text-text-secondary font-medium">SKU</th>
                <th className="text-center px-4 py-3 text-text-secondary font-medium">Público</th>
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
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${p.publico === 'Infantil' ? 'bg-accent/10 text-accent' : 'bg-white/5 text-text-secondary'}`}>
                        {p.publico || '—'}
                      </span>
                    </td>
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
          <div className="bg-bg-card border border-border rounded-xl overflow-auto max-h-[calc(100vh-320px)]">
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

      {gerado && dadosVendas.length === 0 && dadosEstoque.length === 0 && dadosFluxo.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-text-muted">
          <BarChart3 size={48} className="mb-3 opacity-20" />
          <p className="text-sm">Nenhum dado encontrado para os filtros selecionados</p>
        </div>
      )}

      {!gerado && !carregando && (
        <div className="flex flex-col items-center justify-center py-20 text-text-muted border-2 border-dashed border-border/50 rounded-2xl">
          <BarChart3 size={48} className="mb-3 opacity-20" />
          <p className="text-sm">Selecione o tipo e o período, então clique em "Gerar" para visualizar os dados</p>
        </div>
      )}

      {/* MODAL DE DETALHES DA VENDA */}
      {vendaSelecionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-bg-card border border-border w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-border flex items-center justify-between bg-bg-sidebar">
              <div>
                <h3 className="text-lg font-black text-white uppercase tracking-tighter">Detalhes da Venda</h3>
                <p className="text-accent font-mono text-xs mt-1">{vendaSelecionada.numero}</p>
              </div>
              <button onClick={() => setVendaSelecionada(null)} className="p-2 hover:bg-white/5 rounded-xl text-text-muted transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              {/* INFO GERAL */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 bg-bg-sidebar rounded-xl border border-border">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Data/Hora</p>
                  <p className="text-xs text-text-primary">{new Date(vendaSelecionada.data_hora).toLocaleString('pt-BR')}</p>
                </div>
                <div className="p-3 bg-bg-sidebar rounded-xl border border-border">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Operador</p>
                  <p className="text-xs text-text-primary">{vendaSelecionada.operador_nome || 'Sistema'}</p>
                </div>
                <div className="p-3 bg-bg-sidebar rounded-xl border border-border">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Cliente</p>
                  <p className="text-xs text-text-primary">{vendaSelecionada.cliente_nome || 'Consumidor Final'}</p>
                </div>
                <div className="p-3 bg-bg-sidebar rounded-xl border border-border">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Status</p>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${vendaSelecionada.status === 'concluida' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                    {vendaSelecionada.status}
                  </span>
                </div>
              </div>

              {/* ITENS */}
              <div className="space-y-3">
                <p className="text-[10px] font-black text-text-muted uppercase tracking-widest">Produtos Comprados</p>
                <div className="border border-border rounded-2xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-bg-sidebar border-b border-border text-[10px] font-black text-text-muted uppercase">
                        <th className="text-left px-4 py-2">Produto</th>
                        <th className="text-center px-4 py-2">Qtd</th>
                        <th className="text-right px-4 py-2">Unitário</th>
                        <th className="text-right px-4 py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {vendaSelecionada.itens?.map((item: any, idx: number) => (
                        <tr key={idx} className="text-xs">
                          <td className="px-4 py-3">
                            <p className="text-text-primary font-bold">{item.produto_nome || 'Produto sem nome'}</p>
                            <p className="text-[10px] text-text-muted">{item.sku || 'N/A'}</p>
                          </td>
                          <td className="px-4 py-3 text-center text-text-secondary font-mono">{item.quantidade}</td>
                          <td className="px-4 py-3 text-right text-text-secondary">{formatarMoeda(item.preco_unitario)}</td>
                          <td className="px-4 py-3 text-right text-text-primary font-bold">{formatarMoeda(item.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PAGAMENTOS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <p className="text-[10px] font-black text-text-muted uppercase tracking-widest">Pagamentos</p>
                  <div className="space-y-2">
                    {vendaSelecionada.pagamentos?.map((p: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center p-2 bg-white/5 rounded-lg text-xs">
                        <span className="text-text-secondary uppercase font-bold">{p.forma}</span>
                        <span className="text-text-primary font-bold">{formatarMoeda(p.valor)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-4 border-t border-border md:border-t-0 md:pt-0">
                  <div className="flex justify-between text-xs">
                    <span className="text-text-muted">Subtotal</span>
                    <span className="text-text-secondary">{formatarMoeda(vendaSelecionada.subtotal || (vendaSelecionada.total + (vendaSelecionada.desconto || 0)))}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-text-muted">Desconto</span>
                    <span className="text-danger">-{formatarMoeda(vendaSelecionada.desconto)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-black pt-2 border-t border-border">
                    <span className="text-white uppercase tracking-tighter">Total</span>
                    <span className="text-accent">{formatarMoeda(vendaSelecionada.total)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 bg-bg-sidebar border-t border-border flex justify-end">
              <button 
                onClick={() => setVendaSelecionada(null)}
                className="px-6 h-10 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-black uppercase transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
