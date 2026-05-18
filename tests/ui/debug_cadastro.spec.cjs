const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.skip('DEBUG: Abertura do Modal de Cadastro', async () => {
  test.setTimeout(0);
  
  console.log('🚀 Iniciando debug de abertura de modal...');
  
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 1500,
  });
  
  const window = await electronApp.firstWindow();
  
  // Função de log visual
  const logUI = async (msg, cor = '#7C3AED') => {
    console.log(`[DEBUG LOG]: ${msg}`);
    await window.evaluate(({ m, c }) => {
      let debugPanel = document.getElementById('debug-panel');
      if (!debugPanel) {
        debugPanel = document.createElement('div');
        debugPanel.id = 'debug-panel';
        debugPanel.style = 'position:fixed; top:20px; left:20px; z-index:1000000; background:#1A1A24; color:white; padding:15px; border-radius:10px; font-family:monospace; font-size:12px; border:1px solid #333; max-width:400px;';
        document.body.appendChild(debugPanel);
      }
      const line = document.createElement('div');
      line.style.color = c;
      line.innerText = `> ${m}`;
      debugPanel.appendChild(line);
    }, { m: msg, c: cor });
  };

  try {
    // 1. LOGIN
    await logUI('ETAPA 1: Realizando login...');
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    
    // 2. VERIFICAÇÃO DASHBOARD
    await window.waitForSelector('text=Dashboard', { timeout: 15000 });
    await logUI('Login realizado com sucesso! ✅', '#10B981');
    
    // 3. ABA PRODUTOS
    await logUI('ETAPA 2: Clicando na aba de Produtos...');
    const abaProdutos = window.locator('nav').getByText('Produtos', { exact: true });
    await abaProdutos.click();
    await window.waitForURL('**/produtos', { timeout: 15000 });
    await logUI('Navegou para /produtos ✅', '#10B981');
    
    // 4. VERIFICA BOTÃO "NOVO PRODUTO"
    await logUI('ETAPA 3: Localizando o botão "Novo Produto"...');
    const btnNovo = window.locator('#btn-novo-produto');
    const exists = await btnNovo.count() > 0;
    const visible = exists ? await btnNovo.isVisible() : false;
    
    if (!exists) {
      await logUI('ERRO: Botão #btn-novo-produto NÃO ENCONTRADO no DOM! ❌', '#EF4444');
      throw new Error('Botão não encontrado');
    }
    if (!visible) {
      await logUI('ERRO: Botão encontrado mas está INVISÍVEL! ❌', '#EF4444');
      throw new Error('Botão invisível');
    }
    
    await logUI('Botão localizado e visível. Clicando agora...', '#10B981');
    await btnNovo.click();
    
    // 5. VERIFICAÇÃO DO MODAL
    await logUI('ETAPA 4: Aguardando abertura do modal...');
    
    // Tenta localizar por texto ou pelo campo id
    const modalTitle = window.locator('h3:has-text("Novo Produto")');
    const inputNome = window.locator('#prod-nome');
    
    try {
      await Promise.race([
        modalTitle.waitFor({ state: 'visible', timeout: 10000 }),
        inputNome.waitFor({ state: 'visible', timeout: 10000 })
      ]);
      await logUI('MODAL ABRIU COM SUCESSO! ✅✅✅', '#10B981');
    } catch (err) {
      await logUI('FALHA: O modal não apareceu após 10 segundos! ❌', '#EF4444');
      
      // DIAGNÓSTICO FINAL: O que tem na tela?
      const html = await window.evaluate(() => document.body.innerHTML);
      console.log('HTML DA PÁGINA NO MOMENTO DA FALHA (resumido):', html.substring(0, 1000));
      
      await window.screenshot({ path: 'tests/ui/falha_abertura_modal.png' });
      await logUI('Screenshot salva em tests/ui/falha_abertura_modal.png', '#F59E0B');
      throw err;
    }

    await logUI('DEBUG CONCLUÍDO. O sistema está aguardando você conferir a tela.');
    
    // Botão final para fechar
    await window.evaluate(() => {
      const b = document.createElement('button');
      b.innerText = 'CONFERIDO! FECHAR DEBUG';
      b.style = 'position:fixed; bottom:20px; left:50%; transform:translateX(-50%); z-index:1000001; background:#10B981; color:white; padding:15px 30px; border-radius:10px; border:none; cursor:pointer; font-weight:bold;';
      b.onclick = () => { window.DEBUG_FIM = true; };
      document.body.appendChild(b);
    });

    await window.waitForFunction(() => window.DEBUG_FIM === true, { timeout: 0 });
    await electronApp.close();

  } catch (e) {
    console.error('❌ FALHA NO DEBUG:', e.message);
    await logUI(`ERRO FATAL: ${e.message}`, '#EF4444');
    await window.waitForTimeout(5000);
    if (!electronApp.isClosed) await electronApp.close();
  }
});
