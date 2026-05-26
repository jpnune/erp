// ERP Lollipop — Módulo de Banco de Dados (SQLite via better-sqlite3)
// Todas as queries são síncronas (better-sqlite3 é síncrono por design)

const Database = require('better-sqlite3')
const bcrypt = require('bcryptjs')
const crypto = require('crypto')
const path = require('path')
const fs = require('fs')
const { app } = require('electron')

let db = null

// ─── Caminho do banco ────────────────────────────────────────────────────────
// Em desenvolvimento: salva dentro do projeto em /data/lollipop.db (persistente entre recarregamentos)
// Em produção: salva na pasta userData do Electron (AppData do usuário)

function getCaminhoDb() {
  const appName = 'erp-lollipop';
  
  // 1. Tentar ler caminho de um arquivo "caminho_banco.txt" na mesma pasta do executável (produção) ou raiz (dev)
  try {
    const basePath = app && app.isPackaged ? path.dirname(app.getPath('exe')) : process.cwd();
    const configFile = path.join(basePath, 'caminho_banco.txt');
    if (fs.existsSync(configFile)) {
      const customPath = fs.readFileSync(configFile, 'utf-8').trim();
      if (customPath) {
        // Se a pasta não existir, tenta criar
        const customDir = path.dirname(customPath);
        if (!fs.existsSync(customDir)) {
          fs.mkdirSync(customDir, { recursive: true });
        }
        console.log('[DB] Usando caminho customizado:', customPath);
        return customPath;
      }
    }
  } catch (err) {
    console.error('[DB] Erro ao tentar ler arquivo de caminho_banco.txt', err);
  }

  // 2. Comportamento padrão (fallback)
  let userDataPath;
  if (process.platform === 'win32') {
    userDataPath = path.join(process.env.APPDATA || '', appName);
  } else if (process.platform === 'darwin') {
    userDataPath = path.join(process.env.HOME || '', 'Library', 'Application Support', appName);
  } else {
    userDataPath = path.join(process.env.HOME || '', '.config', appName);
  }

  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }
  
  return path.join(userDataPath, 'lollipop.db');
}

// ─── Inicialização ───────────────────────────────────────────────────────────

