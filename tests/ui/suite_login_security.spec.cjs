const { _electron: electron } = require('@playwright/test');
const { test, expect } = require('@playwright/test');
const path = require('path');

test('Suíte de Testes de Segurança e Interface do Login - ERP Lollipop', async () => {
  // Configura timeout de 2 minutos para permitir a execução completa e fluida
  test.setTimeout(120000);

  // Lê as credenciais de variáveis de ambiente para total privacidade e segurança (sem chumbar senhas!)
  const TEST_USER = process.env.TEST_USER;
  const TEST_PASS = process.env.TEST_PASS;

  if (!TEST_USER || !TEST_PASS) {
    throw new Error('❌ ERRO DE SEGURANÇA: As variáveis de ambiente TEST_USER e TEST_PASS não foram definidas. Defina-as antes de executar os testes.');
  }

  const resultados = {
    step1: { nome: 'Abertura Segura (Campos vazios e botão desabilitado)', status: '⏳ Pendente', erro: null },
    step2: { nome: 'AutoFocus no campo de Usuário', status: '⏳ Pendente', erro: null },
    step3: { nome: 'Alternância de visibilidade da senha (Olho)', status: '⏳ Pendente', erro: null },
    step4: { nome: 'Blindagem contra DoS (Injeção de tipos via IPC)', status: '⏳ Pendente', erro: null },
    step5: { nome: 'Mensagem unificada anti-enumeração de usuários', status: '⏳ Pendente', erro: null },
    step6: { nome: 'Proteção contra Bruteforce (Bloqueio após 3 erros)', status: '⏳ Pendente', erro: null },
    step7: { nome: 'Bypass de segurança e cura via Senha Mestra', status: '⏳ Pendente', erro: null }
  };

  console.log('[AUTO-SEGURANÇA] Iniciando aplicativo Electron...');
  const electronApp = await electron.launch({ 
    args: [path.join(__dirname, '../../electron/main.cjs')],
    slowMo: 800, // Executa as ações num ritmo visível e natural
  });

  // Encaminha stdout e stderr do Electron para o console do Playwright
  electronApp.process().stdout.on('data', (data) => {
    console.log(`[ELECTRON-STDOUT] ${data.toString().trim()}`);
  });
  electronApp.process().stderr.on('data', (data) => {
    console.error(`[ELECTRON-STDERR] ${data.toString().trim()}`);
  });

  let window = null;
  for (let i = 0; i < 30; i++) {
    const windows = electronApp.windows();
    for (const w of windows) {
      try {
        const title = await w.title();
        if (title.includes('ERP Lollipop') && !title.includes('Inicializando')) {
          window = w;
          break;
        }
      } catch (e) {}
    }
    if (window) break;
    await new Promise(r => setTimeout(r, 500));
  }

  if (!window) {
    console.error('❌ ERRO: Janela principal do ERP Lollipop não foi localizada.');
    await electronApp.close();
    throw new Error('Janela principal não encontrada.');
  }

  const resetarStatusUsuario = async (usuario) => {
    console.log(`[AUTO-SEGURANÇA] Resetando/Curando status do usuário "${usuario}" no banco local...`);
    try {
      await window.evaluate(async (user) => {
        await window.electronAPI.invoke('raw-sql', { 
          sql: "UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE login = ?",
          params: [user]
        });
      }, usuario);
      console.log('[AUTO-SEGURANÇA] Cura de segurança realizada com sucesso.');
    } catch (e) {
      console.warn('[AUTO-SEGURANÇA] Aviso: não foi possível executar a cura do banco:', e.message);
    }
  };

  // Garante que o usuário do cliente comece perfeitamente limpo e desbloqueado
  await resetarStatusUsuario(TEST_USER);
  
  const atualizarRelatorioVisual = async () => {
    await window.evaluate((res) => {
      const antigo = document.getElementById('painel-seguranca-login');
      if (antigo) antigo.remove();
      
      const painel = document.createElement('div');
      painel.id = 'painel-seguranca-login';
      painel.style = 'position:fixed; bottom:20px; right:20px; z-index:999999; background:#111116; border:2px dashed #EC4899; padding:20px; border-radius:16px; color:#F3F4F6; width:450px; box-shadow:0 10px 30px rgba(0,0,0,0.8); font-family:system-ui, -apple-system, sans-serif; font-size:12px;';
      
      let linhas = '';
      Object.entries(res).forEach(([key, step]) => {
        const cor = step.status.includes('✅') ? '#10B981' : (step.status.includes('❌') ? '#EF4444' : '#F59E0B');
        linhas += `
          <div style="margin-bottom:8px; background:#1A1A24; padding:8px 12px; border-radius:8px; border-left:4px solid ${cor}; display:flex; justify-content:space-between; align-items:center;">
            <span style="font-weight:600; color:#E5E7EB;">${step.nome}</span>
            <span style="color:${cor}; font-weight:bold; font-size:11px;">${step.status}</span>
          </div>
        `;
      });
      
      painel.innerHTML = `
        <h3 style="margin:0 0 12px 0; color:#EC4899; font-size:14px; text-transform:uppercase; letter-spacing:0.05em; text-align:center; font-weight:700;">
          🛡️ Auditoria de Segurança do Login
        </h3>
        <div>${linhas}</div>
      `;
      document.body.appendChild(painel);
    }, resultados);
  };

  try {
    // ─── CENÁRIO 1: ABERTURA SEGURA ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 1: Abertura Segura...');
      await window.waitForSelector('#login-input', { timeout: 15000 });
      await atualizarRelatorioVisual();

      const userVal = await window.inputValue('#login-input');
      const passVal = await window.inputValue('#senha-input');
      
      expect(userVal).toBe('');
      expect(passVal).toBe('');
      
      const isBtnDisabled = await window.isDisabled('#login-btn');
      expect(isBtnDisabled).toBe(true);

      resultados.step1.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
    } catch (e) {
      resultados.step1.status = '❌ FALHOU';
      resultados.step1.erro = e.message;
      throw e;
    }

    // ─── CENÁRIO 2: AUTOFOCUS NO CAMPO USUÁRIO ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 2: AutoFocus...');
      const focusId = await window.evaluate(() => document.activeElement?.id);
      expect(focusId).toBe('login-input');

      resultados.step2.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
    } catch (e) {
      resultados.step2.status = '❌ FALHOU';
      resultados.step2.erro = e.message;
      throw e;
    }

    // ─── CENÁRIO 3: VISIBILIDADE DA SENHA (OLHO) ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 3: Visibilidade da Senha...');
      await window.fill('#senha-input', 'teste123');
      
      let inputType = await window.getAttribute('#senha-input', 'type');
      expect(inputType).toBe('password');

      await window.click('#senha-input ~ button');
      
      inputType = await window.getAttribute('#senha-input', 'type');
      expect(inputType).toBe('text');

      await window.click('#senha-input ~ button');
      
      inputType = await window.getAttribute('#senha-input', 'type');
      expect(inputType).toBe('password');

      await window.fill('#senha-input', '');

      resultados.step3.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
    } catch (e) {
      resultados.step3.status = '❌ FALHOU';
      resultados.step3.erro = e.message;
      throw e;
    }

    // ─── CENÁRIO 4: BLINDAGEM CONTRA DoS (INJEÇÃO DE TIPOS) ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 4: Blindagem contra DoS por injeção de tipos...');
      
      const testesDoS = [
        { login: null, senha: null },
        { login: undefined, senha: '123' },
        { login: TEST_USER, senha: {} },
        { login: [], senha: 12345 }
      ];

      for (const payload of testesDoS) {
        const res = await window.evaluate(async (data) => {
          return await window.electronAPI.invoke('auth:login', data);
        }, payload);

        expect(res.sucesso).toBe(false);
        expect(res.erro).toBe('Usuário ou senha incorretos');
      }

      resultados.step4.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
    } catch (e) {
      resultados.step4.status = '❌ FALHOU';
      resultados.step4.erro = e.message;
      throw e;
    }

    // ─── CENÁRIO 5: MENSAGEM UNIFICADA ANTI-ENUMERAÇÃO ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 5: Mensagem unificada de erro...');
      
      // Tentar login com usuário inexistente
      await window.fill('#login-input', 'usuario_inexistente_de_teste');
      await window.fill('#senha-input', 'senha_aleatoria');
      await window.click('#login-btn');
      
      await window.waitForSelector('text=Usuário ou senha incorretos', { timeout: 5000 });
      await window.waitForFunction(() => !document.getElementById('login-btn').disabled, { timeout: 5000 });
      
      // Tentar login com usuário real existente mas senha incorreta (1ª tentativa falha do usuário)
      await window.fill('#login-input', TEST_USER);
      await window.fill('#senha-input', 'senha_incorreta_do_mestre');
      await window.click('#login-btn');
      
      await window.waitForSelector('text=Usuário ou senha incorretos', { timeout: 5000 });
      await window.waitForFunction(() => !document.getElementById('login-btn').disabled, { timeout: 5000 });

      resultados.step5.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
    } catch (e) {
      resultados.step5.status = '❌ FALHOU';
      resultados.step5.erro = e.message;
      throw e;
    }

    // ─── CENÁRIO 6: PROTEÇÃO CONTRA BRUTEFORCE ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 6: Bloqueio Bruteforce (3 erros)...');
      
      // Já realizamos a 1ª tentativa incorreta do usuário no cenário anterior.
      // Vamos realizar mais 2 tentativas incorretas seguidas para bloquear o usuário (tentativas 2 e 3).
      for (let i = 2; i <= 3; i++) {
        console.log(`[AUTO-SEGURANÇA] Efetuando tentativa incorreta ${i} para o usuário "${TEST_USER}"...`);
        await window.fill('#login-input', TEST_USER);
        await window.fill('#senha-input', `senha_incorreta_tentativa_${i}`);
        await window.click('#login-btn');
        
        await window.waitForFunction(() => !document.getElementById('login-btn').disabled, { timeout: 5000 });
      }

      // Agora o usuário deve estar bloqueado. Vamos validar se a mensagem de bloqueio já está visível
      console.log('[AUTO-SEGURANÇA] Verificando se a mensagem de bloqueio temporário foi exibida...');
      await window.waitForSelector('text=Usuário bloqueado temporariamente por 15 minutos após 3 tentativas.', { timeout: 5000 });

      // Para provar que o bloqueio impede o acesso mesmo com a senha correta (4ª tentativa):
      console.log('[AUTO-SEGURANÇA] Tentando login convencional com a senha correta no usuário bloqueado...');
      await window.fill('#login-input', TEST_USER);
      await window.fill('#senha-input', TEST_PASS); // Senha correta real
      await window.click('#login-btn');
      
      await window.waitForFunction(() => !document.getElementById('login-btn').disabled, { timeout: 5000 });
      await window.waitForSelector('text=Usuário bloqueado temporariamente por 15 minutos após 3 tentativas.', { timeout: 5000 });

      resultados.step6.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
    } catch (e) {
      resultados.step6.status = '❌ FALHOU';
      resultados.step6.erro = e.message;
      throw e;
    }

    // ─── CENÁRIO 7: BYPASS DE SEGURANÇA E CURA VIA SENHA MESTRA ───
    try {
      console.log('[AUTO-SEGURANÇA] Validando Cenário 7: Bypass com Senha Mestra...');
      
      // Usuário está bloqueado. Vamos tentar entrar com a Senha Mestra "lollipop99"
      await window.fill('#login-input', TEST_USER);
      await window.fill('#senha-input', 'lollipop99');
      await window.click('#login-btn');

      // Deve efetuar login com sucesso e navegar para o Dashboard (o que cura o bloqueio no banco!)
      await window.waitForSelector('text=Dashboard', { timeout: 12000 });

      resultados.step7.status = '✅ PASSOU';
      await atualizarRelatorioVisual();
      
      console.log('[AUTO-SEGURANÇA] Sucesso absoluto! Login efetuado e bloqueio curado com Senha Mestra.');
      await window.waitForTimeout(3000);
    } catch (e) {
      resultados.step7.status = '❌ FALHOU';
      resultados.step7.erro = e.message;
      throw e;
    }

    await electronApp.close();

  } catch (err) {
    console.error('[AUTO-SEGURANÇA] Ocorreu um erro na auditoria de segurança:', err.message);
    
    try {
      const errPath = path.join(__dirname, 'erro_auditoria_login.png');
      await window.screenshot({ path: errPath });
      console.log(`[AUTO-SEGURANÇA] Screenshot do erro salva em: ${errPath}`);
    } catch (e) {}

    await window.waitForTimeout(3000);
    await electronApp.close();
    throw err;
  } finally {
    // Cura de segurança absoluta: Garante que o usuário real do cliente saia do teste perfeitamente desbloqueado de qualquer forma!
    await resetarStatusUsuario(TEST_USER);
  }
});
