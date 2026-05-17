// Utilitário de log que envia mensagens para o Processo Principal (Electron)
// Isso permite que erros no React fiquem gravados no app-debug.log físico.

type LogLevel = 'info' | 'warn' | 'error';

function sendToMain(level: LogLevel, msg: string, data?: any) {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.send) {
    (window as any).electronAPI.send('log-message', { level, msg, data });
  } else {
    // Fallback para console se não estiver no Electron
    const consoleMethod = level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log';
    console[consoleMethod](`[${level.toUpperCase()}] ${msg}`, data || '');
  }
}

export const logger = {
  info: (tag: string, msg: string, data?: any) => sendToMain('info', `[${tag}] ${msg}`, data),
  warn: (tag: string, msg: string, data?: any) => sendToMain('warn', `[${tag}] ${msg}`, data),
  error: (tag: string, msg: string, data?: any) => sendToMain('error', `[${tag}] ${msg}`, data),
};
