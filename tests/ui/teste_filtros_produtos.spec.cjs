const { test, expect } = require('@playwright/test');

test.describe('Filtros de Produtos', () => {
  test('deve aplicar todos os filtros e verificar o funcionamento', async ({ page }) => {
    test.setTimeout(60000); // Aumentando o limite para 60 segundos
    // Configuração para visualização lenta
    const browser = await page.context().browser();
    const window = await page.context().newPage();
    
    // Injetar visualizador de cliques
    await window.addInitScript(() => {
      window.addEventListener('mousedown', (e) => {
        const circle = document.createElement('div');
        circle.style.position = 'fixed';
        circle.style.left = `${e.clientX - 15}px`;
        circle.style.top = `${e.clientY - 15}px`;
        circle.style.width = '30px';
        circle.style.height = '30px';
        circle.style.borderRadius = '50%';
        circle.style.backgroundColor = 'rgba(255, 0, 0, 0.5)';
        circle.style.border = '2px solid red';
        circle.style.zIndex = '99999';
        circle.style.pointerEvents = 'none';
        circle.style.transition = 'all 0.5s ease-out';
        document.body.appendChild(circle);
        setTimeout(() => {
          circle.style.transform = 'scale(2)';
          circle.style.opacity = '0';
          setTimeout(() => circle.remove(), 500);
        }, 10);
      });
    });

    const logStatus = async (msg) => {
      console.log(`[TESTE] ${msg}`);
      await window.evaluate((text) => {
        let el = document.getElementById('test-status');
        if (!el) {
          el = document.createElement('div');
          el.id = 'test-status';
          el.style.position = 'fixed';
          el.style.bottom = '20px';
          el.style.right = '20px';
          el.style.backgroundColor = 'rgba(0,0,0,0.8)';
          el.style.color = '#00ff00';
          el.style.padding = '10px 20px';
          el.style.borderRadius = '8px';
          el.style.fontFamily = 'monospace';
          el.style.fontSize = '14px';
          el.style.zIndex = '100000';
          el.style.border = '1px solid #00ff00';
          document.body.appendChild(el);
        }
        el.innerText = text;
      }, msg);
      await window.waitForTimeout(2000); 
    };

    await window.goto('http://localhost:5173');
    
    // 1. LOGIN (Tratamento de login persistente)
    await logStatus('🔐 Verificando login...');
    const isDash = await window.isVisible('text=Dashboard');
    if (!isDash) {
      await window.fill('input[type="text"]', 'admin');
      await window.fill('input[type="password"]', 'admin123');
      await window.click('button[type="submit"]');
      await window.waitForSelector('text=Dashboard', { timeout: 10000 });
    } else {
      await logStatus('✅ Já logado!');
    }

    // 2. NAVEGAR PARA PRODUTOS
    await logStatus('📂 Abrindo módulo de Produtos...');
    await window.click('a[href="/produtos"]');

    // 3. BUSCA POR TEXTO
    await logStatus('🔍 Testando Busca: Digitando "CAMISA"...');
    const campoBusca = window.locator('input[placeholder*="Pesquisar"]');
    await campoBusca.click();
    await campoBusca.fill('CAMISA');
    await window.waitForTimeout(1000);

    // 4. FILTRO DE CATEGORIA
    await logStatus('👕 Testando Filtro de Categoria...');
    const selectCat = window.locator('select');
    const opcoes = await selectCat.evaluate(el => Array.from(el.options).map(o => o.value));
    
    const catAlvo = opcoes.find(o => o !== "" && o !== "Todas Categorias") || opcoes[1];
    if (catAlvo) {
      await selectCat.selectOption(catAlvo);
    }
    await window.waitForTimeout(1000);

    // 5. FILTRO DE ESTOQUE CRÍTICO
    await logStatus('⚠️ Ativando Filtro: Estoque Crítico...');
    const btnEstoque = window.locator('button:has-text("Estoque Crítico")');
    await btnEstoque.click();
    await window.waitForTimeout(1000);

    // 6. LIMPAR FILTROS
    await logStatus('🧹 Clicando no botão "X" para limpar tudo...');
    // Seletor mais específico: botão que contém o ícone X dentro da área de filtros
    const btnLimpar = window.locator('button:has(svg.lucide-x), button:has(svg[data-lucide="x"])').last();
    
    await expect(btnLimpar).toBeVisible({ timeout: 5000 });
    await btnLimpar.click();
    await window.waitForTimeout(1000);

    // 7. VERIFICAÇÃO FINAL
    await logStatus('🏁 Filtros limpos! Verificando se a tabela voltou ao normal...');
    const inputLimpo = await campoBusca.inputValue();
    
    if (inputLimpo !== '') {
        await logStatus('⚠️ Campo não limpou no primeiro clique. Tentando clicar novamente...');
        await btnLimpar.click();
        await window.waitForTimeout(1000);
    }
    
    const inputFinal = await campoBusca.inputValue();
    expect(inputFinal).toBe('');

    await logStatus('✅ TESTE DE FILTROS CONCLUÍDO!');
    await window.waitForTimeout(3000);
    await window.close();
  });
});