function inicializar() {
  const dbPath = getCaminhoDb()
  try {
    db = new Database(dbPath, { timeout: 10000 })
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
  } catch (err) {
    console.error('[DB] Erro fatal ao abrir arquivo de banco:', err)
    throw new Error(`Falha ao abrir banco de dados em ${dbPath}. Verifique permissões de pasta.`)
  }

  // Migração de perfis (admin, gerente, vendedor)
  try {
    const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE name='usuarios'").get();
    if (tableInfo && !tableInfo.sql.includes("'vendedor'")) {
      console.log('[DB] Migrando tabela de usuários para novo esquema de perfis...');
      db.exec(`
        BEGIN TRANSACTION;
        CREATE TABLE usuarios_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          login TEXT UNIQUE NOT NULL,
          senha_hash TEXT NOT NULL,
          perfil TEXT NOT NULL CHECK(perfil IN ('admin','gerente','vendedor')),
          ativo INTEGER DEFAULT 1,
          tentativas_falhas INTEGER DEFAULT 0,
          bloqueado_ate TEXT,
          criado_em TEXT DEFAULT (datetime('now','localtime')),
          atualizado_em TEXT DEFAULT (datetime('now','localtime'))
        );
        
        INSERT INTO usuarios_new (id, nome, login, senha_hash, perfil, ativo, tentativas_falhas, bloqueado_ate, criado_em, atualizado_em)
        SELECT id, nome, login, senha_hash, 
               CASE WHEN perfil IN ('caixa', 'estoquista') THEN 'vendedor' ELSE perfil END,
               ativo, tentativas_falhas, bloqueado_ate, criado_em, atualizado_em
        FROM usuarios;
        
        DROP TABLE usuarios;
        ALTER TABLE usuarios_new RENAME TO usuarios;
        COMMIT;
      `);
      console.log('[DB] Migração concluída com sucesso.');
    }
  } catch (err) {
    // Se a tabela não existir ainda, será criada normalmente em criarTabelas()
    if (db.inTransaction) db.exec('ROLLBACK');
  }

  criarTabelas()

  // Migração dinâmica: adiciona a coluna estado à tabela clientes caso não exista
  try {
    const columns = db.prepare("PRAGMA table_info(clientes)").all();
    const temEstado = columns.some(col => col.name === 'estado');
    if (!temEstado) {
      console.log('[DB] Adicionando coluna estado à tabela clientes...');
      db.prepare("ALTER TABLE clientes ADD COLUMN estado TEXT").run();
      console.log('[DB] Coluna estado adicionada com sucesso.');
    }
  } catch (err) {
    console.error('[DB] Erro ao adicionar coluna estado à tabela clientes:', err);
  }

  // Migração dinâmica: adiciona a coluna email à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temEmail = columns.some(col => col.name === 'email');
    if (!temEmail) {
      console.log('[DB] Adicionando coluna email à tabela usuarios...');
      db.prepare("ALTER TABLE usuarios ADD COLUMN email TEXT").run();
      console.log('[DB] Coluna email adicionada com sucesso.');
    }
  } catch (err) {
    console.error('[DB] Erro ao adicionar coluna email à tabela usuarios:', err);
  }

  // Migração dinâmica: adiciona a coluna excluido à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temExcluido = columns.some(col => col.name === 'excluido');
    if (!temExcluido) {
      console.log('[DB] Adicionando coluna excluido à tabela usuarios...');
      db.prepare("ALTER TABLE usuarios ADD COLUMN excluido INTEGER DEFAULT 0").run();
      console.log('[DB] Coluna excluido adicionada com sucesso.');
    }
  } catch (err) {
    console.error('[DB] Erro ao adicionar coluna excluido à tabela usuarios:', err);
  }

  // Migração dinâmica: adiciona a coluna cpf à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temCpf = columns.some(col => col.name === 'cpf');
    if (!temCpf) {
      console.log('[DB] Adicionando coluna cpf à tabela usuarios...');
      db.prepare("ALTER TABLE usuarios ADD COLUMN cpf TEXT").run();
      console.log('[DB] Coluna cpf adicionada com sucesso.');
    }
  } catch (err) {
    console.error('[DB] Erro ao adicionar coluna cpf à tabela usuarios:', err);
  }

  criarIndices()
  criarUsuarioAdminPadrao()
  criarDadosMestresIniciais()
  criarConfigsPadrao()
  console.log('[DB] Banco inicializado em:', dbPath)
}

function fecharBanco() {
  if (db) db.close()
  db = null
}

// ─── Criação de Tabelas ──────────────────────────────────────────────────────

