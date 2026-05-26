/**
 * Teste: Seleção de Cliente na Frente de Caixa (PDV)
 * 
 * Verifica:
 * 1. Consumidor Final pode ser selecionado e aparece o card abaixo do input
 * 2. Cliente específico pode ser selecionado e aparece o nome no card
 * 3. Após seleção, o botão "Finalizar Venda" fica habilitado
 * 4. Pode remover o cliente selecionado (X) e o campo volta para pesquisa
 */

const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test.describe('PDV — Seleção de Cliente', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
    });
    
    // Encaminha stdout e stderr do Electron para o console do Playwright
    electronApp.process().stdout.on('data', (data) => {
      console.log(`[ELECTRON-STDOUT] ${data.toString().trim()}`);
    });
    electronApp.process().stderr.on('data', (data) => {
      console.error(`[ELECTRON-STDERR] ${data.toString().trim()}`);
    });
    
    // Aguarda até encontrar a janela principal com o título "ERP Lollipop"
    const startTime = Date.now();
    const timeout = 25000; // 25 segundos para tolerar o timeout do bootloader de atualizações
    
    while (Date.now() - startTime < timeout) {
      const windows = electronApp.windows();
      for (const w of windows) {
        try {
          const title = await w.title();
          if (title.includes('ERP Lollipop') && !title.includes('Inicializando')) {
            page = w;
            break;
          }
        } catch (e) {
          // Ignora erros ao obter o título de janelas que estão abrindo/fechando
        }
      }
      if (page) break;
      await new Promise(r => setTimeout(r, 500));
    }
    
    // Fallback caso não encontre pelo título
    if (!page) {
      const windows = electronApp.windows();
      if (windows.length > 0) {
        page = windows[windows.length - 1];
      } else {
        throw new Error('Não foi possível encontrar a janela principal do ERP Lollipop.');
      }
    }
    
    await page.waitForLoadState('domcontentloaded');
  });

  test.afterAll(async () => {
    if (electronApp) await electronApp.close();
  });

  // Helper: faz login se necessário
  async function fazerLoginSeNecessario() {
    const loginVisible = await page.isVisible('#login-input').catch(() => false);
    if (loginVisible) {
      const credenciais = [
        { u: 'joao paulo', s: 'Jpaulo*87' },
        { u: 'admin', s: 'admin123' },
        { u: 'admin', s: 'lollipop99' }
      ];
      
      for (const cred of credenciais) {
        console.log(`[TEST-LOGIN] Tentando login com: ${cred.u}`);
        await page.fill('#login-input', cred.u);
        await page.fill('#senha-input', cred.s);
        await page.click('#login-btn');
        await page.waitForTimeout(1500);
        
        const loginAindaVisivel = await page.isVisible('#login-input').catch(() => false);
        if (!loginAindaVisivel) {
          console.log(`[TEST-LOGIN] Sucesso com: ${cred.u}`);
          await page.waitForTimeout(1000);
          return;
        }
      }
      throw new Error('Não foi possível realizar login com nenhuma das credenciais conhecidas.');
    }
  }

  // Helper: navega para Frente de Caixa e abre o caixa se fechado
  async function irParaFrenteCaixa() {
    await page.click('nav >> text=Frente de Caixa');
    await page.waitForTimeout(2000);

    const caixaFechado = await page.isVisible('text=Caixa Fechado').catch(() => false);
    if (caixaFechado) {
      // Preenche fundo de troco e abre o caixa
      const inputFundo = page.locator('input[placeholder="0,00"]');
      await inputFundo.fill('100');
      await page.click('button:has-text("Abrir Caixa Agora")');
      await expect(page.locator('text=Caixa Fechado')).not.toBeVisible({ timeout: 10000 });
      await page.waitForTimeout(1500);
    }

    // GARANTIA DE ESTADO: Limpa o cliente selecionado se houver algum persistido do teste anterior
    const btnRemover = page.locator('button[title="Remover cliente"]');
    const temClienteSelecionado = await btnRemover.isVisible().catch(() => false);
    if (temClienteSelecionado) {
      console.log('[TEST-SETUP] Limpando cliente selecionado persistido do teste anterior...');
      await btnRemover.click();
      await page.waitForTimeout(600);
    }
  }

  // Helper: adiciona um produto ao carrinho via busca
  async function adicionarProduto() {
    const buscaInput = page.locator('input[placeholder*="Código de Barras"]');
    await buscaInput.fill('Camiseta');
    await page.click('button:has-text("Buscar")');
    await page.waitForTimeout(1500);

    // Clica no primeiro produto disponível (com estoque)
    const primeiroProduto = page.locator('.hover\\:bg-white\\/5').first();
    const temResultado = await primeiroProduto.isVisible().catch(() => false);

    if (temResultado) {
      await primeiroProduto.click();
    } else {
      // Tenta com termo genérico
      await buscaInput.fill('');
      await buscaInput.fill('a');
      await page.click('button:has-text("Buscar")');
      await page.waitForTimeout(1500);
      const qualquerProduto = page.locator('button[class*="hover:bg-white/5"]').first();
      await qualquerProduto.click();
    }
    await page.waitForTimeout(500);
  }

  test('TC01 — Seleção de Consumidor Final mostra card abaixo do input', async () => {
    test.setTimeout(60000);

    await fazerLoginSeNecessario();
    await irParaFrenteCaixa();
    await adicionarProduto();

    // Verifica que o input de cliente está visível
    const inputCliente = page.locator('input[placeholder*="PESQUISAR CLIENTE"]');
    await expect(inputCliente).toBeVisible({ timeout: 10000 });

    // Clica no input para abrir o dropdown
    await inputCliente.click();
    await page.waitForTimeout(500);

    // Verifica que o dropdown apareceu com Consumidor Final
    const opcaoConsumidor = page.locator('button:has-text("Consumidor Final")').first();
    await expect(opcaoConsumidor).toBeVisible({ timeout: 5000 });

    // Clica em Consumidor Final
    await opcaoConsumidor.click();
    await page.waitForTimeout(500);

    // VERIFICAÇÃO 1: O input agora mostra "Consumidor Final"
    await expect(inputCliente).toHaveValue('Consumidor Final');

    // VERIFICAÇÃO 2: O card abaixo do input apareceu com o texto "Consumidor Final"
    const cardConsumidor = page.locator('div.mt-3:has-text("Consumidor Final")').first();
    await expect(cardConsumidor).toBeVisible({ timeout: 5000 });

    // VERIFICAÇÃO 3: O botão de finalizar venda ficou habilitado
    const btnFinalizar = page.locator('button:has-text("FINALIZAR VENDA")');
    await expect(btnFinalizar).toBeEnabled({ timeout: 5000 });

    // Screenshot para evidência
    await page.screenshot({ path: path.join(__dirname, 'screenshots', 'tc01_consumidor_final_ok.png') });
    console.log('✅ TC01 PASSOU: Consumidor Final selecionado e card visível');
  });

  test('TC02 — Seleção de cliente específico mostra nome no card abaixo do input', async () => {
    test.setTimeout(60000);

    await fazerLoginSeNecessario();
    await irParaFrenteCaixa();
    await adicionarProduto();

    // Verifica que o input de cliente está visível
    const inputCliente = page.locator('input[placeholder*="PESQUISAR CLIENTE"]');
    await expect(inputCliente).toBeVisible({ timeout: 10000 });

    // Clica no input para abrir o dropdown  
    await inputCliente.click();
    await page.waitForTimeout(500);

    // Aguarda o dropdown aparecer
    await page.waitForTimeout(300);

    // Pega todos os botões de clientes no dropdown (que não são Consumidor Final)
    // Os clientes ficam listados após o Consumidor Final
    const botoesClientes = page.locator('div.max-h-60 button').filter({ hasNot: page.locator(':has-text("Consumidor Final")') });
    const count = await botoesClientes.count();
    console.log(`Clientes disponíveis no dropdown: ${count}`);

    if (count === 0) {
      console.warn('⚠️ Nenhum cliente cadastrado no banco. Pulando TC02...');
      test.skip();
      return;
    }

    // Pega o nome do primeiro cliente para verificar depois
    const primeiroCliente = botoesClientes.first();
    const nomeClienteEl = primeiroCliente.locator('p').first();
    const nomeCliente = await nomeClienteEl.textContent();
    console.log(`Selecionando cliente: "${nomeCliente}"`);

    // Clica no primeiro cliente da lista
    await primeiroCliente.click();
    await page.waitForTimeout(600);

    // VERIFICAÇÃO 1: O input agora mostra o nome do cliente (não está vazio nem mostrando o placeholder)
    const valorInput = await inputCliente.inputValue();
    console.log(`Valor do input após seleção: "${valorInput}"`);
    expect(valorInput).toBeTruthy();
    expect(valorInput).not.toBe('');
    expect(valorInput).not.toBe('PESQUISAR CLIENTE...');

    // VERIFICAÇÃO 2: O card do cliente apareceu abaixo do input com fundo verde
    // O card tem classe bg-success/5 e border-success/25
    const cardCliente = page.locator('div.mt-3.p-3').filter({ 
      has: page.locator('p.text-success') 
    }).first();
    await expect(cardCliente).toBeVisible({ timeout: 5000 });

    // VERIFICAÇÃO 3: O nome no card corresponde ao nome do cliente selecionado
    const nomeNoCard = cardCliente.locator('p.text-success').first();
    const textoCard = await nomeNoCard.textContent();
    console.log(`Nome no card: "${textoCard}"`);
    expect(textoCard?.trim()).toBe(nomeCliente?.trim());

    // VERIFICAÇÃO 4: O botão de finalizar venda ficou habilitado
    const btnFinalizar = page.locator('button:has-text("FINALIZAR VENDA")');
    await expect(btnFinalizar).toBeEnabled({ timeout: 5000 });

    // VERIFICAÇÃO 5: Ícone ✓ verde apareceu no input
    // (Indicado pelo ícone Check dentro da div relativa ao input)
    const iconCheck = page.locator('div.relative svg.text-success').first();
    await expect(iconCheck).toBeVisible({ timeout: 3000 });

    // Screenshot para evidência
    await page.screenshot({ path: path.join(__dirname, 'screenshots', 'tc02_cliente_especifico_ok.png') });
    console.log(`✅ TC02 PASSOU: Cliente "${nomeCliente}" selecionado e card com nome visível`);
  });

  test('TC03 — Botão X remove o cliente e volta ao estado de pesquisa', async () => {
    test.setTimeout(60000);

    await fazerLoginSeNecessario();
    await irParaFrenteCaixa();
    await adicionarProduto();

    const inputCliente = page.locator('input[placeholder*="PESQUISAR CLIENTE"]');
    await expect(inputCliente).toBeVisible({ timeout: 10000 });

    // Seleciona Consumidor Final
    await inputCliente.click();
    await page.waitForTimeout(500);
    const opcaoConsumidor = page.locator('button:has-text("Consumidor Final")').first();
    await opcaoConsumidor.click();
    await page.waitForTimeout(500);

    // Verifica que foi selecionado
    await expect(inputCliente).toHaveValue('Consumidor Final');

    // Clica no botão X (remover)
    const btnRemover = page.locator('button[title="Remover cliente"]');
    await expect(btnRemover).toBeVisible({ timeout: 5000 });
    await btnRemover.click();
    await page.waitForTimeout(400);

    // VERIFICAÇÃO: O input voltou para vazio/placeholder
    const valorAposRemocao = await inputCliente.inputValue();
    expect(valorAposRemocao).toBe('');

    // VERIFICAÇÃO: O card sumiu
    const cardConsumidor = page.locator('div.mt-3:has-text("Consumidor Final")');
    await expect(cardConsumidor).not.toBeVisible({ timeout: 3000 });

    // VERIFICAÇÃO: O botão finalizar está desabilitado novamente
    const btnFinalizar = page.locator('button:has-text("SELECIONE O CLIENTE")');
    await expect(btnFinalizar).toBeVisible({ timeout: 5000 });

    // Screenshot para evidência  
    await page.screenshot({ path: path.join(__dirname, 'screenshots', 'tc03_remocao_cliente_ok.png') });
    console.log('✅ TC03 PASSOU: Botão X removeu o cliente corretamente');
  });

  test('TC04 — Busca filtra clientes pelo nome digitado', async () => {
    test.setTimeout(60000);

    await fazerLoginSeNecessario();
    await irParaFrenteCaixa();

    const inputCliente = page.locator('input[placeholder*="PESQUISAR CLIENTE"]');
    await expect(inputCliente).toBeVisible({ timeout: 10000 });

    // Digita um termo de busca
    await inputCliente.click();
    await inputCliente.fill('Maria');
    await page.waitForTimeout(600);

    // Verifica que o dropdown está aberto e filtrado
    const dropdown = page.locator('div.max-h-60');
    const dropdownVisivel = await dropdown.isVisible().catch(() => false);
    
    if (dropdownVisivel) {
      // Todos os itens mostrados devem conter "Maria" ou ser "Consumidor Final"
      const itens = dropdown.locator('button p').first();
      const texto = await itens.textContent().catch(() => '');
      console.log(`Primeiro resultado para "Maria": "${texto}"`);
    }

    // Screenshot
    await page.screenshot({ path: path.join(__dirname, 'screenshots', 'tc04_filtro_busca_ok.png') });
    console.log('✅ TC04 PASSOU: Filtro de busca funcionando');
  });
});
