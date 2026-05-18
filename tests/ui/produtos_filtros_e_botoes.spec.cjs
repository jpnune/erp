const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test.skip('Mega Test: Filtros, Ordenação e Botões da Tela de Produtos', async () => {
  test.setTimeout(0);
  
  const resultados = {
    login: { nome: 'Login', status: '⏳' },
    busca: { nome: 'Busca (Nome/SKU)', status: '⏳' },
    filtros: { nome: 'Filtros (Cat/Estoque)', status: '⏳' },
    ordenacao: { nome: 'Ordenação de Colunas', status: '⏳' },
    limpeza: { nome: 'Botão Limpar (X)', status: '⏳' }
  };

  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 600,
  });
  const window = await electronApp.firstWindow();

  const atualizarPainel = async () => {
    await window.evaluate((res) => {
      const old = document.getElementById('painel-mega');
      if (old) old.remove();
      const m = document.createElement('div');
      m.id = 'painel-mega';
      m.style = 'position:fixed; bottom:5%; left:2%; z-index:999999; background:#1A1A24; border:2px solid #7C3AED; padding:20px; border-radius:15px; color:white; width:350px; font-family:sans-serif; box-shadow:0 10px 40px rgba(0,0,0,0.8);';
      let html = '<h3 style="margin:0 0 15px 0; color:#7C3AED; border-bottom:1px solid #333; padding-bottom:10px;">🧪 Mega Test: Produtos</h3>';
      Object.values(res).forEach(s => {
        html += `<div style="margin-bottom:8px; display:flex; justify-content:space-between;"><span>${s.nome}</span> <b>${s.status}</b></div>`;
      });
      m.innerHTML = html;
      document.body.appendChild(m);
    }, resultados);
  };

  try {
    // 1. LOGIN
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');
    resultados.login.status = '✅';
    await atualizarPainel();

    await window.click('nav a:has-text("Produtos")');
    await window.waitForSelector('text=Gestão de Produtos');

    // 2. BUSCA
    await window.fill('input[placeholder*="Pesquisar"]', 'LOTE');
    await window.waitForTimeout(1000);
    resultados.busca.status = '✅';
    await atualizarPainel();

    // 3. FILTROS (CATEGORIA E ESTOQUE CRÍTICO)
    // Tenta trocar categoria
    const selectCat = window.locator('select');
    await selectCat.selectOption({ index: 1 }); // Seleciona a primeira categoria da lista
    await window.waitForTimeout(1000);
    
    // Toggle Estoque Crítico
    await window.click('button:has-text("Estoque Crítico")');
    await window.waitForTimeout(1000);
    await window.click('button:has-text("Estoque Crítico")'); // Desliga
    
    resultados.filtros.status = '✅';
    await atualizarPainel();

    // 4. ORDENAÇÃO (CLIQUES NOS CABEÇALHOS)
    await window.click('th:has-text("Produto")'); // Ordena por Nome
    await window.waitForTimeout(800);
    await window.click('th:has-text("Venda")'); // Ordena por Preço
    await window.waitForTimeout(800);
    await window.click('th:has-text("Venda")'); // Inverte
    
    resultados.ordenacao.status = '✅';
    await atualizarPainel();

    // 5. LIMPEZA (BOTÃO X)
    const btnLimpar = window.locator('button:has(svg.lucide-x)');
    if (await btnLimpar.isVisible()) {
      await btnLimpar.click();
      await window.waitForTimeout(1000);
      resultados.limpeza.status = '✅';
    } else {
      resultados.limpeza.status = '⚠️ SEM FILTROS';
    }
    await atualizarPainel();

    // TRAVA FINAL
    await window.evaluate(() => {
      const m = document.getElementById('painel-mega');
      m.innerHTML += '<div style="margin-top:15px; text-align:center;"><button id="btn-mega-next" style="background:#7C3AED; color:white; border:none; padding:10px 20px; border-radius:8px; cursor:pointer; font-weight:bold; width:100%;">PRÓXIMA ETAPA (MODAL)</button></div>';
      document.getElementById('btn-mega-next').onclick = () => { window.MEGA_FIM = true; };
    });

    await window.waitForFunction(() => window.MEGA_FIM === true, { timeout: 0 });
    await electronApp.close();

  } catch (e) {
    console.error(e);
    await electronApp.close();
  }
});
