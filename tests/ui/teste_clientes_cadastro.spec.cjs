const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test('Clientes: Cadastro de Novo Cliente', async () => {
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

  await page.click('nav >> text=Clientes');
  
  const ts = Date.now();
  const nomeCliente = `CLIENTE-TESTE-${ts}`;
  const cpfCliente = ts.toString().substring(0, 11).padStart(11, '0');
  
  // Abrir Form
  await page.click('button:has-text("Novo Cliente")');
  await page.waitForSelector('text=Novo Cliente', { state: 'visible' });

  // Preencher Campos usando IDs Semânticos Resilientes
  await page.fill('#input-cliente-nome', nomeCliente);
  await page.fill('#input-cliente-cpf', cpfCliente); // CPF dinâmico único
  await page.fill('#input-cliente-telefone-0', '11999999999'); // Telefone
  await page.fill('label:has-text("Bairro") + input', 'Bairro Teste');
  await page.fill('label:has-text("Cidade") + input', 'Cidade Teste');

  // Salvar
  await page.click('#btn-cliente-salvar');
  
  // Validar na lista
  await page.fill('input[placeholder*="Buscar por nome"]', nomeCliente);
  await page.waitForTimeout(1000);
  
  const textContent = await page.locator('tbody').innerText();
  expect(textContent).toContain(nomeCliente);

  await electronApp.close();
});
