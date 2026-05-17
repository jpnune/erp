const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

test('Lote: Cadastro de 3 Produtos', async () => {
  test.setTimeout(0);
  
  const resultados = {
    login: { nome: 'Login', status: '⏳' },
    p1: { nome: 'Produto 1', status: '⏳' },
    p2: { nome: 'Produto 2', status: '⏳' },
    p3: { nome: 'Produto 3', status: '⏳' }
  };

  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 800,
  });
  const window = await electronApp.firstWindow();

  const atualizarPainel = async () => {
    await window.evaluate((res) => {
      const old = document.getElementById('painel-lote');
      if (old) old.remove();
      const m = document.createElement('div');
      m.id = 'painel-lote';
      m.style = 'position:fixed; bottom:5%; left:2%; z-index:999999; background:#1A1A24; border:2px solid #7C3AED; padding:20px; border-radius:15px; color:white; width:300px; font-family:sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,0.5);';
      let html = '<h3 style="margin:0 0 15px 0; color:#7C3AED;">📦 Cadastro em Lote</h3>';
      Object.values(res).forEach(s => {
        html += `<div style="margin-bottom:8px;">${s.nome}: <b>${s.status}</b></div>`;
      });
      m.innerHTML = html;
      document.body.appendChild(m);
    }, resultados);
  };

  try {
    // LOGIN
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');
    resultados.login.status = '✅';
    await atualizarPainel();

    // Navegação robusta
    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForURL('**/produtos'); 
    
    await window.click('#btn-novo-produto');
    await window.waitForSelector('#prod-nome', { timeout: 15000 });
    const produtosCriados = [];

    for (let i = 1; i <= 3; i++) {
      const nome = `PRODUTO LOTE ${i} - ${Date.now()}`;
      await window.click('#btn-novo-produto');
      await window.waitForSelector('#prod-nome', { timeout: 20000 });
      
      await window.fill('#prod-nome', nome);
      await window.fill('#prod-categoria', 'LOTE');
      await window.fill('#prod-venda', (10 * i).toFixed(2));
      await window.click('button:has-text("Cadastrar Produto")');
      await window.waitForTimeout(1500);
      
      // Captura o código de barras gerado para o último produto para o teste de busca
      if (i === 3) {
        await window.fill('input[placeholder*="Pesquisar"]', nome);
        await window.waitForTimeout(1000);
        const barcode = await window.locator('td >> span.font-mono').first().innerText();
        produtosCriados.push({ nome, barcode });
      } else {
        produtosCriados.push({ nome });
      }

      resultados[`p${i}`].status = '✅';
      await atualizarPainel();
    }

    // SALVAR DADOS PARA O TESTE DE PESQUISA
    const tempPath = path.resolve(process.cwd(), 'tests', 'ui', 'last_product.json');
    fs.writeFileSync(tempPath, JSON.stringify(produtosCriados[2]));

    // TRAVA PARA O USUÁRIO VER
    await window.evaluate(() => {
      const m = document.getElementById('painel-lote');
      m.innerHTML += '<div style="margin-top:15px; text-align:center;"><button id="btn-finalizar-lote" style="background:#10B981; color:white; border:none; padding:8px 15px; border-radius:5px; cursor:pointer; font-weight:bold;">FECHAR E IR PARA PESQUISA</button></div>';
    });
    await window.waitForTimeout(3000);
    await electronApp.close();

  } catch (e) {
    console.error('ERRO NO TESTE DE LOTE:', e);
    // Não fecha para o usuário ver o erro no console
    await window.waitForTimeout(5000);
    await electronApp.close();
    throw e;
  }
});
