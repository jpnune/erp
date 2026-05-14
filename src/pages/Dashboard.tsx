import { useEffect, useState } from 'react'
import { invoke } from '@/utils/api'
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

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const [k, v, t] = await Promise.all([
      invoke<KPIsDashboard>('dashboard:kpis'),
      invoke<Venda30Dias[]>('dashboard:vendas-30-dias'),
      invoke<TopProduto[]>('dashboard:top-produtos'),
    ])
    setKpis(k)
    setVendas30(v)
    setTopProdutos(t)
  }

  const kpiCards = kpis ? [
    { label: 'Vendas Hoje', value: String(kpis.vendas_dia), sub: formatarMoeda(kpis.valor_dia), icon: <ShoppingCart size={22} />, color: 'text-accent-light', bg: 'bg-accent/10' },
    { label: 'Ticket Médio', value: formatarMoeda(kpis.ticket_medio), sub: 'por venda', icon: <TrendingUp size={22} />, color: 'text-success', bg: 'bg-success/10' },
    { label: 'Estoque Crítico', value: String(kpis.estoque_critico), sub: 'produtos abaixo do mínimo', icon: <AlertTriangle size={22} />, color: kpis.estoque_critico > 0 ? 'text-warning' : 'text-success', bg: kpis.estoque_critico > 0 ? 'bg-warning/10' : 'bg-success/10' },
    { label: 'Caixa', value: kpis.caixa_aberto ? 'Aberto' : 'Fechado', sub: kpis.caixa_aberto ? 'Em operação' : 'Nenhum caixa aberto', icon: <Wallet size={22} />, color: kpis.caixa_aberto ? 'text-success' : 'text-text-muted', bg: kpis.caixa_aberto ? 'bg-success/10' : 'bg-bg-hover' },
  ] : []

  const barColors = ['#7C3AED', '#A78BFA', '#C4B5FD', '#8B5CF6', '#6D28D9']

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Dashboard</h1>
        <p className="text-text-secondary text-sm mt-1">Visão geral do seu negócio</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => (
          <div key={i} className="bg-bg-card border border-border rounded-xl p-5 hover:border-border-light transition-colors animate-fade-in" style={{ animationDelay: `${i * 80}ms` }}>
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-lg ${card.bg} flex items-center justify-center ${card.color}`}>
                {card.icon}
              </div>
            </div>
            <p className="text-2xl font-bold text-text-primary">{card.value}</p>
            <p className="text-xs text-text-muted mt-1">{card.label}</p>
            <p className="text-xs text-text-secondary mt-0.5">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Vendas 30 dias */}
        <div className="lg:col-span-2 bg-bg-card border border-border rounded-xl p-5">
          <h2 className="text-base font-semibold text-text-primary mb-4">Vendas — Últimos 30 dias</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={vendas30}>
                <defs>
                  <linearGradient id="colorVendas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2D2D3D" />
                <XAxis dataKey="data" tick={{ fontSize: 11, fill: '#8B8BA7' }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11, fill: '#8B8BA7' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1E1E2E', border: '1px solid #2D2D3D', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: '#F1F1F5' }}
                  formatter={(value: number) => [formatarMoeda(value), 'Valor']}
                />
                <Area type="monotone" dataKey="valor" stroke="#7C3AED" strokeWidth={2} fill="url(#colorVendas)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 5 produtos */}
        <div className="bg-bg-card border border-border rounded-xl p-5">
          <h2 className="text-base font-semibold text-text-primary mb-4">Top 5 Produtos</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProdutos} layout="vertical" margin={{ left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2D2D3D" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#8B8BA7' }} />
                <YAxis type="category" dataKey="nome" tick={{ fontSize: 10, fill: '#8B8BA7' }} width={100} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1E1E2E', border: '1px solid #2D2D3D', borderRadius: 8, fontSize: 12 }}
                  formatter={(value: number) => [`${value} un.`, 'Vendidos']}
                />
                <Bar dataKey="total_vendido" radius={[0, 6, 6, 0]}>
                  {topProdutos.map((_, i) => (
                    <Cell key={i} fill={barColors[i % barColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
