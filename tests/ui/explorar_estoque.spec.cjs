const { test, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Explorar Aba de Estoque', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  // Login se necessário
  const isDash = await page.isVisible('text=Dashboard');
  if (!isDash) {
    await page.fill('#login-input, input[type="text"]', 'admin');
    await page.fill('#senha-input, input[type="password"]', 'admin123');
    await page.click('#login-btn, button[type="submit"]');
    await page.waitForSelector('text=Dashboard', { timeout: 15000 });
  }

  // Navegar para Estoque
  await page.click('nav >> text=Estoque');
  await page.waitForTimeout(3000); // Esperar carregar
  
  // Tirar print
  await page.screenshot({ path: 'tests/ui/screenshots/exploracao_estoque.png', fullPage: true });
  
  console.log('Screenshot salva em tests/ui/screenshots/exploracao_estoque.png');
  
  await electronApp.close();
});
