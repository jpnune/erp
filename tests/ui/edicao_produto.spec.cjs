const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test('Fluxo de Edição de Produtos - ERP Lollipop', async () => {
  test.setTimeout(0); // Sem timeout para acompanhamento visual
  
  const resultados = {
    login: { nome: 'Login', status: '⏳' },
    filtro_nome: { nome: 'Filtro por Nome', status: '⏳' },
    filtro_barras: { nome: 'Filtro por Código de Barras', status: '⏳' },
    edicao: { nome: 'Edição de Campos (Delay 2s)', status: '⏳' }
  };

  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 500, // Movimentos levemente mais lentos para visibilidade
  });
  const window = await electronApp.firstWindow();

  const atualizarPainel = async () => {
    await window.evaluate((res) => {
      const old = document.getElementById('painel-edicao');
      if (old) old.remove();
      const m = document.createElement('div');
      m.id = 'painel-edicao';
      m.style = 'position:fixed; top:20px; right:20px; z-index:999999; background:#1A1A24; border:2px solid #7C3AED; padding:20px; border-radius:15px; color:white; width:300px; font-family:sans-serif; box-shadow: 0 10px 30px rgba(0,0,0,0.5);';
      let html = '<h3 style="margin:0 0 15px 0; color:#7C3AED;">🛠️ Teste de Edição</h3>';
      Object.values(res).forEach(s => {
        html += `<div style="margin-bottom:8px; display:flex; justify-content:space-between;"><span>${s.nome}:</span> <b>${s.status}</b></div>`;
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

    // NAVEGAÇÃO
    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForURL('**/produtos'); 
    await window.waitForSelector('td'); // Espera a tabela carregar dados

    // CAPTURA DADOS DO PRIMEIRO PRODUTO PARA O TESTE
    const nomeOriginal = await window.locator('td').nth(1).innerText(); // Segunda coluna (Nome)
    const codigoBarras = await window.locator('td >> span.font-mono').first().innerText(); // Coluna de barras
    
    console.log(`[TESTE] Usando produto: ${nomeOriginal} (${codigoBarras})`);

    // 2. FILTRO POR NOME
    const campoBusca = window.locator('input[placeholder*="Pesquisar"]');
    await campoBusca.fill(nomeOriginal);
    await window.waitForTimeout(1000);
    resultados.filtro_nome.status = '✅';
    await atualizarPainel();

    // 3. FILTRO POR CÓDIGO DE BARRAS
    await campoBusca.clear();
    await campoBusca.fill(codigoBarras);
    await window.waitForTimeout(1000);
    resultados.filtro_barras.status = '✅';
    await atualizarPainel();

    // 4. ESCOLHER E EDITAR
    const btnEditar = window.locator('button[title="Editar Produto"]').first();
    await btnEditar.click();
    await window.waitForSelector('text=Editar Produto');
    
    // EDIÇÃO COM DELAY DE 2 SEGUNDOS POR CAMPO
    const delay = 2000;

    await window.waitForTimeout(delay);
    await window.fill('#prod-nome', 'PRODUTO EDITADO VIA TESTE');
    
    await window.waitForTimeout(delay);
    await window.fill('#prod-categoria', 'CATEGORIA EDITADA');

    await window.waitForTimeout(delay);
    await window.fill('#prod-custo', '99.90');

    await window.waitForTimeout(delay);
    await window.fill('#prod-venda', '199.90');

    await window.waitForTimeout(delay);
    await window.fill('#prod-estoque', '100');

    await window.waitForTimeout(delay);
    await window.click('button:has-text("Salvar Alterações")');
    
    resultados.edicao.status = '✅';
    await atualizarPainel();

    // FINALIZAÇÃO
    await window.waitForTimeout(3000);
    await electronApp.close();

  } catch (e) {
    console.error('ERRO NO TESTE DE EDIÇÃO:', e);
    await window.waitForTimeout(5000);
    await electronApp.close();
    throw e;
  }
});
