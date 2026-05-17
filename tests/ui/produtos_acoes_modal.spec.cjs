const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test('Mega Test: Ações e Atalhos dentro do Modal de Produto', async () => {
  test.setTimeout(0);
  
  const resultados = {
    login: { nome: 'Login', status: '⏳' },
    pre_cadastro: { nome: 'Criar Item Teste', status: '⏳' },
    abertura: { nome: 'Abrir Modal', status: '⏳' },
    atalhos_cat: { nome: 'Atalhos Categoria', status: '⏳' },
    atalhos_tam: { nome: 'Atalhos Tamanho', status: '⏳' },
    calc: { nome: 'Link Calculadora', status: '⏳' },
    edit: { nome: 'Edição de Produto', status: '⏳' },
    exclusao: { nome: 'Exclusão Segura', status: '⏳' }
  };

  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 600,
  });
  const window = await electronApp.firstWindow();

  const atualizarPainel = async () => {
    await window.evaluate((res) => {
      const old = document.getElementById('painel-modal');
      if (old) old.remove();
      const m = document.createElement('div');
      m.id = 'painel-modal';
      m.style = 'position:fixed; top:2%; left:50%; transform:translateX(-50%); z-index:999999; background:#1A1A24; border:2px solid #F59E0B; padding:20px; border-radius:15px; color:white; width:350px; font-family:sans-serif; box-shadow:0 0 20px rgba(0,0,0,0.5);';
      let html = '<h3 style="margin:0 0 15px 0; color:#F59E0B;">📦 Mega Test: Modal</h3>';
      Object.values(res).forEach(s => {
        html += `<div style="margin-bottom:8px; display:flex; justify-content:space-between;"><span>${s.nome}</span> <b>${s.status}</b></div>`;
      });
      m.innerHTML = html;
      document.body.appendChild(m);
    }, resultados);
  };

  try {
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');
    resultados.login.status = '✅';
    await atualizarPainel();

    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForURL('**/produtos'); 
    await window.waitForSelector('#btn-novo-produto', { state: 'visible', timeout: 20000 });
    
    // PASSO: CRIAR UM PRODUTO PARA O TESTE (GARANTIA)
    const nomeUnico = `MODAL TESTE ${Date.now()}`;
    await window.click('#btn-novo-produto');
    await window.waitForSelector('#prod-nome', { timeout: 20000 });
    
    await window.fill('#prod-nome', nomeUnico);
    await window.fill('#prod-categoria', 'MEGA');
    await window.fill('#prod-venda', '99.99');
    await window.click('button:has-text("Cadastrar Produto")');
    
    // Espera o modal de cadastro sumir (sinal de sucesso)
    await window.waitForSelector('text=Cadastrar Produto', { state: 'hidden', timeout: 10000 });
    resultados.pre_cadastro.status = '✅';
    await atualizarPainel();

    // DIAGNÓSTICO: O que o robô está vendo na tabela?
    const conteudoTabela = await window.evaluate(() => {
      const linhas = Array.from(document.querySelectorAll('tr'));
      return linhas.map(l => l.innerText).join(' | ');
    });
    console.log('CONTEÚDO DA TABELA DETECTADO:', conteudoTabela);

    // BUSCAR O PRODUTO CRIADO
    await window.fill('input[placeholder*="Pesquisar"]', nomeUnico);
    await window.waitForTimeout(3000); 

    // ABRIR MODAL
    const btnEditar = window.locator('button[title="Editar Produto"]').first();
    await btnEditar.scrollIntoViewIfNeeded();
    await btnEditar.waitFor({ state: 'visible', timeout: 15000 });
    await btnEditar.click();
    await window.waitForSelector('text=Editar Produto');
    resultados.abertura.status = '✅';
    await atualizarPainel();

    // 1. ATALHOS DE CATEGORIA
    await window.click('button:has-text("Feminino")', { force: true });
    await window.click('button:has-text("Masculino")', { force: true });
    resultados.atalhos_cat.status = '✅';
    await atualizarPainel();

    // 2. ATALHOS DE TAMANHO
    await window.click('button:has-text("M")', { force: true });
    await window.click('button:has-text("GG")', { force: true });
    resultados.atalhos_tam.status = '✅';
    await atualizarPainel();

    // 3. FLUXO DE EXCLUSÃO (CANCELANDO) - Fazemos antes de navegar para fora
    await window.click('button:has-text("Excluir este produto")');
    await window.waitForSelector('text=Ação Crítica', { timeout: 10000 });
    await window.click('button:has-text("Cancelar")'); 
    resultados.exclusao.status = '✅ (Cancelado)';
    await atualizarPainel();

    // 4. LINK CALCULADORA
    await window.click('button:has-text("Calculadora")', { force: true });
    await window.waitForTimeout(2000);
    
    if (window.url().includes('cotacao')) {
      resultados.calc.status = '✅';
      await window.click('nav a:has-text("Produtos")'); // Volta
      await window.waitForURL('**/produtos');
      
      // Reabre para o teste de edição final
      await window.fill('input[placeholder*="Pesquisar"]', nomeUnico);
      await window.click('button[title="Editar Produto"] >> nth=0'); 
      await window.waitForSelector('#prod-nome', { timeout: 20000 });
      
      await window.fill('#prod-categoria', 'MEGA EDITADO');
      await window.fill('#prod-venda', '149.90');
      await window.click('button:has-text("Salvar Alterações")');
      
      // Espera o modal fechar para confirmar sucesso
      await window.waitForSelector('text=Editar Produto', { state: 'hidden' });
      resultados.edit.status = '✅';
    } else {
      console.log('URL ATUAL:', window.url());
      resultados.calc.status = '❌ (URL Incorreta)';
    }
    await atualizarPainel();

    // FINALIZAÇÃO
    await window.evaluate(() => {
      const m = document.getElementById('painel-modal');
      m.innerHTML += '<div style="margin-top:15px; text-align:center;"><button id="btn-modal-fim" style="background:#F59E0B; color:#000; border:none; padding:10px 20px; border-radius:8px; cursor:pointer; font-weight:bold; width:100%;">FINALIZAR TESTE COMPLETO</button></div>';
      window.MODAL_FIM = true;
    });
    
    // Pequena pausa para o log ficar visível
    await window.waitForTimeout(2000);
    await electronApp.close();

  } catch (e) {
    console.error('ERRO NO MEGA TEST MODAL:', e);
    await electronApp.close();
    throw e;
  }
});