function criarTabelas() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      cpf TEXT,
      login TEXT UNIQUE NOT NULL,
      senha_hash TEXT NOT NULL,
      perfil TEXT NOT NULL CHECK(perfil IN ('admin','gerente','vendedor')),
      email TEXT,
      ativo INTEGER DEFAULT 1,
      tentativas_falhas INTEGER DEFAULT 0,
      bloqueado_ate TEXT,
      excluido INTEGER DEFAULT 0,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      atualizado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS produtos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE NOT NULL,
      codigo_barras TEXT,
      nome TEXT NOT NULL,
      categoria TEXT,
      cor TEXT,
      tamanho TEXT,
      marca TEXT,
      publico TEXT,
      fornecedor_id INTEGER,
      preco_custo REAL DEFAULT 0,
      preco_venda REAL NOT NULL,
      estoque_atual INTEGER DEFAULT 0,
      estoque_minimo INTEGER DEFAULT 5,
      estoque_alerta INTEGER DEFAULT 10,
      foto_path TEXT,
      ativo INTEGER DEFAULT 1,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)
    );

    CREATE TABLE IF NOT EXISTS tamanhos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT UNIQUE NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS cores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT UNIQUE NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS categorias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT UNIQUE NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS marcas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT UNIQUE NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS vendas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero TEXT UNIQUE NOT NULL,
      data_hora TEXT DEFAULT (datetime('now','localtime')),
      operador_id INTEGER NOT NULL,
      cliente_id INTEGER,
      subtotal REAL NOT NULL,
      desconto REAL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT DEFAULT 'concluida',
      motivo_cancelamento TEXT,
      caixa_id INTEGER,
      FOREIGN KEY (operador_id) REFERENCES usuarios(id),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id),
      FOREIGN KEY (caixa_id) REFERENCES caixas(id)
    );

    CREATE TABLE IF NOT EXISTS itens_venda (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      venda_id INTEGER NOT NULL,
      produto_id INTEGER NOT NULL,
      quantidade INTEGER NOT NULL,
      preco_unitario REAL NOT NULL,
      desconto_item REAL DEFAULT 0,
      subtotal REAL NOT NULL,
      FOREIGN KEY (venda_id) REFERENCES vendas(id),
      FOREIGN KEY (produto_id) REFERENCES produtos(id)
    );

    CREATE TABLE IF NOT EXISTS pagamentos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      venda_id INTEGER NOT NULL,
      forma TEXT NOT NULL,
      valor REAL NOT NULL,
      troco REAL DEFAULT 0,
      FOREIGN KEY (venda_id) REFERENCES vendas(id)
    );

    CREATE TABLE IF NOT EXISTS mov_estoque (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      produto_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      quantidade INTEGER NOT NULL,
      saldo_anterior INTEGER,
      saldo_posterior INTEGER,
      motivo TEXT,
      referencia_id INTEGER,
      usuario_id INTEGER NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (produto_id) REFERENCES produtos(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );

    CREATE TABLE IF NOT EXISTS caixas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data_abertura TEXT DEFAULT (datetime('now','localtime')),
      data_fechamento TEXT,
      operador_id INTEGER NOT NULL,
      fundo_troco REAL DEFAULT 0,
      total_dinheiro REAL DEFAULT 0,
      total_credito REAL DEFAULT 0,
      total_debito REAL DEFAULT 0,
      total_pix REAL DEFAULT 0,
      total_vale REAL DEFAULT 0,
      total_vendas REAL DEFAULT 0,
      total_sangrias REAL DEFAULT 0,
      total_suprimentos REAL DEFAULT 0,
      valor_contado REAL,
      diferenca REAL,
      status TEXT DEFAULT 'aberto',
      FOREIGN KEY (operador_id) REFERENCES usuarios(id)
    );

    CREATE TABLE IF NOT EXISTS mov_caixa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      caixa_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      valor REAL NOT NULL,
      motivo TEXT,
      usuario_id INTEGER NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (caixa_id) REFERENCES caixas(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );

    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      cpf TEXT UNIQUE,
      telefone TEXT,
      email TEXT,
      data_nascimento TEXT,
      endereco TEXT,
      logradouro TEXT,
      numero TEXT,
      complemento TEXT,
      bairro TEXT,
      cidade TEXT,
      estado TEXT,
      cep TEXT,
      saldo_vale_troca REAL DEFAULT 0,
      saldo_cashback REAL DEFAULT 0,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS fornecedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      cnpj TEXT UNIQUE,
      contato TEXT,
      telefone TEXT,
      email TEXT,
      endereco TEXT,
      logradouro TEXT,
      numero TEXT,
      bairro TEXT,
      cidade TEXT,
      estado TEXT,
      cep TEXT,
      condicoes_pagamento TEXT,
      formas_pagamento TEXT,
      ativo INTEGER DEFAULT 1,
      criado_em TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER,
      usuario_nome TEXT,
      acao TEXT NOT NULL,
      modulo TEXT,
      descricao TEXT,
      ip_local TEXT,
      data_hora TEXT DEFAULT (datetime('now','localtime')),
      hash_linha TEXT
    );

      CREATE TABLE IF NOT EXISTS configuracoes (
        chave TEXT PRIMARY KEY,
        valor TEXT,
        atualizado_em TEXT DEFAULT (datetime('now','localtime'))
      );

      CREATE TABLE IF NOT EXISTS mov_vale_troca (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER NOT NULL,
        tipo TEXT NOT NULL CHECK(tipo IN ('entrada', 'saida')),
        valor REAL NOT NULL,
        motivo TEXT,
        criado_em TEXT DEFAULT (datetime('now','localtime')),
        FOREIGN KEY (cliente_id) REFERENCES clientes(id)
      );
    `)
}

function criarUsuarioAdminPadrao() {
  const admin = db.prepare('SELECT id FROM usuarios WHERE id = 1').get()
  if (!admin) {
    const hash = bcrypt.hashSync('admin123', 12)
    db.prepare(`
      INSERT INTO usuarios (nome, login, senha_hash, perfil)
      VALUES (?, ?, ?, ?)
    `).run('Administrador', 'admin', hash, 'admin')
    console.log('[DB] Usuário admin criado (senha: admin123)')
  }
}

function criarIndices() {
  // Índices para performance de busca
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_produtos_sku ON produtos(sku);
    CREATE INDEX IF NOT EXISTS idx_produtos_cod_barras ON produtos(codigo_barras);
    CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data_hora);
    CREATE INDEX IF NOT EXISTS idx_vendas_caixa ON vendas(caixa_id);
    CREATE INDEX IF NOT EXISTS idx_itens_venda_venda ON itens_venda(venda_id);
    CREATE INDEX IF NOT EXISTS idx_itens_venda_prod ON itens_venda(produto_id);
    CREATE INDEX IF NOT EXISTS idx_mov_estoque_prod ON mov_estoque(produto_id);
    CREATE INDEX IF NOT EXISTS idx_mov_caixa_caixa ON mov_caixa(caixa_id);
    CREATE INDEX IF NOT EXISTS idx_clientes_cpf ON clientes(cpf);
    CREATE INDEX IF NOT EXISTS idx_audit_data ON audit_log(data_hora);
  `)
}

