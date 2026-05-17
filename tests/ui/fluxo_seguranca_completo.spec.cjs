const { _electron: electron } = require('@playwright/test');
const { test } = require('@playwright/test');
const path = require('path');

test('Fluxo Completo de Segurança - ERP Lollipop', async () => {
  test.setTimeout(0);
  
  const resultados = {
    step1: { nome: 'Login Administrativo', status: '⏳ Pendente', erro: null },
    step2: { nome: 'Bloqueio e Senha Mestra', status: '⏳ Pendente', erro: null },
    step3: { nome: 'Alteração de E-mail (UI)', status: '⏳ Pendente', erro: null },
    step4: { nome: 'Persistência no Banco', status: '⏳ Pendente', erro: null }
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
      m.innerHTML = `<h2 style="text-align:center; color:#7C3AED; margin-top:0;">📊 Dashboard Lollipop Security</h2>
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
      await window.waitForSelector('text=Dashboard', { timeout: 8000 });
      resultados.step1.status = '✅ PASSOU';
      await window.click('text=Sair do sistema');
    } catch (e) { resultados.step1.status = '❌ FALHOU'; resultados.step1.erro = e.message; throw e; }

    // PASSO 2: BLOQUEIO
    try {
      await window.waitForSelector('#login-input');
      for (let i = 0; i < 3; i++) {
        await window.fill('#login-input', 'admin');
        await window.fill('#senha-input', 'erro');
        await window.click('#login-btn');
        await window.waitForTimeout(500);
      }
      await window.fill('#login-input', 'admin');
      await window.fill('#senha-input', 'lollipop99');
      await window.click('#login-btn');
      await window.waitForSelector('text=Dashboard', { timeout: 8000 });
      resultados.step2.status = '✅ PASSOU';
    } catch (e) { resultados.step2.status = '❌ FALHOU'; resultados.step2.erro = e.message; throw e; }

    // PASSO 3: TROCA DE EMAIL
    const novoEmail = `teste_${Date.now()}@admin.com`;
    try {
      await window.click('nav a:has-text("Administração")'); 
      await window.click('button:has-text("Configurações")');
      const passInput = window.locator('input[placeholder="Senha de segurança"]');
      await passInput.waitFor({ state: 'visible' });
      await passInput.fill('123');
      await passInput.press('Enter');
      await window.waitForTimeout(1500);
      
      const emailInput = window.locator('input[type="email"]');
      await emailInput.waitFor({ state: 'visible' });
      await emailInput.fill(novoEmail);
      await window.click('button:has-text("Atualizar Credenciais de Segurança")');
      await window.waitForTimeout(1000);
      resultados.step3.status = '✅ PASSOU';
    } catch (e) { resultados.step3.status = '❌ FALHOU'; resultados.step3.erro = e.message; throw e; }

    // PASSO 4: VALIDAÇÃO DE PERSISTÊNCIA
    try {
      console.log('[PASSO 4] Navegando para fora e voltando para validar e-mail...');
      await window.click('nav a:has-text("Dashboard")');
      await window.waitForTimeout(1000);
      await window.click('nav a:has-text("Administração")');
      await window.click('button:has-text("Configurações")');
      
      // Senha de novo para entrar
      const passInput2 = window.locator('input[placeholder="Senha de segurança"]');
      await passInput2.fill('123');
      await passInput2.press('Enter');
      await window.waitForTimeout(1500);

      const emailAtual = await window.inputValue('input[type="email"]');
      console.log(`[PASSO 4] Email encontrado no campo: ${emailAtual}`);
      if (emailAtual === novoEmail) {
        resultados.step4.status = '✅ PASSOU';
      } else {
        throw new Error(`E-mail não persistiu! Esperado: ${novoEmail}, Encontrado: ${emailAtual}`);
      }
    } catch (e) { 
      console.error('ERRO NO FLUXO:', e.message);
      resultados.step4.status = '❌ FALHOU'; 
      resultados.step4.erro = e.message; 
      throw e; 
    }

    await mostrarRelatorio();
    await window.waitForTimeout(5000);
    await electronApp.close();

  } catch (err) {
    await mostrarRelatorio();
    await window.waitForTimeout(5000);
    await electronApp.close();
  }
});
