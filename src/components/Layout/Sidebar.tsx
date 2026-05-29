import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useThemeStore } from '@/store/themeStore'
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Warehouse,
  Users,
  Truck,
  BarChart3,
  Shield,
  LogOut,
  Candy,
  Calculator,
  Sun,
  Moon,
} from 'lucide-react'
import type { Perfil } from '@/types'

interface NavItem {
  path: string
  label: string
  icon: React.ReactNode
  profiles: Perfil[]
}

const navItems: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: <LayoutDashboard size={20} />, profiles: ['admin', 'gerente'] },
  { path: '/pdv', label: 'Frente de Caixa', icon: <ShoppingCart size={20} />, profiles: ['admin', 'gerente', 'vendedor'] },
  { path: '/produtos', label: 'Produtos', icon: <Package size={20} />, profiles: ['admin', 'gerente'] },
  { path: '/estoque', label: 'Estoque', icon: <Warehouse size={20} />, profiles: ['admin', 'gerente'] },
  { path: '/clientes', label: 'Clientes', icon: <Users size={20} />, profiles: ['admin', 'gerente', 'vendedor'] },
  { path: '/fornecedores', label: 'Fornecedores', icon: <Truck size={20} />, profiles: ['admin', 'gerente'] },
  { path: '/cotacao', label: 'Cotação de Compra', icon: <Calculator size={20} />, profiles: ['admin', 'gerente'] },
  { path: '/relatorios', label: 'Relatórios', icon: <BarChart3 size={20} />, profiles: ['admin', 'gerente'] },
  { path: '/admin', label: 'Administração', icon: <Shield size={20} />, profiles: ['admin', 'gerente'] },
]

export default function Sidebar() {
  const { usuario, logout } = useAuthStore()
  const { tema, toggleTema } = useThemeStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const filteredItems = navItems.filter(item =>
    usuario ? item.profiles.includes(usuario.perfil) : false
  )

  return (
    <aside className="w-64 h-screen bg-bg-sidebar border-r border-border flex flex-col shrink-0 transition-colors duration-200">
      {/* Logo */}
      <div id="sidebar-logo-area" className="flex items-center justify-between gap-3 px-5 py-6 border-b border-border transition-colors duration-200">
        <div className="flex items-center gap-3">
          <div id="sidebar-logo-icone" className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shadow-lg shadow-accent/20 transition-all duration-200">
            <Candy size={22} className="text-white" />
          </div>
          <div>
            <h1 id="sidebar-logo-nome" className="text-lg font-bold gradient-text">Lollipop</h1>
            <p id="sidebar-logo-subtitulo" className="text-xs text-text-muted">Sistema ERP</p>
          </div>
        </div>

        {/* Switch de Tema */}
        <button
          id="btn-toggle-tema"
          onClick={toggleTema}
          className="p-2 rounded-lg bg-bg-hover hover:bg-border text-text-secondary hover:text-text-primary transition-all duration-200"
          title={tema === 'light' ? 'Ativar Modo Escuro' : 'Ativar Modo Claro'}
        >
          {tema === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </div>

      {/* Navigation */}
      <nav id="sidebar-nav" className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {filteredItems.map((item) => {
          // Mapa de rotas para IDs semânticos dos links
          const navIdMap: Record<string, string> = {
            '/':            'nav-link-dashboard',
            '/pdv':         'nav-link-pdv',
            '/produtos':    'nav-link-produtos',
            '/estoque':     'nav-link-estoque',
            '/clientes':    'nav-link-clientes',
            '/fornecedores':'nav-link-fornecedores',
            '/cotacao':     'nav-link-cotacao',
            '/relatorios':  'nav-link-relatorios',
            '/admin':       'nav-link-admin',
          };
          return (
            <NavLink
              key={item.path}
              id={navIdMap[item.path]}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200
                ${isActive
                  ? 'bg-accent/15 text-accent-light border border-accent/20'
                  : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary border border-transparent'
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      {/* User info + Logout */}
      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3 mb-3">
          <div id="sidebar-usuario-avatar" className="w-9 h-9 rounded-full bg-accent/20 flex items-center justify-center text-accent-light text-sm font-bold">
            {usuario?.nome.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p id="sidebar-usuario-nome" className="text-sm font-medium text-text-primary truncate">{usuario?.nome}</p>
            <p id="sidebar-usuario-perfil" className="text-xs text-text-muted capitalize">{usuario?.perfil}</p>
          </div>
        </div>
        <button
          id="btn-logout"
          onClick={handleLogout}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-danger hover:bg-danger-bg transition-colors"
        >
          <LogOut size={16} />
          Sair do sistema
        </button>
      </div>
    </aside>
  )
}