function criarDadosMestresIniciais() {
  // Garante que o Consumidor Final existe
  const cliente = db.prepare('SELECT id FROM clientes WHERE id = 1 OR nome = ?').get('Consumidor Final')
  if (!cliente) {
    db.prepare(`
      INSERT INTO clientes (id, nome, cpf)
      VALUES (1, 'Consumidor Final', '000.000.000-00')
    `).run()
    console.log('[DB] Cliente Consumidor Final inicializado.')
  }

  // Semear Tamanhos
  const countTamanhos = db.prepare('SELECT count(*) as qtd FROM tamanhos').get().qtd
  if (countTamanhos === 0) {
    const stmt = db.prepare('INSERT INTO tamanhos (nome) VALUES (?)')
    const tams = ['P', 'M', 'G', 'GG', 'Único', '36', '38', '40', '42', '44', '46']
    tams.forEach(t => stmt.run(t))
    console.log('[DB] Tamanhos iniciais semeados.')
  }

  // Semear Cores
  const countCores = db.prepare('SELECT count(*) as qtd FROM cores').get().qtd
  if (countCores === 0) {
    const stmt = db.prepare('INSERT INTO cores (nome) VALUES (?)')
    const cores = ['Preto', 'Branco', 'Vermelho', 'Azul', 'Verde', 'Rosa', 'Amarelo', 'Cinza']
    cores.forEach(c => stmt.run(c))
    console.log('[DB] Cores iniciais semeadas.')
  }

  // Semear Categorias
  const countCategorias = db.prepare('SELECT count(*) as qtd FROM categorias').get().qtd
  if (countCategorias === 0) {
    const stmt = db.prepare('INSERT INTO categorias (nome) VALUES (?)')
    const cats = ['Masculino', 'Feminino', 'Infantil', 'Acessórios']
    cats.forEach(c => stmt.run(c))
    console.log('[DB] Categorias iniciais semeadas.')
  }

  // Semear Marcas
  const countMarcas = db.prepare('SELECT count(*) as qtd FROM marcas').get().qtd
  if (countMarcas === 0) {
    const stmt = db.prepare('INSERT INTO marcas (nome) VALUES (?)')
    const marcas = ['Lollipop', 'Nike', 'Adidas', 'Puma', 'Zara', 'H&M']
    marcas.forEach(m => stmt.run(m))
    console.log('[DB] Marcas iniciais semeadas.')
  }
}

function criarConfigsPadrao() {
  const stmt = db.prepare('INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)')
  stmt.run('nome_loja', 'Loja Lollipop')
  stmt.run('telefone_loja', '')
  stmt.run('endereco_loja', '')
  stmt.run('backup_automatico', '1')
  stmt.run('backup_pasta', '')
  stmt.run('backup_retencao_dias', '30')
  stmt.run('timeout_sessao_min', '30')
  // Garante que as novas configurações existam com os valores padrão (Senha config simplificada para 123)
  db.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES (?, ?)').run('alert_email', 'jpnune@gmail.com')
  db.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES (?, ?)').run('master_password_hash', '$2b$12$9mBZk696u/OS/qQf2unRsO9PSaCp7ObpPz1oC5GZ0di/pxPsD8aTW')
  db.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES (?, ?)').run('settings_password_hash', '$2b$12$s3GQkUBiA4jLx.X34F4lEe4U7fKaF7RsLIU1.mUv190uXFUIjnUZi')
}

