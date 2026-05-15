// Utilitário de log para facilitar o debug em tempo real
const IS_DEV = import.meta.env.DEV

export const logger = {
  info: (modulo: string, mensagem: string, dados?: any) => {
    if (IS_DEV) {
      console.log(`%c[${modulo}] %c${mensagem}`, 'color: #7C3AED; font-weight: bold;', 'color: inherit;', dados || '')
    }
  },
  error: (modulo: string, mensagem: string, erro?: any) => {
    if (IS_DEV) {
      console.error(`%c[${modulo}] %cERROR: ${mensagem}`, 'color: #EF4444; font-weight: bold;', 'color: #EF4444;', erro || '')
    }
  },
  warn: (modulo: string, mensagem: string, dados?: any) => {
    if (IS_DEV) {
      console.warn(`%c[${modulo}] %cWARN: ${mensagem}`, 'color: #F59E0B; font-weight: bold;', 'color: inherit;', dados || '')
    }
  }
}
