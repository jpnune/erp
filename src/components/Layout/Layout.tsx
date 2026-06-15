import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import { invoke } from '@/utils/api'
import { WifiOff, RefreshCw } from 'lucide-react'

export default function Layout() {
  const [isSyncing, setIsSyncing] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    let active = true

    async function triggerSync() {
      if (active) setIsSyncing(true)
      try {
        const res = await invoke<{ sucesso: boolean; registros?: number }>('sync:agora')
        if (res && res.sucesso) {
          // Não mostra o toast de sincronizado se os registros forem puramente sistêmicos (ex: configs sincronizadas automaticamente)
          // Mas garante que a página atualize os dados em tela se necessário
          window.dispatchEvent(new Event('sync-completed'))
        }
      } catch (err) {
        console.warn('Erro ao sincronizar:', err)
      } finally {
        if (active) setIsSyncing(false)
      }
    }

    async function checkPendencias() {
      try {
        const pendencias = await invoke<any[]>('sync:obter-pendencias')
        if (active) {
          setPendingCount(pendencias ? pendencias.length : 0)
        }
      } catch (err) {
        console.warn('Erro ao carregar pendências:', err)
      }
    }

    triggerSync()
    checkPendencias()

    return () => {
      active = false
    }
  }, []) // Executa apenas uma vez na inicialização/montagem do layout, e não a cada troca de aba (pathname)

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-bg-primary p-6 relative">
        {/* Indicador de Status de Sincronização */}
        {(isSyncing || pendingCount > 0) && (
          <div className="absolute top-4 right-4 z-50 flex items-center gap-2 bg-bg-card border border-border px-3 py-1.5 rounded-xl text-xs text-white shadow-lg shadow-black/50 animate-fade-in">
            {isSyncing ? (
              <>
                <RefreshCw size={14} className="animate-spin text-accent" />
                <span className="text-text-secondary">Sincronizando com nuvem...</span>
              </>
            ) : (
              <>
                <WifiOff size={14} className="text-warning animate-pulse" />
                <span className="text-warning font-bold">{pendingCount} alterações pendentes offline</span>
              </>
            )}
          </div>
        )}
        <div className="animate-fade-in h-full">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
