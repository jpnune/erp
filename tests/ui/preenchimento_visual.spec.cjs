const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test.skip('Preenchimento Visual de Cadastro de Produto', async () => {
  // Tempo limite infinito para permitir inspeção manual
  test.setTimeout(0);
  
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 1500,
  });
  
  const window = await electronApp.firstWindow();
  
  // Força a janela a pular para a frente
  await window.bringToFront();
  await window.evaluate(() => {
    window.focus();
  });
  
  // 0. REDIMENSIONAMENTO DINÂMICO (Tela Cheia Adaptativa)
  const screenSize = await window.evaluate(() => {
    return {
      width: window.screen.availWidth,
      height: window.screen.availHeight
    };
  });
  
  await window.setViewportSize(screenSize);
  await window.evaluate(() => {
    window.moveTo(0, 0);
    window.resizeTo(screen.width, screen.height);
  });

  const avisar = async (msg) => {
    await window.evaluate((text) => {
      let toast = document.getElementById('toast-teste');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast-teste';
        toast.style = 'position:fixed; top:10px; left:50%; transform:translateX(-50%); z-index:1000000; background:rgba(26, 26, 36, 0.95); color:white; padding:15px 40px; border-radius:20px; font-weight:bold; box-shadow:0 10px 40px rgba(0,0,0,0.8); border:2px solid #7C3AED; font-family:sans-serif; font-size:16px; text-align:center; min-width:400px;';
        document.body.appendChild(toast);
      }
      toast.innerText = `🤖 ${text}`;
    }, msg);
  };

  try {
    // 1. LOGIN
    await avisar('MODO FULL SCREEN ATIVADO. Iniciando Login...');
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    
    // 2. NAVEGAÇÃO
    await window.waitForSelector('text=Dashboard', { timeout: 15000 });
    await avisar('Navegando para o módulo de PRODUTOS...');
    
    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForURL('**/produtos', { timeout: 15000 });
    
    // 3. ABRIR FORMULÁRIO (Botão "Adicionar Produto")
    await avisar('ATENÇÃO: Clicando no botão "+ Novo Produto" para abrir o formulário...');
    const btnNovo = window.locator('#btn-novo-produto');
    await btnNovo.waitFor({ state: 'visible', timeout: 15000 });
    await btnNovo.click();
    
    // 4. PREENCHIMENTO (Com pausas de 2s por campo conforme pedido)
    await window.waitForSelector('#prod-nome', { state: 'visible', timeout: 15000 });
    await avisar('Formulário aberto! Iniciando preenchimento pausado...');
    
    await window.waitForTimeout(2000);
    await avisar('Preenchendo Nome (2s)...');
    await window.fill('#prod-nome', `PRODUTO GIGANTE ${Date.now()}`);
    
    await window.waitForTimeout(2000);
    await avisar('Definindo Categoria (2s)...');
    await window.fill('#prod-categoria', 'MODA FULL SCREEN');
    
    await window.waitForTimeout(2000);
    await avisar('Preenchendo Marca (2s)...');
    // Seletor robusto: procura o input dentro do div que tem a label "Marca"
    await window.locator('div:has(> label:has-text("Marca")) input').fill('MARCA PREMIUM');

    await window.waitForTimeout(2000);
    await avisar('Preenchendo Cor (2s)...');
    await window.locator('div:has(> label:has-text("Cor")) input').fill('AZUL MARINHO');

    await window.waitForTimeout(2000);
    await avisar('Preenchendo Tamanho (2s)...');
    await window.locator('div:has(> label:has-text("Tamanho")) input').fill('GG');

    await window.waitForTimeout(2000);
    await avisar('Definindo Preço de Custo (2s)...');
    await window.fill('#prod-custo', '100.00');
    
    await window.waitForTimeout(2000);
    await avisar('Definindo Estoque Inicial (2s)...');
    await window.fill('#prod-estoque', '100');
    
    await window.waitForTimeout(2000);
    await avisar('Definindo Preço de Venda (2s)...');
    await window.fill('#prod-venda', '250.00');

    await avisar('TUDO PRONTO! Verifique os dados em tela cheia.');
    
    // Botão final gigante
    await window.evaluate(() => {
      const btn = document.createElement('button');
      btn.id = 'btn-fechar-manual';
      btn.innerText = 'CONFERIDO! CLIQUE PARA SAIR';
      btn.style = 'position:fixed; bottom:50px; left:50%; transform:translateX(-50%); z-index:1000000; background:#10B981; color:white; padding:30px 60px; border-radius:25px; font-weight:bold; border:5px solid white; cursor:pointer; font-size:24px; box-shadow:0 0 50px rgba(0,0,0,0.6);';
      btn.onclick = () => { 
        window.DEBUG_FIM = true; 
        btn.remove();
      };
      document.body.appendChild(btn);
    });

    await window.waitForFunction(() => window.DEBUG_FIM === true, { timeout: 600000 });
    
    await avisar('Salvando no Banco de Dados...');
    // Seletor robusto: tenta pelo texto do botão caso o ID ainda não tenha carregado no DOM
    const btnSalvar = window.locator('button:has-text("Cadastrar Produto"), button:has-text("Salvar Alterações"), #btn-salvar-produto').first();
    await btnSalvar.click();
    
    await avisar('Produto Registrado! Finalizando em 3s...');
    await window.waitForTimeout(3000);
    
    await electronApp.close();

  } catch (e) {
    console.error('❌ ERRO:', e.message);
    try {
      await avisar(`ERRO: ${e.message}`);
      await window.waitForFunction(() => window.FECHAR_TESTE === true, { timeout: 0 });
    } catch (err) {}
    if (!electronApp.isClosed) await electronApp.close();
  }
});
