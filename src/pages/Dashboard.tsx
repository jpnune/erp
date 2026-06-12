import { useEffect, useState } from 'react'
import { invoke } from '@/utils/api'
import { useSync } from '@/hooks/useSync'
import { formatarMoeda } from '@/utils/formatters'
import type { KPIsDashboard } from '@/types'
import {
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Wallet,
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from 'recharts'

interface Venda30Dias {
  data: string
  total: number
  valor: number
}

interface TopProduto {
  nome: string
  sku: string
  total_vendido: number
  total_valor: number
}

export default function Dashboard() {
  const [kpis, setKpis] = useState<KPIsDashboard | null>(null)
  const [vendas30, setVendas30] = useState<Venda30Dias[]>([])
  const [topProdutos, setTopProdutos] = useState<TopProduto[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [])

  useSync(loadData)

  async function loadData() {
    setLoading(true)
    try {
      const [k, v, t] = await Promise.all([
        invoke<KPIsDashboard>('dashboard:kpis'),
        invoke<Venda30Dias[]>('dashboard:vendas-30-dias'),
        invoke<TopProduto[]>('dashboard:top-produtos'),
      ])
      setKpis(k)
      setVendas30(v)
      setTopProdutos(t)
    } finally {
      setLoading(false)
    }
  }

  const kpiCards = kpis ? [
    { 
      label: 'Faturamento Hoje', 
      value: formatarMoeda(kpis.valor_dia), 
      sub: `${kpis.vendas_dia} vendas realizadas`, 
      icon: <ShoppingCart size={20} />, 
      color: 'text-accent-light', 
      bg: 'bg-accent/10' 
    },
    { 
      label: 'Ticket Médio', 
      value: formatarMoeda(kpis.ticket_medio), 
      sub: 'valor por cliente', 
      icon: <TrendingUp size={20} />, 
      color: 'text-success', 
      bg: 'bg-success/10' 
    },
    { 
      label: 'Estoque Crítico', 
      value: String(kpis.estoque_critico), 
      sub: 'itens abaixo do mínimo', 
      icon: <AlertTriangle size={20} />, 
      color: kpis.estoque_critico > 0 ? 'text-error' : 'text-text-muted', 
      bg: kpis.estoque_critico > 0 ? 'bg-error/10' : 'bg-bg-input' 
    },
    { 
      label: 'Status do Caixa', 
      value: kpis.caixa_aberto ? 'Operando' : 'Fechado', 
      sub: kpis.caixa_aberto ? 'Pronto para vendas' : 'Aguardando abertura', 
      icon: <Wallet size={20} />, 
      color: kpis.caixa_aberto ? 'text-success' : 'text-text-muted', 
      bg: kpis.caixa_aberto ? 'bg-success/10' : 'bg-bg-input' 
    },
  ] : []

  const barColors = ['#8B5CF6', '#7C3AED', '#6D28D9', '#4C1D95', '#2E1065']

  if (loading && !kpis) {
    return <div id="dashboard-loading" className="h-full flex items-center justify-center text-text-muted">Carregando indicadores...</div>
  }

  return (
    <div className="space-y-8 pb-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Dashboard</h1>
          <p className="text-text-secondary mt-1">Desempenho e indicadores em tempo real</p>
        </div>
        <button 
          id="btn-atualizar-dados"
          onClick={loadData}
          className="px-4 py-2 bg-bg-sidebar border border-border rounded-lg text-sm font-medium text-text-secondary hover:text-text-primary hover:border-border-light transition-all"
        >
          Atualizar Dados
        </button>
      </div>

      {/* KPI Cards */}
      <div id="kpi-cards-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpiCards.map((card, i) => {
          const cardIds = [
            'card-kpi-faturamento',
            'card-kpi-ticket-medio',
            'card-kpi-estoque-critico',
            'card-kpi-status-caixa',
          ];
          return (
            <div 
              key={i}
              id={cardIds[i]}
              className="bg-bg-sidebar border border-border rounded-2xl p-6 hover:border-accent/30 transition-all group relative overflow-hidden"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-10 h-10 rounded-xl ${card.bg} flex items-center justify-center ${card.color} group-hover:scale-110 transition-transform`}>
                  {card.icon}
                </div>
                <span className="text-sm font-medium text-text-muted uppercase tracking-wider">{card.label}</span>
              </div>
              <div>
                <p className="text-3xl font-bold text-text-primary mb-1">{card.value}</p>
                <p className="text-sm text-text-secondary">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart - Area Chart */}
        <div id="grafico-faturamento-30-dias" className="lg:col-span-2 bg-bg-sidebar border border-border rounded-2xl p-8">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-lg font-bold text-text-primary">Faturamento (30 dias)</h2>
            <div id="badge-atualizado-agora" className="flex items-center gap-2 text-xs text-text-muted bg-bg-input px-3 py-1.5 rounded-full border border-border">
              <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              Atualizado agora
            </div>
          </div>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={vendas30} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorValor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D2D3D" />
                <XAxis 
                  dataKey="data" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#8B8BA7' }} 
                  tickFormatter={(v) => {
                    const date = new Date(v);
                    return `${date.getDate()}/${date.getMonth() + 1}`;
                  }}
                  minTickGap={30}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#8B8BA7' }}
                  tickFormatter={(v) => `R$ ${v >= 1000 ? (v/1000).toFixed(0) + 'k' : v}`}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1E1E2E', border: '1px solid #2D2D3D', borderRadius: '12px', padding: '12px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                  itemStyle={{ color: '#F1F1F5', fontSize: '13px' }}
                  labelStyle={{ color: '#8B8BA7', marginBottom: '4px', fontSize: '11px' }}
                  formatter={(value: any) => [formatarMoeda(Number(value)), 'Faturamento']}
                />
                <Area 
                  type="monotone" 
                  dataKey="valor" 
                  stroke="#8B5CF6" 
                  strokeWidth={3} 
                  fillOpacity={1} 
                  fill="url(#colorValor)" 
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Side Chart - Bar Chart */}
        <div id="grafico-mais-vendidos" className="bg-bg-sidebar border border-border rounded-2xl p-8 flex flex-col">
          <h2 className="text-lg font-bold text-text-primary mb-8">Mais Vendidos</h2>
          <div className="flex-1 w-full min-h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProdutos} layout="vertical" margin={{ left: -20, right: 20 }}>
                <XAxis type="number" hide />
                <YAxis 
                  type="category" 
                  dataKey="nome" 
                  width={110} 
                  axisLine={false} 
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#F1F1F5', fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{ backgroundColor: '#1E1E2E', border: '1px solid #2D2D3D', borderRadius: '12px' }}
                  formatter={(value: any) => [`${value} unidades`, 'Vendas']}
                />
                <Bar 
                  dataKey="total_vendido" 
                  radius={[0, 8, 8, 0]} 
                  barSize={24}
                >
                  {topProdutos.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={barColors[index % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 pt-4 border-t border-border">
            <p id="legenda-volume-mensal" className="text-xs text-text-muted text-center italic">Baseado no volume de vendas mensal</p>
          </div>
        </div>
      </div>
    </div>
  )
}

