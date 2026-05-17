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
  
  const nomeCliente = `CLIENTE-TESTE-${Math.floor(Math.random() * 9999)}`;
  
  // Abrir Form
  await page.click('button:has-text("Novo Cliente")');
  await page.waitForSelector('text=Novo Cliente', { state: 'visible' });

  // Preencher Campos
  // Nota: Usando seletores baseados em labels ou placeholders conforme Clientes.tsx
  await page.locator('label:has-text("Nome Completo") + input').fill(nomeCliente);
  await page.fill('input[placeholder="00000000000"]', '12345678901'); // CPF
  await page.locator('input[placeholder="00000000000"]').nth(1).fill('11999999999'); // Telefone (o primeiro)
  await page.locator('label:has-text("Bairro") + input').fill('Bairro Teste');
  await page.locator('label:has-text("Cidade") + input').fill('Cidade Teste');

  // Salvar
  await page.click('button:has-text("Confirmar e Salvar")');
  
  // Validar na lista
  await page.fill('input[placeholder*="Buscar"]', nomeCliente);
  await page.waitForTimeout(1000);
  
  const textContent = await page.locator('tbody').innerText();
  expect(textContent).toContain(nomeCliente);

  await electronApp.close();
});
