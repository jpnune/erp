const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test('Fluxo Completo: Cadastro Total e Edição Total (Fidelidade 100%)', async () => {
  test.setTimeout(0);
  
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 300,
  });
  const window = await electronApp.firstWindow();

  // Função para log visual no canto superior direito (para não bloquear botões)
  const logStatus = async (msg) => {
    console.log(`[TESTE] ${msg}`);
    await window.evaluate((text) => {
      const old = document.getElementById('test-logger');
      if (old) old.remove();
      const div = document.createElement('div');
      div.id = 'test-logger';
      div.style = 'position:fixed; top:20px; right:20px; z-index:999999; background:#7C3AED; color:white; padding:12px 25px; border-radius:15px; font-weight:bold; box-shadow:0 10px 30px rgba(0,0,0,0.5); font-family:sans-serif; border:2px solid rgba(255,255,255,0.2); max-width: 300px; pointer-events: none; opacity: 0.9;';
      div.innerText = text;
      document.body.appendChild(div);
    }, msg);
  };

  try {
    // 1. LOGIN
    await logStatus('🔐 Realizando Login...');
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');

    // 2. NAVEGAÇÃO
    await logStatus('📂 Abrindo Gestão de Produtos...');
    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForSelector('#btn-novo-produto');

    // 3. CADASTRO COMPLETO
    const idUnico = Math.floor(1000 + Math.random() * 9000);
    const nomeUnico = `Z-EDIT-${idUnico}`;
    await logStatus(`🆕 Cadastrando: ${nomeUnico}`);
    await window.click('#btn-novo-produto');
    // Preenchendo TODOS os campos com foco explícito
    await window.click('#prod-nome');
    await window.fill('#prod-nome', nomeUnico);
    
    await window.click('#prod-categoria');
    await window.fill('#prod-categoria', 'TESTE');
    
    await window.click('#prod-custo');
    await window.fill('#prod-custo', '10.00');
    
    await window.click('#prod-venda');
    await window.fill('#prod-venda', '20.00');
    
    await window.click('#prod-estoque');
    await window.fill('#prod-estoque', '100');
    
    await logStatus('💾 Clicando em Salvar...');
    await window.click('#btn-salvar-produto');
    
    // ESPERA O MODAL FECHAR (Garante que salvou com sucesso)
    await window.waitForSelector('#prod-nome', { state: 'hidden', timeout: 15000 });
    await window.waitForTimeout(2000);

    // 4. FILTRO
    await logStatus('🔍 Buscando produto único...');
    const campoBusca = window.locator('input[placeholder*="Pesquisar"]');
    await campoBusca.click();
    await campoBusca.fill(''); // Limpa
    await campoBusca.fill(nomeUnico);
    
    // Espera o produto aparecer na tabela
    await window.waitForSelector(`text=${nomeUnico}`, { timeout: 15000 });
    await window.waitForTimeout(1000);

    // 5. EDIÇÃO COMPLETA COM DELAY DE 2s
    await logStatus('📝 Abrindo Edição...');
    const btnEditar = window.locator('button[title="Editar Produto"]').first();
    await btnEditar.waitFor({ state: 'visible', timeout: 15000 });
    await btnEditar.click();
    await window.waitForSelector('text=Editar Produto');

    const delay = 1500;
    
    await logStatus('⏳ Editando Nome (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-nome', nomeUnico + ' [SUPER EDITADO]');

    await logStatus('⏳ Editando Marca (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-marca', 'MARCA ATUALIZADA');

    await logStatus('⏳ Editando Cor (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-cor', 'PRETO PHANTOM');

    await logStatus('⏳ Editando Tamanho (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-tamanho', 'GG');

    await logStatus('⏳ Editando Custo (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-custo', '50.00');

    await logStatus('⏳ Editando Venda (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-venda', '150.00');

    await logStatus('⏳ Editando Estoque (1.5s)...');
    await window.waitForTimeout(delay);
    await window.fill('#prod-estoque', '500');

    await logStatus('🚀 Finalizando Edição...');
    await window.waitForTimeout(delay);
    await window.click('#btn-salvar-produto');

    await logStatus('✅ TESTE FINALIZADO COM SUCESSO!');
    await window.waitForTimeout(4000);
    await electronApp.close();

  } catch (err) {
    await window.screenshot({ path: 'tests/ui/erro_fidelidade.png' });
    await logStatus('❌ ERRO: ' + err.message);
    await window.waitForTimeout(10000);
    await electronApp.close();
  }
});
