const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

test('Pesquisa: Validação de Persistência e Busca', async () => {
  test.setTimeout(0);
  
  const resultados = {
    step1: { nome: 'Busca por Nome (Produto Novo)', status: '⏳' },
    step2: { nome: 'Busca por Cód. Barras (Produto Antigo)', status: '⏳' }
  };

  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 1000,
  });
  const window = await electronApp.firstWindow();

  try {
    // Login
    await window.fill('#login-input', 'admin');
    await window.fill('#senha-input', 'admin123');
    await window.click('#login-btn');
    await window.waitForSelector('text=Dashboard');
    await window.click('nav a:has-text("Produtos")');

    // Recupera o produto do teste anterior (usando path.resolve para ser exato)
    const tempPath = path.resolve(process.cwd(), 'tests', 'ui', 'last_product.json');
    if (!fs.existsSync(tempPath)) {
      throw new Error(`Arquivo de integração não encontrado em: ${tempPath}. Certifique-se de rodar o teste de cadastro primeiro.`);
    }
    const raw = fs.readFileSync(tempPath);
    const lastProd = JSON.parse(raw);

    // 1. Busca por Nome do produto recém cadastrado
    await window.fill('input[placeholder*="Pesquisar"]', lastProd.nome);
    await window.waitForTimeout(1500);
    const encontrouNovo = await window.isVisible(`text=${lastProd.nome}`);
    resultados.step1.status = encontrouNovo ? '✅ PASSOU' : '❌ NÃO ENCONTRADO';

    // 2. Busca por Código de Barras de um produto que JÁ EXISTIA
    await window.fill('input[placeholder*="Pesquisar"]', ''); // Limpa a busca
    await window.waitForTimeout(1000);
    
    // Vamos pegar todos os nomes e códigos de barras visíveis
    const nomes = await window.locator('tr >> td >> p.font-bold').allInnerTexts();
    const barcodes = await window.locator('td >> span.font-mono').allInnerTexts();
    
    // Procuramos o primeiro produto que NÃO seja o que acabamos de cadastrar
    let indexAntigo = -1;
    for(let i=0; i < nomes.length; i++) {
      if (nomes[i] !== lastProd.nome && barcodes[i] && barcodes[i] !== '—') {
        indexAntigo = i;
        break;
      }
    }

    if (indexAntigo !== -1) {
      const alvoBarcode = barcodes[indexAntigo].trim();
      const alvoNome = nomes[indexAntigo].trim();
      
      console.log(`Testando busca por código de barras: ${alvoBarcode} (${alvoNome})`);
      
      await window.fill('input[placeholder*="Pesquisar"]', alvoBarcode);
      await window.waitForTimeout(1500);
      
      const encontrouAntigo = await window.isVisible(`text=${alvoNome}`);
      resultados.step2.status = encontrouAntigo ? `✅ PASSOU (${alvoBarcode})` : '❌ NÃO ENCONTRADO NA BUSCA';
    } else {
      resultados.step2.status = '⚠️ SEM PRODUTOS ANTIGOS PARA TESTAR';
    }

    // Dashboard Final
    await window.evaluate((res) => {
      const m = document.createElement('div');
      m.style = 'position:fixed; top:10%; left:50%; transform:translateX(-50%); z-index:999999; background:#1A1A24; border:3px solid #10B981; padding:30px; border-radius:20px; color:white; width:550px; font-family:sans-serif; text-align:center;';
      let html = '<h2 style="color:#10B981;">🔍 Relatório de Pesquisa e Persistência</h2>';
      Object.values(res).forEach(s => {
        html += `<div style="margin:15px 0; background:#0F0F14; padding:15px; border-radius:10px; text-align:left;">
          <b>${s.nome}</b>: <span style="float:right;">${s.status}</span>
        </div>`;
      });
      html += '<button id="btn-finalizar-pesquisa" style="margin-top:20px; background:#10B981; color:white; border:none; padding:12px 30px; border-radius:10px; cursor:pointer; font-weight:bold;">FECHAR TESTE</button>';
      m.innerHTML = html;
      document.body.appendChild(m);
    }, resultados);
    await window.waitForTimeout(3000);
    await electronApp.close();

  } catch (e) {
    console.error('ERRO NO TESTE DE PESQUISA:', e);
    await window.waitForTimeout(5000);
    await electronApp.close();
    throw e;
  }
});
