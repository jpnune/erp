const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');

test.describe('Checkpoints: PDV Múltiplos Pagamentos, CPF e Troco', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../../electron/main.cjs')],
    });
    page = await electronApp.firstWindow();

    page.on('dialog', async dialog => {
      console.log(`[DIALOG] Mensagem: ${dialog.message()}`);
      await updateUI(`⚠️ Alerta: ${dialog.message()}`, '#fbbf24');
      await dialog.dismiss();
    });
    
    await page.addInitScript(() => {
      window.logCheckpoint = (msg, color = '#3b82f6') => {
        let el = document.getElementById('status-checkpoint');
        if (!el) {
          el = document.createElement('div');
          el.id = 'status-checkpoint';
          el.style = 'position:fixed; bottom:20px; right:20px; z-index:999999; background:rgba(0,0,0,0.9); color:' + color + '; padding:15px 25px; border-radius:12px; font-family:monospace; font-weight:bold; border:2px solid ' + color + '; box-shadow:0 0 20px rgba(0,0,0,0.5); font-size:14px;';
          document.body.appendChild(el);
        }
        el.style.color = color;
        el.style.borderColor = color;
        el.innerText = msg;
      };
    });
  });

  test.afterAll(async () => {
    if (electronApp) await electronApp.close();
  });

  const updateUI = async (msg, color) => {
    console.log(`[CHECKPOINT] ${msg}`);
    try {
      await page.evaluate(({ m, c }) => {
        if (window.logCheckpoint) window.logCheckpoint(m, c);
      }, { m: msg, c: color });
    } catch (e) {}
  };

  test('Venda com Múltiplos Pagamentos, CPF do Cliente e Troco Real', async () => {
    test.setTimeout(180000); // 3 minutos
    const ts = Date.now();
    const nomeProduto = `PROD-MULT-${ts}`;
    const nomeCliente = `CLIENTE-MULT-${ts}`;
    const cpfCliente = `987.654.321-${ts.toString().substring(9, 11)}`;

    // 1. LOGIN
    await page.goto('http://localhost:5173');
    if (await page.isVisible('text=Acessar Sistema')) {
      await page.fill('#login-input', 'admin');
      await page.fill('#senha-input', 'admin123');
      await page.click('#login-btn');
    }
    await page.waitForSelector('nav', { timeout: 30000 });

    // 2. SETUP: Criar Cliente com CPF
    await test.step('Setup: Criar Cliente com CPF', async () => {
      await page.click('nav >> text=Clientes');
      await page.click('button:has-text("Novo Cliente")');
      
      await page.fill('#input-cliente-nome', nomeCliente);
      await page.fill('#input-cliente-cpf', cpfCliente);
      await page.fill('#input-cliente-telefone-0', '11999998888');
      await page.fill('#input-cliente-data-nasc', '1995-05-15');
      await page.fill('input[type="email"]', `mult_${ts}@teste.com`);
      
      await page.fill('label:has-text("Logradouro") + input', 'Rua dos Bobos');
      await page.fill('label:has-text("Número") + input', '0');
      await page.fill('label:has-text("Bairro") + input', 'Lollipop Central');
      await page.fill('label:has-text("Cidade") + input', 'Doce Cidade');
      await page.fill('input[placeholder="00000000"]', '88888888');
      
      await page.click('#btn-cliente-salvar');
      await expect(page.locator('h3:has-text("Novo Cliente")')).not.toBeVisible({ timeout: 15000 });
      await updateUI(`✅ Cliente de teste ${nomeCliente} criado com sucesso!`, '#10B981');
    });

    // 3. SETUP: Criar Produto com Valor Conhecido (ex: R$ 50,00)
    await test.step('Setup: Criar Produto para Teste', async () => {
      await page.click('nav >> text=Produtos');
      await page.click('button:has-text("Novo Produto")');
      
      await page.waitForSelector('#prod-nome');
      await page.fill('#prod-nome', nomeProduto);
      
      // Selecionar categoria DOCES via modal de atributo se não existir
      try {
        await page.selectOption('#prod-categoria', 'DOCES');
      } catch (e) {
        await page.click('button[title="Cadastrar Nova Categoria"]');
        await page.fill('input[placeholder="Digite o nome..."]', 'DOCES');
        await page.click('#btn-salvar-atributo');
      }

      await page.fill('#prod-venda', '50.00');
      await page.fill('#prod-estoque', '100');
      
      await page.click('#btn-salvar-produto');
      await expect(page.locator('h3:has-text("Novo Produto")')).not.toBeVisible({ timeout: 15000 });
      await updateUI(`✅ Produto ${nomeProduto} criado com sucesso!`, '#10B981');
    });

    // 4. PDV: Abrir Caixa de Forma Resiliente (Limpa se aberto, ou abre se fechado)
    await test.step('PDV: Abertura de Caixa Resiliente', async () => {
      await page.click('nav >> text=Frente de Caixa');
      
      // Espera inteligente: aguarda até que um dos estados do PDV esteja visível na tela
      await updateUI('⏳ Aguardando carregamento do estado do PDV...', '#3b82f6');
      await page.waitForSelector('text=Caixa Fechado, button:has-text("Menu do Caixa")', { timeout: 30000 });
      
      const isClosed = await page.isVisible('text=Caixa Fechado');
      
      if (!isClosed) {
        await updateUI('⚠️ Caixa já aberto. Fechando e limpando estado para iniciar do zero...', '#F59E0B');
        
        // Se houver modal de pagamento ou cupom aberto, vamos clicar em fechar se visíveis
        if (await page.isVisible('button:has-text("Fechar Visualização")')) {
          await page.click('button:has-text("Fechar Visualização")');
        }
        if (await page.isVisible('button:has-text("Voltar para Pagamento Rápido")')) {
          await page.click('button:has-text("Voltar para Pagamento Rápido")');
        }
        
        // Abre opções do caixa e fecha
        await page.click('button:has-text("Menu do Caixa")');
        await page.click('button:has-text("Fechar Caixa")');
        await page.fill('#input-valor-contado', '1000.00');
        await page.click('#btn-verificar-conferencia');
        await page.waitForSelector('text=Conferência Final', { timeout: 15000 });
        await page.click('#btn-finalizar-encerramento');
        await expect(page.locator('text=Caixa Fechado')).toBeVisible({ timeout: 15000 });
      }

      // Agora o caixa está garantidamente fechado. Vamos abrir com R$ 100.00 inicial
      await page.fill('input[type="number"]', '100.00');
      await page.click('button:has-text("Abrir Caixa Agora")');
      await expect(page.locator('text=Caixa Fechado')).not.toBeVisible({ timeout: 15000 });
      await updateUI('✅ Frente de Caixa aberto e limpo para o teste!', '#10B981');
    });

    // 5. VENDA: Adicionar Produto e Cliente
    await test.step('PDV: Adicionar Produto e Identificar Cliente com CPF', async () => {
      // Adicionar produto
      await page.fill('input[placeholder*="Código de Barras"]', nomeProduto);
      await page.click('button:has-text("Buscar")');
      
      await page.waitForSelector(`button:has-text("${nomeProduto}")`);
      await page.click(`button:has-text("${nomeProduto}")`);
      
      // Adicionar cliente
      await page.fill('input[placeholder*="PESQUISAR CLIENTE"]', nomeCliente);
      await page.waitForSelector(`button:has-text("${nomeCliente}")`);
      await page.click(`button:has-text("${nomeCliente}")`);
      
      await updateUI(`✅ Produto ${nomeProduto} e Cliente ${nomeCliente} adicionados ao carrinho!`, '#10B981');
    });

    // 6. PAGAMENTO MÚLTIPLO: Dividir o pagamento
    await test.step('PDV: Realizar Múltiplos Pagamentos com Troco Real', async () => {
      await page.click('button:has-text("FINALIZAR VENDA")');
      await page.waitForSelector('text=Forma de Pagamento');
      
      // Mudar para pagamento múltiplo
      await page.click('button:has-text("Dividir Pagamento (Múltiplas Formas)")');
      
      // Lançar primeira forma: PIX de R$ 20,00
      await page.click('button:has-text("PIX")');
      await page.fill('input[type="number"]', '20.00');
      await page.click('button:has-text("Adicionar")');
      
      // Verificar se o lançamento PIX consta na lista
      await expect(page.locator('text=PIX')).toBeVisible();
      await expect(page.locator('text=R$ 20,00')).toBeVisible();
      
      // Lançar segunda forma: Dinheiro com valor recebido de R$ 100,00 (gerando R$ 70,00 de troco em cima dos R$ 30,00 restantes)
      await page.click('button:has-text("Dinheiro")');
      await page.fill('input[type="number"]', '100.00');
      
      // Validar exibição do troco no próprio modal antes de adicionar
      await expect(page.locator('text=Troco a devolver:')).toBeVisible();
      await expect(page.locator('text=R$ 70,00')).toBeVisible();
      
      await page.click('button:has-text("Adicionar")');
      
      // Verificar se a listagem mostra os dois pagamentos e o troco
      await expect(page.locator('text=Recebido: R$ 100,00 | Troco: R$ 70,00')).toBeVisible();
      
      // Concluir compra
      await page.click('#btn-confirmar-pagamento');
      
      await updateUI('✅ Pagamentos múltiplos lançados e venda confirmada!', '#10B981');
    });

    // 7. CUPOM FISCAL: Validar Cupom Térmico (CPF, Forma Real, Troco Real, Múltiplos)
    await test.step('PDV: Validar Informações Impressas no Cupom Térmico', async () => {
      await page.waitForSelector('text=Recibo de Venda');
      
      // Validar Cliente e CPF
      await expect(page.locator(`text=CLIENTE: ${nomeCliente}`)).toBeVisible();
      await expect(page.locator(`text=CPF: ${cpfCliente}`)).toBeVisible();
      
      // Validar Formas de Pagamento
      await expect(page.locator('text=PIX: R$ 20,00')).toBeVisible();
      await expect(page.locator('text=DINHEIRO: R$ 100,00')).toBeVisible();
      
      // Validar Troco Real Detalhado
      await expect(page.locator('text=(-) TROCO DINHEIRO: R$ 70,00')).toBeVisible();
      await expect(page.locator('text=TROCO TOTAL: R$ 70,00')).toBeVisible();
      
      // Fechar cupom
      await page.click('button:has-text("Fechar Visualização")');
      
      await updateUI('✅ Cupom fiscal validado perfeitamente! CPF, múltiplas formas e troco correspondentes!', '#10B981');
    });

    // 8. FECHAMENTO DE CAIXA: Limpar gaveta do teste
    await test.step('PDV: Fechamento de Caixa', async () => {
      await page.click('button:has-text("Menu do Caixa")');
      await page.click('button:has-text("Fechar Caixa")');
      
      // O caixa inicial era R$ 100,00 + R$ 30,00 (líquido recebido em dinheiro) = R$ 130,00 em gaveta
      await page.fill('#input-valor-contado', '130.00');
      await page.click('#btn-verificar-conferencia');
      
      await page.waitForSelector('text=Conferência Final', { timeout: 15000 });
      await page.click('#btn-finalizar-encerramento');
      
      await expect(page.locator('text=Caixa Fechado')).toBeVisible({ timeout: 15000 });
      await updateUI('✅ Caixa fechado com sucesso!', '#10B981');
    });
  });
});
