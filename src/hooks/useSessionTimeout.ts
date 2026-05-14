import { useEffect, useRef } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useNavigate, useLocation } from 'react-router-dom'

const TIMEOUT_MS = 30 * 60 * 1000 // 30 minutos

export function useSessionTimeout() {
  const { isAuthenticated, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const resetTimeout = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    if (isAuthenticated) {
      timeoutRef.current = setTimeout(() => {
        logout()
        navigate('/login?timeout=true')
      }, TIMEOUT_MS)
    }
  }

  useEffect(() => {
    // Reset timeout when route changes
    resetTimeout()
  }, [location.pathname, isAuthenticated])

  useEffect(() => {
    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart']
    
    const handleActivity = () => {
      resetTimeout()
    }

    if (isAuthenticated) {
      events.forEach(event => window.addEventListener(event, handleActivity))
      resetTimeout()
    }

    return () => {
      events.forEach(event => window.removeEventListener(event, handleActivity))
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [isAuthenticated])
}