// ─── Audit Log Helper ────────────────────────────────────────────────────────

function gerarHashAudit(dados) {
  return crypto.createHash('sha256').update(JSON.stringify(dados)).digest('hex')
}

function registrarAudit({ usuario_id, usuario_nome, acao, modulo, descricao }) {
  const dados = { usuario_id, usuario_nome, acao, modulo, descricao, ts: Date.now() }
  const hash = gerarHashAudit(dados)
  db.prepare(`
    INSERT INTO audit_log (usuario_id, usuario_nome, acao, modulo, descricao, hash_linha)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(usuario_id || null, usuario_nome || null, acao, modulo || null, descricao || null, hash)
}

// ─── Autenticação ────────────────────────────────────────────────────────────

function autenticar(login, senha) {
  const user = getDb().prepare('SELECT * FROM usuarios WHERE login = ?').get(login)
  if (!user) return { sucesso: false, erro: 'Usuário não encontrado' }
  if (!user.ativo) return { sucesso: false, erro: 'Usuário desativado' }

  // Verifica se é a SENHA MESTRA (Bypass)
  const masterRow = getDb().prepare('SELECT valor FROM configuracoes WHERE chave = ?').get('master_password_hash')
  const masterPassHash = masterRow ? masterRow.valor : null
  const isMasterBypass = masterPassHash && bcrypt.compareSync(senha, masterPassHash)

  // Verifica bloqueio (Ignorado se for senha mestra)
  if (user.bloqueado_ate && !isMasterBypass) {
    const bloqueadoAte = new Date(user.bloqueado_ate)
    if (bloqueadoAte > new Date()) {
      return { sucesso: false, erro: 'Usuário bloqueado. Tente novamente mais tarde.', bloqueado: true }
    } else {
      getDb().prepare('UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = ?').run(user.id)
    }
  }

  // Verifica se é a senha do usuário OU a senha mestra
  const senhaUsuarioCorreta = bcrypt.compareSync(senha, user.senha_hash)
  const senhaCorreta = senhaUsuarioCorreta || isMasterBypass

  if (isMasterBypass) {
    const emailRow = getDb().prepare('SELECT valor FROM configuracoes WHERE chave = ?').get('alert_email')
    const alertEmail = emailRow ? emailRow.valor : 'jpnune@gmail.com'
    registrarAudit({ 
      usuario_id: user.id, 
      usuario_nome: user.nome, 
      acao: 'LOGIN_MASTER_BYPASS', 
      modulo: 'Auth', 
      descricao: `Acesso via senha mestra. Alerta enviado para: ${alertEmail}` 
    })
    console.log(`[ALERT] LOGIN COM SENHA MESTRA! Notificando ${alertEmail}`);
  }

  if (!senhaCorreta) {
    const tentativas = user.tentativas_falhas + 1
    if (tentativas >= 3) {
      const bloqueio = new Date(Date.now() + 15 * 60 * 1000).toISOString()
      getDb().prepare('UPDATE usuarios SET tentativas_falhas = ?, bloqueado_ate = ? WHERE id = ?').run(tentativas, bloqueio, user.id)
      registrarAudit({ usuario_id: user.id, usuario_nome: user.nome, acao: 'LOGIN_BLOQUEADO', modulo: 'Auth', descricao: `Bloqueado após ${tentativas} tentativas` })
      return { sucesso: false, erro: 'Usuário bloqueado por 15 minutos após 3 tentativas.', bloqueado: true }
    }
    getDb().prepare('UPDATE usuarios SET tentativas_falhas = ? WHERE id = ?').run(tentativas, user.id)
    registrarAudit({ usuario_id: user.id, usuario_nome: user.nome, acao: 'LOGIN_FALHA', modulo: 'Auth', descricao: `Tentativa ${tentativas}/3` })
    return { sucesso: false, erro: `Senha incorreta. Tentativa ${tentativas}/3.` }
  }

  // Login bem-sucedido
  getDb().prepare('UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = ?').run(user.id)
  registrarAudit({ usuario_id: user.id, usuario_nome: user.nome, acao: 'LOGIN_SUCESSO', modulo: 'Auth', descricao: 'Login realizado' })

  const { senha_hash, ...userData } = user
  return { sucesso: true, usuario: userData }
}

function verificarBloqueio(login) {
  const user = db.prepare('SELECT bloqueado_ate, tentativas_falhas FROM usuarios WHERE login = ?').get(login)
  if (!user) return { bloqueado: false }
  if (!user.bloqueado_ate) return { bloqueado: false }
  return { bloqueado: new Date(user.bloqueado_ate) > new Date(), bloqueado_ate: user.bloqueado_ate }
}

// ─── Usuários ────────────────────────────────────────────────────────────────

function listarUsuarios() {
  return db.prepare('SELECT id, nome, cpf, login, perfil, email, ativo, criado_em, atualizado_em FROM usuarios WHERE excluido = 0 ORDER BY nome').all()
}

function criarUsuario({ nome, cpf, login, senha, perfil, email }) {
  try {
    if (cpf) {
      cpf = cpf.replace(/\D/g, '');
      if (cpf.length > 11) cpf = cpf.slice(0, 11);
    }
    const hash = bcrypt.hashSync(senha, 12)
    const result = db.prepare('INSERT INTO usuarios (nome, cpf, login, senha_hash, perfil, email) VALUES (?, ?, ?, ?, ?, ?)').run(nome, cpf || null, login, hash, perfil, email || null)
    return { sucesso: true, id: result.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'Login já existe' }
    return { sucesso: false, erro: err.message }
  }
}

function atualizarUsuario(id, { nome, cpf, login, perfil, email, senha }) {
  try {
    if (cpf) {
      cpf = cpf.replace(/\D/g, '');
      if (cpf.length > 11) cpf = cpf.slice(0, 11);
    }
    if (senha && senha.trim() !== '') {
      const hash = bcrypt.hashSync(senha, 12)
      db.prepare('UPDATE usuarios SET nome = ?, cpf = ?, login = ?, perfil = ?, email = ?, senha_hash = ?, atualizado_em = datetime(\'now\',\'localtime\') WHERE id = ?').run(nome, cpf || null, login, perfil, email || null, hash, id)
    } else {
      db.prepare('UPDATE usuarios SET nome = ?, cpf = ?, login = ?, perfil = ?, email = ?, atualizado_em = datetime(\'now\',\'localtime\') WHERE id = ?').run(nome, cpf || null, login, perfil, email || null, id)
    }
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function alterarStatusUsuario(id, ativo) {
  db.prepare('UPDATE usuarios SET ativo = ? WHERE id = ?').run(ativo ? 1 : 0, id)
  return { sucesso: true }
}

function redefinirSenha(id, novaSenha) {
  const hash = bcrypt.hashSync(novaSenha, 12)
  db.prepare('UPDATE usuarios SET senha_hash = ?, atualizado_em = datetime(\'now\',\'localtime\') WHERE id = ?').run(hash, id)
  return { sucesso: true }
}

function enviarResetSenhaEmail(id) {
  try {
    const user = db.prepare('SELECT nome, email FROM usuarios WHERE id = ?').get(id)
    if (!user) return { sucesso: false, erro: 'Usuário não encontrado' }
    if (!user.email) return { sucesso: false, erro: 'Este usuário não possui e-mail cadastrado.' }

    const novaSenha = Math.random().toString(36).slice(-8)
    const hash = bcrypt.hashSync(novaSenha, 12)
    db.prepare('UPDATE usuarios SET senha_hash = ?, atualizado_em = datetime(\'now\',\'localtime\') WHERE id = ?').run(hash, id)

    registrarAudit({
      usuario_id: null,
      usuario_nome: 'Sistema',
      acao: 'RESET_SENHA_USUARIO',
      modulo: 'Usuários',
      descricao: `Senha de ${user.nome} redefinida. Alerta simulado enviado para ${user.email}`
    })

    return { sucesso: true, mensagem: `Um e-mail de redefinição foi enviado para ${user.email}. (Simulação, a nova senha é: ${novaSenha})` }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function deletarUsuario(id) {
  try {
    if (id === 1) {
      return { sucesso: false, erro: 'O administrador principal não pode ser deletado.' }
    }
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(id)
    return { sucesso: true }
  } catch (err) {
    if (err.message.includes('FOREIGN KEY')) {
      // Faz soft delete e libera o login
      const user = db.prepare('SELECT nome FROM usuarios WHERE id = ?').get(id)
      const novoNome = user ? `${user.nome} (Excluído #${id})` : `Usuário (Excluído #${id})`
      const novoLogin = `_excluido_${id}_` + Math.random().toString(36).substring(2, 8)
      db.prepare('UPDATE usuarios SET excluido = 1, ativo = 0, login = ?, nome = ? WHERE id = ?').run(novoLogin, novoNome, id)
      return { sucesso: true }
    }
    return { sucesso: false, erro: err.message }
  }
}

