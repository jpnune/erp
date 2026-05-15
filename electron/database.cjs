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
  const isDev = process.env.VITE_DEV_SERVER_URL !== undefined
  if (isDev) {
    // Pasta /data na raiz do projeto — persiste os dados entre reinicializações do dev server
    const devDataDir = path.join(__dirname, '..', 'data')
    if (!fs.existsSync(devDataDir)) {
      fs.mkdirSync(devDataDir, { recursive: true })
    }
    return path.join(devDataDir, 'lollipop-dev.db')
  }
  // Produção: usa a pasta de dados do usuário do sistema operacional
  const userDataPath = app.getPath('userData')
  return path.join(userDataPath, 'lollipop.db')
}

// ─── Inicialização ───────────────────────────────────────────────────────────

function inicializar() {
  const dbPath = getCaminhoDb()
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  criarTabelas()
  criarUsuarioAdminPadrao()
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
      login TEXT UNIQUE NOT NULL,
      senha_hash TEXT NOT NULL,
      perfil TEXT NOT NULL CHECK(perfil IN ('admin','gerente','caixa','estoquista')),
      ativo INTEGER DEFAULT 1,
      tentativas_falhas INTEGER DEFAULT 0,
      bloqueado_ate TEXT,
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
      condicoes_pagamento TEXT,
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
  `)
}

function criarUsuarioAdminPadrao() {
  const admin = db.prepare('SELECT id FROM usuarios WHERE login = ?').get('admin')
  if (!admin) {
    const hash = bcrypt.hashSync('admin123', 12)
    db.prepare(`
      INSERT INTO usuarios (nome, login, senha_hash, perfil)
      VALUES (?, ?, ?, ?)
    `).run('Administrador', 'admin', hash, 'admin')
    console.log('[DB] Usuário admin criado (senha: admin123)')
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
  const user = db.prepare('SELECT * FROM usuarios WHERE login = ?').get(login)
  if (!user) return { sucesso: false, erro: 'Usuário não encontrado' }
  if (!user.ativo) return { sucesso: false, erro: 'Usuário desativado' }

  // Verifica bloqueio
  if (user.bloqueado_ate) {
    const bloqueadoAte = new Date(user.bloqueado_ate)
    if (bloqueadoAte > new Date()) {
      return { sucesso: false, erro: 'Usuário bloqueado. Tente novamente mais tarde.', bloqueado: true }
    } else {
      db.prepare('UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = ?').run(user.id)
    }
  }

  const senhaCorreta = bcrypt.compareSync(senha, user.senha_hash)
  if (!senhaCorreta) {
    const tentativas = user.tentativas_falhas + 1
    if (tentativas >= 3) {
      const bloqueio = new Date(Date.now() + 15 * 60 * 1000).toISOString()
      db.prepare('UPDATE usuarios SET tentativas_falhas = ?, bloqueado_ate = ? WHERE id = ?').run(tentativas, bloqueio, user.id)
      registrarAudit({ usuario_id: user.id, usuario_nome: user.nome, acao: 'LOGIN_BLOQUEADO', modulo: 'Auth', descricao: `Bloqueado após ${tentativas} tentativas` })
      return { sucesso: false, erro: 'Usuário bloqueado por 15 minutos após 3 tentativas.', bloqueado: true }
    }
    db.prepare('UPDATE usuarios SET tentativas_falhas = ? WHERE id = ?').run(tentativas, user.id)
    registrarAudit({ usuario_id: user.id, usuario_nome: user.nome, acao: 'LOGIN_FALHA', modulo: 'Auth', descricao: `Tentativa ${tentativas}/3` })
    return { sucesso: false, erro: `Senha incorreta. Tentativa ${tentativas}/3.` }
  }

  // Login bem-sucedido
  db.prepare('UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = ?').run(user.id)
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
  return db.prepare('SELECT id, nome, login, perfil, ativo, criado_em, atualizado_em FROM usuarios ORDER BY nome').all()
}

function criarUsuario({ nome, login, senha, perfil }) {
  try {
    const hash = bcrypt.hashSync(senha, 12)
    const result = db.prepare('INSERT INTO usuarios (nome, login, senha_hash, perfil) VALUES (?, ?, ?, ?)').run(nome, login, hash, perfil)
    return { sucesso: true, id: result.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'Login já existe' }
    return { sucesso: false, erro: err.message }
  }
}

function atualizarUsuario(id, { nome, login, perfil }) {
  try {
    db.prepare('UPDATE usuarios SET nome = ?, login = ?, perfil = ?, atualizado_em = datetime("now","localtime") WHERE id = ?').run(nome, login, perfil, id)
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
  db.prepare('UPDATE usuarios SET senha_hash = ?, atualizado_em = datetime("now","localtime") WHERE id = ?').run(hash, id)
  return { sucesso: true }
}

function deletarUsuario(id) {
  try {
    const user = db.prepare('SELECT login FROM usuarios WHERE id = ?').get(id)
    if (user && user.login === 'admin') {
      return { sucesso: false, erro: 'O administrador principal não pode ser deletado.' }
    }
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(id)
    return { sucesso: true }
  } catch (err) {
    if (err.message.includes('FOREIGN KEY')) {
      return { sucesso: false, erro: 'Usuário possui registros no sistema (vendas, aberturas de caixa, etc) e não pode ser excluído.' }
    }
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
  listarUsuarios, criarUsuario, atualizarUsuario, alterarStatusUsuario, redefinirSenha, deletarUsuario,
}

// Carrega o restante das funções do arquivo de handlers
const handlers = require('./db-handlers.cjs')
Object.assign(module.exports, handlers)
