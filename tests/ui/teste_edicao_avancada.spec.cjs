const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test('Edição Avançada: Busca por Nome + Busca por Barras + Edição (1.5s)', async () => {
  test.setTimeout(0);
  
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 300,
  });
  const window = await electronApp.firstWindow();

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
    await logStatus('🔐 Login...');
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');

    // 2. NAVEGAÇÃO
    await logStatus('📂 Abrindo Produtos...');
    await window.locator('nav').getByText('Produtos', { exact: true }).click();
    await window.waitForSelector('#btn-novo-produto');

    // 3. CADASTRO PARA TER DADOS FRESCOS
    const idUnico = Math.floor(1000 + Math.random() * 9000);
    const nomeUnico = `PROD-REF-${idUnico}`;
    await logStatus(`🆕 Cadastrando: ${nomeUnico}`);
    await window.click('#btn-novo-produto');
    
    await window.fill('#prod-nome', nomeUnico);
    await window.fill('#prod-categoria', 'TESTE-AVANCADO');
    await window.fill('#prod-venda', '99.90');
    
    await logStatus('💾 Salvando e capturando código de barras...');
    await window.click('#btn-salvar-produto');
    await window.waitForSelector('#prod-nome', { state: 'hidden' });
    await window.waitForTimeout(2000);

    // 4. BUSCA POR NOME
    await logStatus(`🔍 Filtrando por NOME: ${nomeUnico}`);
    const campoBusca = window.locator('input[placeholder*="Pesquisar"]');
    await campoBusca.click();
    await campoBusca.fill(nomeUnico);
    await window.waitForSelector(`text=${nomeUnico}`);
    
    // Captura o código de barras da primeira linha da tabela
    const barrasGerado = await window.locator('table tbody tr').first().locator('td').nth(2).innerText();
    await logStatus(`✅ Encontrado por Nome. Barras capturado: ${barrasGerado}`);
    await window.waitForTimeout(1000);

    // 5. BUSCA POR CÓDIGO DE BARRAS
    await logStatus(`🔍 Filtrando por CÓDIGO DE BARRAS: ${barrasGerado}`);
    await campoBusca.click();
    await campoBusca.fill(''); 
    await campoBusca.fill(barrasGerado);
    await window.waitForSelector(`text=${nomeUnico}`);
    await logStatus('✅ Encontrado por Código de Barras!');
    await window.waitForTimeout(1000);

    // 6. EDIÇÃO COM 2s
    await logStatus('📝 Iniciando Edição (2s/campo)...');
    await window.locator('button[title="Editar Produto"]').first().click();
    await window.waitForSelector('text=Editar Produto');

    const delay = 2000;
    
    const campos = [
      { id: '#prod-nome', valor: nomeUnico + ' - EDITADO', label: 'Nome' },
      { id: '#prod-marca', valor: 'NOVA MARCA', label: 'Marca' },
      { id: '#prod-cor', valor: 'VERDE ESMERALDA', label: 'Cor' },
      { id: '#prod-tamanho', valor: 'M', label: 'Tamanho' },
      { id: '#prod-custo', valor: '25.00', label: 'Custo' },
      { id: '#prod-venda', valor: '85.00', label: 'Venda' },
      { id: '#prod-estoque', valor: '50', label: 'Estoque' }
    ];

    for (const campo of campos) {
      await logStatus(`⏳ Editando ${campo.label} (2s)...`);
      await window.waitForTimeout(delay);
      await window.click(campo.id);
      await window.fill(campo.id, campo.valor);
    }

    await logStatus('🚀 Finalizando e Salvando...');
    await window.waitForTimeout(delay);
    await window.click('#btn-salvar-produto');
    await window.waitForSelector('#prod-nome', { state: 'hidden' });

    await logStatus('✅ TESTE AVANÇADO CONCLUÍDO!');
    await window.waitForTimeout(3000);
    await electronApp.close();

  } catch (err) {
    await window.screenshot({ path: 'tests/ui/erro_avancado.png' });
    await logStatus('❌ ERRO: ' + err.message);
    await window.waitForTimeout(5000);
    await electronApp.close();
  }
});