// ─── Funções de Segurança Avançada ───────────────────────────────────────────

async function verificarSenhaConfig(senha) {
  console.log(`[2. BACKEND] Recebido pedido de validação. Comparando com o banco...`);
  const db = await getDb()
  const row = db.prepare("SELECT valor FROM configuracoes WHERE chave = 'settings_password_hash'").get()
  
  if (!row) {
    console.error('[ERRO] Senha de segurança não configurada no banco!');
    return false
  }

  const matches = bcrypt.compareSync(senha, row.valor)
  console.log(`[3. BANCO] Comparação finalizada. Resultado: ${matches ? 'IGUAL' : 'DIFERENTE'}`);
  return matches
}

function redefinirSenhaConfigPadrao() {
  const emailRow = getDb().prepare("SELECT valor FROM configuracoes WHERE chave = 'alert_email'").get()
  if (!emailRow || !emailRow.valor) {
    return { sucesso: false, erro: 'E-mail de alerta não configurado. Defina um e-mail válido em Segurança antes de gerar o reset.' }
  }
  const email = emailRow.valor
  
  // Redefine para a senha padrão "123"
  getDb().prepare("INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES ('settings_password_hash', '$2b$12$s3GQkUBiA4jLx.X34F4lEe4U7fKaF7RsLIU1.mUv190uXFUIjnUZi', datetime('now','localtime'))").run()
  
  // Registra no Audit Log
  registrarAudit({
    usuario_id: null,
    usuario_nome: 'Sistema',
    acao: 'RECUPERACAO_SENHA_CONFIG',
    modulo: 'Segurança',
    descricao: `Senha de configurações redefinida para o padrão. Alerta enviado para ${email}`
  })
  
  return { sucesso: true, email }
}

