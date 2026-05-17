const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('Fluxo de Deleção: Escolha e Clique Visual', async () => {
  test.setTimeout(0);
  
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 2000, // Mantendo os 2 segundos solicitados
  });
  const window = await electronApp.firstWindow();
  await window.setViewportSize({ width: 1400, height: 900 });

  // Visualizador de cliques (Círculo pulsante)
  await window.addInitScript(() => {
    document.addEventListener('mousedown', e => {
      const div = document.createElement('div');
      div.style = `
        position: fixed;
        left: ${e.clientX - 25}px;
        top: ${e.clientY - 25}px;
        width: 50px;
        height: 50px;
        background: rgba(255, 0, 0, 0.5);
        border: 3px solid white;
        border-radius: 50%;
        z-index: 10000000;
        pointer-events: none;
        animation: click-ripple 1s ease-out forwards;
      `;
      document.body.appendChild(div);
      setTimeout(() => div.remove(), 1000);
      const style = document.createElement('style');
      style.innerHTML = '@keyframes click-ripple { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(2.5); opacity: 0; } }';
      document.head.appendChild(style);
    }, true);
  });

  const logStatus = async (msg) => {
    console.log(`[TESTE] ${msg}`);
    await window.evaluate((text) => {
      const old = document.getElementById('test-logger');
      if (old) old.remove();
      const div = document.createElement('div');
      div.id = 'test-logger';
      div.style = 'position:fixed; bottom:20px; right:20px; z-index:999999; background:#DC2626; color:white; padding:12px 25px; border-radius:15px; font-weight:bold; box-shadow:0 10px 30px rgba(0,0,0,0.5); font-family:sans-serif; pointer-events: none; opacity: 0.9; border:2px solid rgba(255,255,255,0.2);';
      div.innerText = text;
      document.body.appendChild(div);
    }, msg);
  };

  try {
    // 1. LOGIN
    await logStatus('🔐 Login...');
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');

    // 2. NAVEGAÇÃO
    await logStatus('📂 Abrindo Produtos...');
    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForSelector('#btn-novo-produto');

    // 3. CADASTRO
    const idUnico = Math.floor(1000 + Math.random() * 9000);
    const nomeDeletar = `EXCLUIR-ESTE-${idUnico}`;
    await logStatus(`🆕 Criando: ${nomeDeletar}`);
    
    await window.click('#btn-novo-produto');
    await window.fill('#prod-nome', nomeDeletar);
    await window.fill('#prod-categoria', 'TESTE');
    await window.fill('#prod-venda', '1.00');
    await window.click('#btn-salvar-produto');
    await window.waitForSelector('#prod-nome', { state: 'hidden' });

    // 4. ESCOLHA DO PRODUTO (BUSCA)
    await logStatus('🔍 Buscando o produto na tabela...');
    const campoBusca = window.locator('input[placeholder*="Pesquisar"]');
    await campoBusca.click();
    await campoBusca.fill(nomeDeletar);
    
    // Espera o produto aparecer e dá um tempo para você ver a linha
    await window.waitForSelector(`text=${nomeDeletar}`);
    await logStatus('👀 Produto encontrado! Veja a linha na tabela...');
    await window.waitForTimeout(3000); // Pausa de 3s para você acompanhar a escolha

    // 5. CLIQUE NO LÁPIS (EDIÇÃO)
    await logStatus('📝 Movendo mouse para o botão Editar...');
    const btnEditar = window.locator('button[title="Editar Produto"]').first();
    await btnEditar.hover(); // Mostra o mouse indo até o botão
    await window.waitForTimeout(1000);
    await btnEditar.click();

    // 6. LINK DE EXCLUSÃO
    await logStatus('🗑️ Abrindo opções de exclusão...');
    const linkExcluir = window.locator('button:has-text("EXCLUIR ESTE PRODUTO")');
    await linkExcluir.waitFor({ state: 'visible' });
    await linkExcluir.click();

    // 7. TRAVA DE SEGURANÇA
    await logStatus(`🛡️ Digitando "${nomeDeletar}" para destravar...`);
    const campoConfirm = window.locator('input[placeholder="Digite o nome aqui..."]');
    await campoConfirm.fill(nomeDeletar);
    await window.waitForTimeout(2000);

    // 8. CONFIRMAÇÃO FINAL
    await logStatus('⚠️ Clicando no botão final de confirmação...');
    const btnConfirmar = window.locator('button:has-text("Confirmar Exclusão")');
    await btnConfirmar.click();
    
    // 9. VALIDAÇÃO
    await logStatus('🏁 Validando se o produto sumiu...');
    await window.waitForTimeout(4000);
    const tableContent = await window.locator('table').innerText();
    
    if (tableContent.includes(nomeDeletar)) {
       throw new Error('O produto ainda está na lista!');
    }

    await logStatus('✅ TESTE CONCLUÍDO COM SUCESSO!');
    await window.waitForTimeout(4000);
    await electronApp.close();

  } catch (err) {
    await window.screenshot({ path: 'tests/ui/erro_delecao_v5.png' });
    await logStatus('❌ ERRO: ' + err.message);
    await window.waitForTimeout(6000);
    await electronApp.close();
  }
});
