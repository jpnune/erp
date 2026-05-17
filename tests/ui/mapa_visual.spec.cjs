const { test, _electron: electron } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

test('Mapa Visual: Todas as Abas', async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  // Login
  if (await page.isVisible('text=Acessar Sistema')) {
    await page.fill('#login-input', 'admin');
    await page.fill('#senha-input', 'admin123');
    await page.click('#login-btn');
  }

  const abas = [
    { nome: 'Clientes', seletor: 'nav >> text=Clientes' },
    { nome: 'Fornecedores', seletor: 'nav >> text=Fornecedores' },
    { nome: 'Cotacao', seletor: 'nav >> text=Cotação de Compra' },
    { nome: 'Relatorios', seletor: 'nav >> text=Relatórios' },
    { nome: 'Administracao', seletor: 'nav >> text=Administração' },
    { nome: 'PDV', seletor: 'nav >> text=Frente de Caixa' }
  ];

  if (!fs.existsSync('tests/ui/screenshots')) {
    fs.mkdirSync('tests/ui/screenshots', { recursive: true });
  }

  for (const aba of abas) {
    console.log(`Explorando aba: ${aba.nome}`);
    await page.click(aba.seletor);
    await page.waitForTimeout(2000); // Esperar renderizar
    await page.screenshot({ path: `tests/ui/screenshots/exploracao_${aba.nome.toLowerCase()}.png`, fullPage: true });
  }
  
  await electronApp.close();
});
