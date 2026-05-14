import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useSessionTimeout } from '@/hooks/useSessionTimeout'
import { useAuthStore } from '@/store/authStore'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import Layout from '@/components/Layout/Layout'
import PDV from '@/pages/PDV'
import Produtos from '@/pages/Produtos'
import Clientes from '@/pages/Clientes'
import Fornecedores from '@/pages/Fornecedores'
import Estoque from '@/pages/Estoque'
import Relatorios from '@/pages/Relatorios'
import Admin from '@/pages/Admin'
import Cotacao from '@/pages/Cotacao'

function ProtectedRoute({ children, allowedProfiles }: { children: React.ReactNode, allowedProfiles?: string[] }) {
  const { isAuthenticated, usuario } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (allowedProfiles && usuario && !allowedProfiles.includes(usuario.perfil)) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

function AppContent() {
  useSessionTimeout()

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />
        <Route path="pdv" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente', 'caixa']}>
            <PDV />
          </ProtectedRoute>
        } />
          <Route path="produtos" element={
            <ProtectedRoute allowedProfiles={['admin', 'gerente', 'estoquista']}>
              <Produtos />
            </ProtectedRoute>
          } />
          <Route path="estoque" element={
            <ProtectedRoute allowedProfiles={['admin', 'gerente', 'estoquista']}>
              <Estoque />
            </ProtectedRoute>
          } />
          <Route path="clientes" element={
            <ProtectedRoute allowedProfiles={['admin', 'gerente', 'caixa']}>
              <Clientes />
            </ProtectedRoute>
          } />
          <Route path="fornecedores" element={
            <ProtectedRoute allowedProfiles={['admin', 'gerente', 'estoquista']}>
              <Fornecedores />
            </ProtectedRoute>
          } />
          <Route path="cotacao" element={
            <ProtectedRoute allowedProfiles={['admin', 'gerente', 'estoquista']}>
              <Cotacao />
            </ProtectedRoute>
          } />
          <Route path="relatorios" element={
            <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
              <Relatorios />
            </ProtectedRoute>
          } />
        <Route path="admin" element={
          <ProtectedRoute allowedProfiles={['admin']}>
            <Admin />
          </ProtectedRoute>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}
