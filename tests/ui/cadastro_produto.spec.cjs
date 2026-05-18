const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test('Rotina de Cadastro de Produto - ERP Lollipop', async () => {
  test.setTimeout(0);
  
  const resultados = {
    step1: { nome: 'Login no Sistema', status: '⏳ Pendente', erro: null },
    step2: { nome: 'Acesso à Gestão de Produtos', status: '⏳ Pendente', erro: null },
    step3: { nome: 'Preenchimento do Formulário', status: '⏳ Pendente', erro: null },
    step4: { nome: 'Validação do Cadastro na Lista', status: '⏳ Pendente', erro: null }
  };

  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 1000,
  });
  const window = await electronApp.firstWindow();
  
  const mostrarRelatorio = async () => {
    await window.evaluate((res) => {
      const old = document.getElementById('painel-qualidade');
      if (old) old.remove();
      const m = document.createElement('div');
      m.id = 'painel-qualidade';
      m.style = 'position:fixed; top:5%; left:50%; transform:translateX(-50%); z-index:999999; background:#1A1A24; border:3px solid #7C3AED; padding:30px; border-radius:20px; color:white; width:650px; box-shadow:0 0 50px rgba(0,0,0,0.9); font-family:sans-serif;';
      let htmlPassos = '';
      Object.values(res).forEach(step => {
        const cor = step.status.includes('✅') ? '#10B981' : (step.status.includes('❌') ? '#EF4444' : '#F59E0B');
        htmlPassos += `<div style="margin-bottom:10px; background:#0F0F14; padding:12px; border-radius:10px; border-left:5px solid ${cor};">
          <div style="display:flex; justify-content:between; align-items:center;">
            <span style="font-weight:bold;">${step.nome}</span>
            <span style="margin-left:auto; color:${cor}; font-weight:bold;">${step.status}</span>
          </div>
          ${step.erro ? `<p style="margin-top:5px; font-family:monospace; font-size:11px; color:#FCA5A5;">${step.erro}</p>` : ''}
        </div>`;
      });
      m.innerHTML = `<h2 style="text-align:center; color:#7C3AED; margin-top:0;">📊 Relatório: Cadastro de Produto</h2>
        <div style="margin:15px 0;">${htmlPassos}</div>
        <div style="text-align:center;"><button onclick="window.TEST_FECHAR = true" style="background:#7C3AED; color:white; border:none; padding:10px 25px; border-radius:8px; cursor:pointer; font-weight:bold;">FECHAR RELATÓRIO</button></div>`;
      document.body.appendChild(m);
    }, resultados);
  };

  try {
    // PASSO 1: LOGIN
    try {
      await window.fill('#login-input', 'admin');
      await window.fill('#senha-input', 'admin123');
      await window.click('#login-btn');
      await window.waitForSelector('text=Dashboard', { timeout: 10000 });
      resultados.step1.status = '✅ PASSOU';
    } catch (e) { resultados.step1.status = '❌ FALHOU'; resultados.step1.erro = e.message; throw e; }

    // PASSO 2: NAVEGAÇÃO
    try {
      await window.locator('nav').getByText('Produtos', { exact: true }).click();
      await window.waitForURL('**/produtos'); 
      await window.waitForSelector('#btn-novo-produto', { state: 'visible', timeout: 20000 });
      resultados.step2.status = '✅ PASSOU';
    } catch (e) { resultados.step2.status = '❌ FALHOU'; resultados.step2.erro = e.message; throw e; }

    // PASSO 3: CADASTRO
    const nomeProd = `PRODUTO TESTE ${Date.now()}`;
    try {
      await window.click('#btn-novo-produto');
      await window.waitForSelector('#prod-nome', { timeout: 20000 });
      
      await window.fill('#prod-nome', nomeProd);
      
      // Fluxo de Cadastro Dinâmico da nova Categoria
      await window.click('button[title="Cadastrar Nova Categoria"]');
      await window.fill('input[placeholder="Digite o nome..."]', 'TESTE');
      await window.click('#btn-salvar-atributo');
      await window.waitForTimeout(1000);

      await window.fill('#prod-custo', '50.00');
      await window.fill('#prod-estoque', '10');
      await window.fill('#prod-venda', '100.00');
      
      await window.click('button:has-text("Cadastrar Produto")');
      await window.waitForTimeout(2000);
      resultados.step3.status = '✅ PASSOU';
    } catch (e) { resultados.step3.status = '❌ FALHOU'; resultados.step3.erro = e.message; throw e; }

    // PASSO 4: VALIDAÇÃO NA LISTA
    try {
      await window.fill('input[placeholder="Pesquisar por Código de Barras, Nome ou SKU..."]', nomeProd);
      await window.waitForTimeout(1000);
      const existe = await window.isVisible(`text=${nomeProd}`);
      if (existe) {
        resultados.step4.status = '✅ PASSOU';
      }
    } catch (e) { 
      resultados.step4.status = '❌ FALHOU'; 
      resultados.step4.erro = e.message; 
    }

    await mostrarRelatorio();
    await window.waitForTimeout(3000);
    await electronApp.close();

  } catch (err) {
    await mostrarRelatorio();
    await window.waitForTimeout(3000);
    await electronApp.close();
  }
});
