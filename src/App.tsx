import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useSessionTimeout } from '@/hooks/useSessionTimeout'
import { useAuthStore } from '@/store/authStore'
import { useThemeStore } from '@/store/themeStore'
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
  const { usuario } = useAuthStore()

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={
          usuario?.perfil === 'vendedor' 
            ? <Navigate to="/pdv" replace /> 
            : <Dashboard />
        } />
        <Route path="pdv" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente', 'vendedor']}>
            <PDV />
          </ProtectedRoute>
        } />
        <Route path="produtos" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
            <Produtos />
          </ProtectedRoute>
        } />
        <Route path="estoque" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
            <Estoque />
          </ProtectedRoute>
        } />
        <Route path="clientes" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente', 'vendedor']}>
            <Clientes />
          </ProtectedRoute>
        } />
        <Route path="fornecedores" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
            <Fornecedores />
          </ProtectedRoute>
        } />
        <Route path="cotacao" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
            <Cotacao />
          </ProtectedRoute>
        } />
        <Route path="relatorios" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
            <Relatorios />
          </ProtectedRoute>
        } />
        <Route path="admin" element={
          <ProtectedRoute allowedProfiles={['admin', 'gerente']}>
            <Admin />
          </ProtectedRoute>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

import { Toaster } from 'react-hot-toast'

export default function App() {
  // Carrega e aplica o tema na inicialização
  useThemeStore()

  return (
    <BrowserRouter>
      <AppContent />
      <Toaster position="top-right" />
    </BrowserRouter>
  )
}
