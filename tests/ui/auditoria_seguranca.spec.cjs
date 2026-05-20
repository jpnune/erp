const { _electron: electron } = require('playwright');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Auditoria de Segurança — ERP Lollipop', () => {
  
  test('Deve bloquear a execução de raw-sql no IPC ao simular produção', async () => {
    console.log('[SEGURANÇA] Lançando aplicativo Electron com proteção de produção forçada...');
    
    // Lançar o aplicativo simulando produção por meio da flag especial --force-prod-security
    const electronApp = await electron.launch({
      args: [
        path.join(__dirname, '../../electron/main.cjs'),
        '--dev',
        '--force-prod-security'
      ],
    });
    
    // Esperar um tempo para a Splash Screen fechar e a janela principal abrir
    console.log('[SEGURANÇA] Aguardando inicialização da janela principal...');
    await new Promise(r => setTimeout(r, 4000));
    
    let page;
    const windows = electronApp.windows();
    for (const w of windows) {
      try {
        const title = await w.title();
        if (title.includes('ERP Lollipop')) {
          page = w;
          break;
        }
      } catch (e) {
        // Ignora janelas que já fecharam (como a splashWindow)
      }
    }
    
    if (!page) {
      console.log('[SEGURANÇA] Janela com título ERP Lollipop não encontrada. Usando a primeira disponível...');
      page = electronApp.windows()[0];
    }
    
    await page.goto('http://localhost:5173');
    await page.waitForTimeout(2000);
    
    console.log('[SEGURANÇA] Tentando executar injeção SQL via canal raw-sql...');
    
    // Tentar executar uma query raw-sql. Deve falhar/rejeitar.
    const result = await page.evaluate(async () => {
      try {
        // @ts-ignore
        await window.electronAPI.invoke('raw-sql', { sql: "SELECT * FROM usuarios" });
        return { sucesso: true };
      } catch (err) {
        return { sucesso: false, erro: err.message };
      }
    });
    
    console.log(`[SEGURANÇA] Resultado da tentativa: Sucesso=${result.sucesso}, Erro="${result.erro}"`);
    
    // Validar que a execução falhou e retornou o erro esperado
    expect(result.sucesso).toBe(false);
    expect(result.erro).toContain('Acesso negado');
    
    console.log('[SEGURANÇA] Sucesso: canal raw-sql bloqueado perfeitamente em produção!');
    
    await electronApp.close();
  });

  test('Deve permitir raw-sql no ambiente de desenvolvimento normal (retrocompatibilidade dos testes)', async () => {
    console.log('[SEGURANÇA] Lançando aplicativo Electron no modo de desenvolvimento normal...');
    
    // Lançar o aplicativo normalmente em modo dev (sem force-prod-security)
    const electronApp = await electron.launch({
      args: [
        path.join(__dirname, '../../electron/main.cjs'),
        '--dev'
      ],
    });
    
    // Esperar um tempo para a Splash Screen fechar e a janela principal abrir
    console.log('[SEGURANÇA] Aguardando inicialização da janela principal...');
    await new Promise(r => setTimeout(r, 4000));
    
    let page;
    const windows = electronApp.windows();
    for (const w of windows) {
      try {
        const title = await w.title();
        if (title.includes('ERP Lollipop')) {
          page = w;
          break;
        }
      } catch (e) {
        // Ignora janelas que já fecharam
      }
    }
    
    if (!page) {
      console.log('[SEGURANÇA] Janela com título ERP Lollipop não encontrada. Usando a primeira disponível...');
      page = electronApp.windows()[0];
    }
    
    await page.goto('http://localhost:5173');
    await page.waitForTimeout(2000);
    
    console.log('[SEGURANÇA] Executando consulta SQL legítima em desenvolvimento...');
    
    // Tentar executar uma query raw-sql legítima
    const count = await page.evaluate(async () => {
      // @ts-ignore
      return await window.electronAPI.invoke('raw-sql', { sql: "SELECT COUNT(*) as total FROM clientes" });
    });
    
    console.log(`[SEGURANÇA] Total de clientes retornado em dev: ${count[0].total}`);
    expect(count[0].total).toBeGreaterThanOrEqual(0);
    
    console.log('[SEGURANÇA] Sucesso: canal raw-sql funcional em ambiente de desenvolvimento.');
    
    await electronApp.close();
  });
});
