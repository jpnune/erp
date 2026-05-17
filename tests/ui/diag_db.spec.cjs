const { test, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Diagnóstico DB Clientes', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  const info = await page.evaluate(async () => {
    // @ts-ignore
    return await window.electronAPI.invoke('raw-sql', { sql: "PRAGMA table_info(clientes)" });
  });
  console.log('--- COLUNAS DA TABELA CLIENTES ---');
  console.table(info);
  
  const count = await page.evaluate(async () => {
     // @ts-ignore
     return await window.electronAPI.invoke('raw-sql', { sql: "SELECT COUNT(*) as total FROM clientes" });
  });
  console.log('Total de clientes:', count[0].total);
  console.log('-------------------------------');

  await electronApp.close();
});
