import { useEffect } from 'react'

/**
 * Hook customizado para recarregar dados da página quando uma sincronização com o Supabase é concluída.
 * @param onSyncCompleted Callback executado quando o evento de sincronização finalizada ocorre.
 */
export function useSync(onSyncCompleted: () => void | Promise<void>) {
  useEffect(() => {
    function handleSync() {
      onSyncCompleted()
    }

    window.addEventListener('sync-completed', handleSync)
    
    return () => {
      window.removeEventListener('sync-completed', handleSync)
    }
  }, [onSyncCompleted])
}
