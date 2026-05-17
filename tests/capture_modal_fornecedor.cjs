const { _electron: electron } = require('playwright');
const path = require('path');

(async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../electron/main.cjs')],
  });

  const page = await electronApp.firstWindow();
  
  // Login
  console.log('Tentando login...');
  await page.screenshot({ path: path.join(__dirname, '../artifacts/step1_login.png') });
  if (await page.isVisible('#login-btn')) {
    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', 'admin123');
    await page.click('#login-btn');
    console.log('Botão de login clicado.');
  } else {
    console.log('Botão de login não visível, talvez já logado.');
  }

  // Navegar
  console.log('Aguardando nav...');
  await page.waitForSelector('nav', { timeout: 15000 });
  await page.screenshot({ path: path.join(__dirname, '../artifacts/step2_dashboard.png') });
  await page.click('nav >> text=Fornecedores');
  console.log('Navegado para Fornecedores.');
  
  // Abrir Modal
  await page.waitForSelector('button:has-text("Novo Fornecedor")');
  await page.click('button:has-text("Novo Fornecedor")');
  console.log('Modal aberto.');
  await page.waitForTimeout(1000);
  
  // Screenshot
  await page.screenshot({ path: path.join(__dirname, '../artifacts/modal_fornecedor.png') });
  console.log('Screenshot final salva.');
  
  await electronApp.close();
})();
