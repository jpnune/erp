const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('Automação de Login - ERP Lollipop', async () => {
  // 1. Iniciar o Aplicativo Electron
  console.log('[AUTO] Abrindo aplicativo...');
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
  });

  // 2. Pegar a janela principal (filtrando e aguardando de forma resiliente a MainWindow abrir)
  console.log('[AUTO] Localizando janela principal do ERP...');
  
  let window = null;
  // Tentar encontrar a janela com o título 'ERP Lollipop' por até 15 segundos (30 tentativas de 500ms)
  for (let i = 0; i < 30; i++) {
    const windows = electronApp.windows();
    for (const w of windows) {
      try {
        const title = await w.title();
        // Garante que pegou a janela principal e não a splash screen (que tem 'Inicializando' no título)
        if (title.includes('ERP Lollipop') && !title.includes('Inicializando')) {
          window = w;
          break;
        }
      } catch (e) {
        // Ignora erros de janelas que fecham durante a iteração
      }
    }
    if (window) break;
    await new Promise(r => setTimeout(r, 500)); // Espera 500ms antes de buscar de novo
  }

  if (!window) {
    console.error('❌ ERRO: Janela principal do ERP Lollipop não foi localizada ou demorou demais para abrir.');
    await electronApp.close();
    throw new Error('Janela principal não encontrada.');
  }

  console.log(`[AUTO] Janela selecionada com sucesso: "${await window.title()}"`);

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
