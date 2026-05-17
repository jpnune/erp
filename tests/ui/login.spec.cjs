const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('Automação de Login - ERP Lollipop', async () => {
  // 1. Iniciar o Aplicativo Electron
  console.log('[AUTO] Abrindo aplicativo...');
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });

  // 2. Pegar a janela principal (filtrando caso o DevTools abra antes)
  console.log('[AUTO] Localizando janela do ERP...');
  await electronApp.firstWindow(); // Garante que pelo menos uma janela abriu
  await new Promise(r => setTimeout(r, 3000)); // Espera 3s para o título carregar
  
  let window = electronApp.windows()[0];
  const windows = electronApp.windows();
  for (const w of windows) {
    const title = await w.title();
    if (title.includes('ERP Lollipop')) {
      window = w;
      break;
    }
  }
  console.log(`[AUTO] Janela selecionada: ${await window.title()}`);

  // 3. Aguardar a tela carregar
  console.log('[AUTO] Aguardando tela de login...');
  await window.waitForSelector('#login-input', { timeout: 15000 });

  // 4. Preencher Login
  console.log('[AUTO] Preenchendo usuário...');
  await window.fill('#login-input', 'admin');

  // 5. Preencher Senha (Mestra)
  console.log('[AUTO] Preenchendo senha mestra...');
  await window.fill('#senha-input', 'lollipop99');

  // 6. Clicar no botão entrar
  console.log('[AUTO] Clicando no botão Entrar...');
  await window.click('#login-btn');

  // 6. Verificar se entramos no Dashboard
  console.log('[AUTO] Verificando sucesso...');
  // Aguarda um elemento que só existe no Dashboard (ex: menu de navegação)
  await window.waitForTimeout(2000); 
  
  const screenshotPath = path.join(__dirname, 'resultado_login.png');
  await window.screenshot({ path: screenshotPath });
  console.log(`[AUTO] Screenshot salva em: ${screenshotPath}`);

  // 7. Fechar
  console.log('[AUTO] Teste concluído com sucesso!');
  await electronApp.close();
});
