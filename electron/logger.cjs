const fs = require('fs');
const path = require('path');
let app = null;
try {
  const electron = require('electron');
  app = electron.app;
} catch (e) {}

// O log ficará na pasta AppData/Roaming/erp-lollipop/logs/ em prod, ou na pasta local 'logs' no Node puro
let logDir;
if (app && typeof app.getPath === 'function') {
  logDir = path.join(app.getPath('userData'), 'logs');
} else {
  logDir = path.join(__dirname, '..', 'logs');
}

if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const logFile = path.join(logDir, 'app-debug.log');

function log(level, message, data = null) {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] [${level.toUpperCase()}] ${message} ${data ? JSON.stringify(data) : ''}\n`;
  
  // Escreve no console para o modo debug
  console.log(logEntry.trim());
  
  // Grava no arquivo físico (append)
  try {
    fs.appendFileSync(logFile, logEntry);
  } catch (err) {
    console.error('Falha ao escrever no log:', err);
  }
}

module.exports = {
  info: (msg, data) => log('info', msg, data),
  warn: (msg, data) => log('warn', msg, data),
  error: (msg, data) => log('error', msg, data),
  getLogPath: () => logFile
};