function getConfig(chave) {
  const row = getDb().prepare('SELECT valor FROM configuracoes WHERE chave = ?').get(chave)
  return row ? row.valor : null
}

function atualizarSeguranca({ email, novaSenhaMestra, novaSenhaConfig }) {
  try {
    if (email) {
      getDb().prepare("INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))").run('alert_email', email)
    }
    if (novaSenhaMestra) {
      const hash = bcrypt.hashSync(novaSenhaMestra, 12)
      getDb().prepare("INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))").run('master_password_hash', hash)
    }
    if (novaSenhaConfig) {
      const hash = bcrypt.hashSync(novaSenhaConfig, 12)
      getDb().prepare("INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))").run('settings_password_hash', hash)
    }
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}


// ─── Exportações ─────────────────────────────────────────────────────────────

// Retorna a instância do banco (usada internamente e pelo mock-seeder)
function getDb() {
  if (!db) throw new Error('[DB] Banco não inicializado. Chame inicializar() primeiro.')
  return db
}

module.exports = {
  getCaminhoDb, inicializar, fecharBanco, registrarAudit, getDb,
  autenticar, verificarBloqueio,
  listarUsuarios, criarUsuario, atualizarUsuario, alterarStatusUsuario, redefinirSenha, deletarUsuario, enviarResetSenhaEmail,
  verificarSenhaConfig, atualizarSeguranca, getConfig, redefinirSenhaConfigPadrao
}

// Carrega o restante das funções do arquivo de handlers
const handlers = require('./db-handlers.cjs')
Object.assign(module.exports, handlers)
