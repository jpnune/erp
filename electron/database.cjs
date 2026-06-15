// ERP Lollipop — Módulo de Banco de Dados (SQLite via better-sqlite3)
// Todas as queries são síncronas (better-sqlite3 é síncrono por design)

const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const { app } = require("electron");
const nodemailer = require("nodemailer");
require("dotenv").config();

let db = null;

// ─── Caminho do banco ────────────────────────────────────────────────────────
// Em desenvolvimento: salva dentro do projeto em /data/lollipop.db (persistente entre recarregamentos)
// Em produção: salva na pasta userData do Electron (AppData do usuário)

function getCaminhoDb() {
  const appName = "erp-lollipop";

  // 1. Tentar ler caminho de um arquivo "caminho_banco.txt" na mesma pasta do executável (produção) ou raiz (dev)
  try {
    const basePath =
      app && app.isPackaged ? path.dirname(app.getPath("exe")) : process.cwd();
    const configFile = path.join(basePath, "caminho_banco.txt");
    if (fs.existsSync(configFile)) {
      const customPath = fs.readFileSync(configFile, "utf-8").trim();
      if (customPath) {
        // Se a pasta não existir, tenta criar
        const customDir = path.dirname(customPath);
        if (!fs.existsSync(customDir)) {
          fs.mkdirSync(customDir, { recursive: true });
        }
        console.log("[DB] Usando caminho customizado:", customPath);
        return customPath;
      }
    }
  } catch (err) {
    console.error("[DB] Erro ao tentar ler arquivo de caminho_banco.txt", err);
  }

  // 2. Comportamento padrão (fallback)
  let userDataPath;
  if (process.platform === "win32") {
    userDataPath = path.join(process.env.APPDATA || "", appName);
  } else if (process.platform === "darwin") {
    userDataPath = path.join(
      process.env.HOME || "",
      "Library",
      "Application Support",
      appName,
    );
  } else {
    userDataPath = path.join(process.env.HOME || "", ".config", appName);
  }

  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }

  return path.join(userDataPath, "lollipop.db");
}

// ─── Inicialização ───────────────────────────────────────────────────────────

function inicializar() {
  const dbPath = getCaminhoDb();
  try {
    db = new Database(dbPath, { timeout: 10000 });
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
  } catch (err) {
    console.error("[DB] Erro fatal ao abrir arquivo de banco:", err);
    throw new Error(
      `Falha ao abrir banco de dados em ${dbPath}. Verifique permissões de pasta.`,
    );
  }

  // Migração de perfis (admin, gerente, vendedor)
  try {
    const tableInfo = db
      .prepare("SELECT sql FROM sqlite_master WHERE name='usuarios'")
      .get();
    if (tableInfo && !tableInfo.sql.includes("'vendedor'")) {
      console.log(
        "[DB] Migrando tabela de usuários para novo esquema de perfis...",
      );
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
      console.log("[DB] Migração concluída com sucesso.");
    }
  } catch (err) {
    // Se a tabela não existir ainda, será criada normalmente em criarTabelas()
    if (db.inTransaction) db.exec("ROLLBACK");
  }

  // Migração dinâmica das tabelas transacionais para chaves primárias UUID
  try {
    const tableInfo = db
      .prepare("SELECT sql FROM sqlite_master WHERE name='vendas'")
      .get();
    if (
      tableInfo &&
      tableInfo.sql.includes("INTEGER PRIMARY KEY AUTOINCREMENT")
    ) {
      console.log(
        "[DB] Migrando banco de dados local para novo esquema de UUIDs...",
      );
      db.exec(`
        BEGIN TRANSACTION;
        DROP TABLE IF EXISTS audit_log;
        DROP TABLE IF EXISTS mov_vale_troca;
        DROP TABLE IF EXISTS pagamentos;
        DROP TABLE IF EXISTS itens_venda;
        DROP TABLE IF EXISTS vendas;
        DROP TABLE IF EXISTS mov_caixa;
        DROP TABLE IF EXISTS caixas;
        DROP TABLE IF EXISTS mov_estoque;
        COMMIT;
      `);
      console.log(
        "[DB] Tabelas transacionais antigas deletadas com sucesso para recriação com UUID.",
      );
    }
  } catch (err) {
    if (db.inTransaction) db.exec("ROLLBACK");
    console.error(
      "[DB] Falha crítica ao verificar/migrar tabelas locais para UUID:",
      err,
    );
  }

  criarTabelas();

  // Migração dinâmica: adiciona a coluna estado à tabela clientes caso não exista
  try {
    const columns = db.prepare("PRAGMA table_info(clientes)").all();
    const temEstado = columns.some((col) => col.name === "estado");
    if (!temEstado) {
      console.log("[DB] Adicionando coluna estado à tabela clientes...");
      db.prepare("ALTER TABLE clientes ADD COLUMN estado TEXT").run();
      console.log("[DB] Coluna estado adicionada com sucesso.");
    }
  } catch (err) {
    console.error(
      "[DB] Erro ao adicionar coluna estado à tabela clientes:",
      err,
    );
  }

  // Migração dinâmica: adiciona a coluna email à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temEmail = columns.some((col) => col.name === "email");
    if (!temEmail) {
      console.log("[DB] Adicionando coluna email à tabela usuarios...");
      db.prepare("ALTER TABLE usuarios ADD COLUMN email TEXT").run();
      console.log("[DB] Coluna email adicionada com sucesso.");
    }
  } catch (err) {
    console.error(
      "[DB] Erro ao adicionar coluna email à tabela usuarios:",
      err,
    );
  }

  // Migração dinâmica: adiciona a coluna excluido à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temExcluido = columns.some((col) => col.name === "excluido");
    if (!temExcluido) {
      console.log("[DB] Adicionando coluna excluido à tabela usuarios...");
      db.prepare(
        "ALTER TABLE usuarios ADD COLUMN excluido INTEGER DEFAULT 0",
      ).run();
      console.log("[DB] Coluna excluido adicionada com sucesso.");
    }
  } catch (err) {
    console.error(
      "[DB] Erro ao adicionar coluna excluido à tabela usuarios:",
      err,
    );
  }

  // Migração dinâmica: adiciona a coluna cpf à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temCpf = columns.some((col) => col.name === "cpf");
    if (!temCpf) {
      console.log("[DB] Adicionando coluna cpf à tabela usuarios...");
      db.prepare("ALTER TABLE usuarios ADD COLUMN cpf TEXT").run();
      console.log("[DB] Coluna cpf adicionada com sucesso.");
    }
  } catch (err) {
    console.error("[DB] Erro ao adicionar coluna cpf à tabela usuarios:", err);
  }

  // Migração dinâmica: adiciona a coluna ultimo_login_online à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temLastOnline = columns.some((col) => col.name === "ultimo_login_online");
    if (!temLastOnline) {
      console.log("[DB] Adicionando coluna ultimo_login_online à tabela usuarios...");
      db.prepare("ALTER TABLE usuarios ADD COLUMN ultimo_login_online TEXT").run();
      console.log("[DB] Coluna ultimo_login_online adicionada com sucesso.");
    }
  } catch (err) {
    console.error("[DB] Erro ao adicionar coluna ultimo_login_online à tabela usuarios:", err);
  }

  // Migração dinâmica: adiciona a coluna senha_offline_hash à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temSenhaOffline = columns.some((col) => col.name === "senha_offline_hash");
    if (!temSenhaOffline) {
      console.log("[DB] Adicionando coluna senha_offline_hash à tabela usuarios...");
      db.prepare("ALTER TABLE usuarios ADD COLUMN senha_offline_hash TEXT").run();
      console.log("[DB] Coluna senha_offline_hash adicionada com sucesso.");
    }
  } catch (err) {
    console.error("[DB] Erro ao adicionar coluna senha_offline_hash à tabela usuarios:", err);
  }

  // Migração dinâmica: adiciona a coluna liberado_offline à tabela usuarios
  try {
    const columns = db.prepare("PRAGMA table_info(usuarios)").all();
    const temLiberadoOffline = columns.some((col) => col.name === "liberado_offline");
    if (!temLiberadoOffline) {
      console.log("[DB] Adicionando coluna liberado_offline à tabela usuarios...");
      db.prepare("ALTER TABLE usuarios ADD COLUMN liberado_offline INTEGER DEFAULT 0").run();
      console.log("[DB] Coluna liberado_offline adicionada com sucesso.");
    }
  } catch (err) {
    console.error("[DB] Erro ao adicionar coluna liberado_offline à tabela usuarios:", err);
  }

  // Migração dinâmica: adiciona a coluna atualizado_em em TODAS as tabelas
  const tabelasParaSincronizar = [
    "usuarios",
    "tamanhos",
    "cores",
    "categorias",
    "marcas",
    "fornecedores",
    "clientes",
    "produtos",
    "caixas",
    "mov_caixa",
    "vendas",
    "itens_venda",
    "pagamentos",
    "mov_estoque",
    "mov_vale_troca",
    "audit_log",
  ];

  for (const tabela of tabelasParaSincronizar) {
    try {
      const columns = db.prepare(`PRAGMA table_info(${tabela})`).all();
      const temAtualizadoEm = columns.some(
        (col) => col.name === "atualizado_em",
      );
      if (!temAtualizadoEm) {
        console.log(
          `[DB] Adicionando coluna atualizado_em à tabela ${tabela}...`,
        );
        db.prepare(`ALTER TABLE ${tabela} ADD COLUMN atualizado_em TEXT`).run();
        db.prepare(
          `UPDATE ${tabela} SET atualizado_em = datetime('now','localtime') WHERE atualizado_em IS NULL`,
        ).run();
        console.log(
          `[DB] Coluna atualizado_em adicionada com sucesso em ${tabela}.`,
        );
      }
    } catch (err) {
      console.error(
        `[DB] Erro ao adicionar coluna atualizado_em à tabela ${tabela}:`,
        err.message,
      );
    }
  }

  criarIndices();
  // criarUsuarioAdminPadrao(); // Desativado para manter apenas os usuários criados manualmente no banco
  criarDadosMestresIniciais();
  criarConfigsPadrao();
  aplicarNodeIdNaSequencia();
  criarTriggersDeSincronizacao();
  autoCorrigirAtributosOrfaos();
  console.log("[DB] Banco inicializado em:", dbPath);
}

function autoCorrigirAtributosOrfaos() {
  console.log(
    "[DB-HEAL] Executando rotina de auto-correção de atributos órfãos...",
  );
  try {
    db.transaction(() => {
      // 1. Categorias órfãs
      const categoriasUsadas = db
        .prepare(
          "SELECT DISTINCT categoria FROM produtos WHERE categoria IS NOT NULL AND categoria != ''",
        )
        .all();
      for (const row of categoriasUsadas) {
        const existe = db
          .prepare("SELECT 1 FROM categorias WHERE nome = ?")
          .get(row.categoria);
        if (!existe) {
          console.log(`[DB-HEAL] Restaurando categoria órfã: ${row.categoria}`);
          db.prepare("INSERT INTO categorias (nome) VALUES (?)").run(
            row.categoria,
          );
        }
      }

      // 2. Marcas órfãs
      const marcasUsadas = db
        .prepare(
          "SELECT DISTINCT marca FROM produtos WHERE marca IS NOT NULL AND marca != ''",
        )
        .all();
      for (const row of marcasUsadas) {
        const existe = db
          .prepare("SELECT 1 FROM marcas WHERE nome = ?")
          .get(row.marca);
        if (!existe) {
          console.log(`[DB-HEAL] Restaurando marca órfã: ${row.marca}`);
          db.prepare("INSERT INTO marcas (nome) VALUES (?)").run(row.marca);
        }
      }

      // 3. Cores órfãs
      const coresUsadas = db
        .prepare(
          "SELECT DISTINCT cor FROM produtos WHERE cor IS NOT NULL AND cor != ''",
        )
        .all();
      for (const row of coresUsadas) {
        const existe = db
          .prepare("SELECT 1 FROM cores WHERE nome = ?")
          .get(row.cor);
        if (!existe) {
          console.log(`[DB-HEAL] Restaurando cor órfã: ${row.cor}`);
          db.prepare("INSERT INTO cores (nome) VALUES (?)").run(row.cor);
        }
      }

      // 4. Tamanhos órfãos
      const tamanhosUsados = db
        .prepare(
          "SELECT DISTINCT tamanho FROM produtos WHERE tamanho IS NOT NULL AND tamanho != ''",
        )
        .all();
      for (const row of tamanhosUsados) {
        const existe = db
          .prepare("SELECT 1 FROM tamanhos WHERE nome = ?")
          .get(row.tamanho);
        if (!existe) {
          console.log(`[DB-HEAL] Restaurando tamanho órfão: ${row.tamanho}`);
          db.prepare("INSERT INTO tamanhos (nome) VALUES (?)").run(row.tamanho);
        }
      }
    })();
    console.log("[DB-HEAL] Auto-correção finalizada com sucesso.");
  } catch (err) {
    console.error("[DB-HEAL] Falha crítica na auto-correção:", err);
  }
}

function fecharBanco() {
  if (db) db.close();
  db = null;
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
      ultimo_login_online TEXT,
      senha_offline_hash TEXT,
      liberado_offline INTEGER DEFAULT 0,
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
      atualizado_em TEXT DEFAULT (datetime('now','localtime')),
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
      id TEXT PRIMARY KEY,
      numero TEXT UNIQUE NOT NULL,
      data_hora TEXT DEFAULT (datetime('now','localtime')),
      operador_id INTEGER NOT NULL,
      cliente_id INTEGER,
      subtotal REAL NOT NULL,
      desconto REAL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT DEFAULT 'concluida',
      motivo_cancelamento TEXT,
      caixa_id TEXT,
      FOREIGN KEY (operador_id) REFERENCES usuarios(id),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id),
      FOREIGN KEY (caixa_id) REFERENCES caixas(id)
    );

    CREATE TABLE IF NOT EXISTS itens_venda (
      id TEXT PRIMARY KEY,
      venda_id TEXT NOT NULL,
      produto_id INTEGER NOT NULL,
      quantidade INTEGER NOT NULL,
      preco_unitario REAL NOT NULL,
      desconto_item REAL DEFAULT 0,
      subtotal REAL NOT NULL,
      FOREIGN KEY (venda_id) REFERENCES vendas(id),
      FOREIGN KEY (produto_id) REFERENCES produtos(id)
    );

    CREATE TABLE IF NOT EXISTS pagamentos (
      id TEXT PRIMARY KEY,
      venda_id TEXT NOT NULL,
      forma TEXT NOT NULL,
      valor REAL NOT NULL,
      troco REAL DEFAULT 0,
      FOREIGN KEY (venda_id) REFERENCES vendas(id)
    );

    CREATE TABLE IF NOT EXISTS mov_estoque (
      id TEXT PRIMARY KEY,
      produto_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      quantidade INTEGER NOT NULL,
      saldo_anterior INTEGER,
      saldo_posterior INTEGER,
      motivo TEXT,
      referencia_id TEXT,
      usuario_id INTEGER NOT NULL,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (produto_id) REFERENCES produtos(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );

    CREATE TABLE IF NOT EXISTS caixas (
      id TEXT PRIMARY KEY,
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
      id TEXT PRIMARY KEY,
      caixa_id TEXT NOT NULL,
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
      id TEXT PRIMARY KEY,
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
      id TEXT PRIMARY KEY,
      cliente_id INTEGER NOT NULL,
      tipo TEXT NOT NULL CHECK(tipo IN ('entrada', 'saida')),
      valor REAL NOT NULL,
      motivo TEXT,
      criado_em TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    );

    CREATE TABLE IF NOT EXISTS offline_dirty_records (
      tabela TEXT NOT NULL,
      registro_id TEXT NOT NULL,
      acao TEXT,
      atualizado_em TEXT DEFAULT (datetime('now','localtime')),
      PRIMARY KEY (tabela, registro_id)
    );
  `);
}

function criarUsuarioAdminPadrao() {
  const admin = db.prepare("SELECT id FROM usuarios WHERE id = 1").get();
  if (!admin) {
    const hash = bcrypt.hashSync("IA*591", 12);
    db.prepare(
      `
      INSERT INTO usuarios (nome, login, senha_hash, perfil)
      VALUES (?, ?, ?, ?)
    `,
    ).run("joao paulo", "joao paulo", hash, "admin");
    console.log("[DB] Usuário admin criado");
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
  `);
}

function criarDadosMestresIniciais() {
  // Garante que o Consumidor Final existe
  const cliente = db
    .prepare("SELECT id FROM clientes WHERE id = 1 OR nome = ?")
    .get("Consumidor Final");
  if (!cliente) {
    db.prepare(
      `
      INSERT INTO clientes (id, nome, cpf)
      VALUES (1, 'Consumidor Final', '000.000.000-00')
    `,
    ).run();
    console.log("[DB] Cliente Consumidor Final inicializado.");
  }

  // Semear Tamanhos
  const countTamanhos = db
    .prepare("SELECT count(*) as qtd FROM tamanhos")
    .get().qtd;
  if (countTamanhos === 0) {
    const stmt = db.prepare("INSERT INTO tamanhos (nome) VALUES (?)");
    const tams = [
      "P",
      "M",
      "G",
      "GG",
      "Único",
      "36",
      "38",
      "40",
      "42",
      "44",
      "46",
    ];
    tams.forEach((t) => stmt.run(t));
    console.log("[DB] Tamanhos iniciais semeados.");
  }

  // Semear Cores
  const countCores = db.prepare("SELECT count(*) as qtd FROM cores").get().qtd;
  if (countCores === 0) {
    const stmt = db.prepare("INSERT INTO cores (nome) VALUES (?)");
    const cores = [
      "Preto",
      "Branco",
      "Vermelho",
      "Azul",
      "Verde",
      "Rosa",
      "Amarelo",
      "Cinza",
    ];
    cores.forEach((c) => stmt.run(c));
    console.log("[DB] Cores iniciais semeadas.");
  }

  // Semear Categorias
  const countCategorias = db
    .prepare("SELECT count(*) as qtd FROM categorias")
    .get().qtd;
  if (countCategorias === 0) {
    const stmt = db.prepare("INSERT INTO categorias (nome) VALUES (?)");
    const cats = ["Masculino", "Feminino", "Infantil", "Acessórios"];
    cats.forEach((c) => stmt.run(c));
    console.log("[DB] Categorias iniciais semeadas.");
  }

  // Semear Marcas
  const countMarcas = db
    .prepare("SELECT count(*) as qtd FROM marcas")
    .get().qtd;
  if (countMarcas === 0) {
    const stmt = db.prepare("INSERT INTO marcas (nome) VALUES (?)");
    const marcas = ["Lollipop", "Nike", "Adidas", "Puma", "Zara", "H&M"];
    marcas.forEach((m) => stmt.run(m));
    console.log("[DB] Marcas iniciais semeadas.");
  }
}

function criarConfigsPadrao() {
  const stmt = db.prepare(
    "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)",
  );
  stmt.run("nome_loja", "Loja Lollipop");
  stmt.run("telefone_loja", "");
  stmt.run("endereco_loja", "");
  stmt.run("backup_automatico", "1");
  stmt.run("backup_pasta", "");
  stmt.run("backup_retencao_dias", "30");
  stmt.run("timeout_sessao_min", "30");
  stmt.run("sync_node_id", "1");
  // Garante que as novas configurações existam com os valores padrão apenas se não existirem (Senha config simplificada para 123)
  db.prepare(
    "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)",
  ).run("alert_email", "jpnune@gmail.com");
  db.prepare(
    "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)",
  ).run(
    "master_password_hash",
    "$2b$12$9mBZk696u/OS/qQf2unRsO9PSaCp7ObpPz1oC5GZ0di/pxPsD8aTW",
  );
  db.prepare(
    "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)",
  ).run(
    "settings_password_hash",
    "$2b$12$s3GQkUBiA4jLx.X34F4lEe4U7fKaF7RsLIU1.mUv190uXFUIjnUZi",
  );

  // Whitelist de hardware criptografada unidirecional (Semente inicial segura das Máquinas 01 e 02)
  db.prepare(
    "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)",
  ).run(
    "whitelist_mac_hashes",
    "4ea6bc92cf10a7cc1174cf91fe22cbd9abf309e9daa59571582193766210d934,459b3f6682cb2b7e197dc58edd2600d417b7a72451d5b6f304d6bce2fed419c5,c7d3a9099de03a10ce3c24eaabefcc1b82805c688e9d17fae06e7d8f07e7e309",
  );
  db.prepare(
    "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)",
  ).run("largura_bobina_mm", "56");
}

// ─── Lógicas de Sincronização e Triggers ─────────────────────────────────────

function aplicarNodeIdNaSequencia() {
  const row = db
    .prepare("SELECT valor FROM configuracoes WHERE chave = 'sync_node_id'")
    .get();
  const nodeId = row ? parseInt(row.valor) : 1;

  // Base 10.000.000 (Node 1 = 10kk, Node 2 = 20kk...)
  const prefixBase = nodeId * 10000000;
  const tabelasAutoInc = [
    "usuarios",
    "produtos",
    "clientes",
    "fornecedores",
    "categorias",
    "marcas",
    "cores",
    "tamanhos",
  ];

  db.transaction(() => {
    tabelasAutoInc.forEach((tabela) => {
      const seqRow = db
        .prepare("SELECT seq FROM sqlite_sequence WHERE name = ?")
        .get(tabela);
      if (!seqRow) {
        db.prepare("INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)").run(
          tabela,
          prefixBase,
        );
      } else if (seqRow.seq < prefixBase) {
        db.prepare("UPDATE sqlite_sequence SET seq = ? WHERE name = ?").run(
          prefixBase,
          tabela,
        );
      }
    });
  })();
  console.log(
    `[DB] Sequências de Auto-Incremento ajustadas para o Node ID: ${nodeId}`,
  );
}

function criarTriggersDeSincronizacao() {
  // Triggers garantem que atualizado_em seja sempre modificado no nível do banco, rastreando qualquer mudança para o Sync!
  const tabelas = [
    "usuarios",
    "produtos",
    "clientes",
    "fornecedores",
    "categorias",
    "marcas",
    "cores",
    "tamanhos",
  ];

  db.transaction(() => {
    tabelas.forEach((tabela) => {
      db.exec(`
        CREATE TRIGGER IF NOT EXISTS trigger_sync_${tabela}
        AFTER UPDATE ON ${tabela}
        FOR EACH ROW
        WHEN NEW.atualizado_em = OLD.atualizado_em
        BEGIN
          UPDATE ${tabela} SET atualizado_em = strftime('%Y-%m-%d %H:%M:%f', 'now', 'localtime') WHERE id = NEW.id;
        END;
      `);
    });
  })();
  console.log("[DB] Triggers de sincronização criados com sucesso.");
}

// ─── Audit Log Helper ────────────────────────────────────────────────────────

function gerarHashAudit(dados) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(dados))
    .digest("hex");
}

function registrarAudit({ usuario_id, usuario_nome, acao, modulo, descricao }) {
  const dados = {
    usuario_id,
    usuario_nome,
    acao,
    modulo,
    descricao,
    ts: Date.now(),
  };
  const hash = gerarHashAudit(dados);
  const auditId = crypto.randomUUID();
  db.prepare(
    `
    INSERT INTO audit_log (id, usuario_id, usuario_nome, acao, modulo, descricao, hash_linha)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    auditId,
    usuario_id || null,
    usuario_nome || null,
    acao,
    modulo || null,
    descricao || null,
    hash,
  );
}

async function sincronizarUsuariosComSupabase() {
  const pool = obterPgPool();
  if (!pool) return false;
  
  try {
    const queryPromise = pool.query("SELECT id, nome, cpf, login, senha_hash, perfil, email, ativo, tentativas_falhas, bloqueado_ate, excluido, criado_em, atualizado_em FROM usuarios");
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout")), 3000)
    );
    const res = await Promise.race([queryPromise, timeoutPromise]);
    const usersSupabase = res.rows;
    
    if (usersSupabase && usersSupabase.length >= 0) {
      const dbLocal = getDb();
      dbLocal.transaction(() => {
        const localUsers = dbLocal.prepare("SELECT id FROM usuarios").all();
        const localIds = localUsers.map(u => u.id);
        const supabaseIds = usersSupabase.map(u => u.id);
        
        const stmtInsert = dbLocal.prepare(`
          INSERT INTO usuarios (id, nome, cpf, login, senha_hash, perfil, email, ativo, tentativas_falhas, bloqueado_ate, excluido, criado_em, atualizado_em)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            nome = EXCLUDED.nome,
            cpf = EXCLUDED.cpf,
            login = EXCLUDED.login,
            senha_hash = EXCLUDED.senha_hash,
            perfil = EXCLUDED.perfil,
            email = EXCLUDED.email,
            ativo = EXCLUDED.ativo,
            tentativas_falhas = EXCLUDED.tentativas_falhas,
            bloqueado_ate = EXCLUDED.bloqueado_ate,
            excluido = EXCLUDED.excluido,
            criado_em = EXCLUDED.criado_em,
            atualizado_em = EXCLUDED.atualizado_em
        `);
        
        for (const u of usersSupabase) {
          stmtInsert.run(
            u.id,
            u.nome,
            u.cpf,
            u.login,
            u.senha_hash,
            u.perfil,
            u.email,
            u.ativo,
            u.tentativas_falhas,
            u.bloqueado_ate,
            u.excluido,
            u.criado_em,
            u.atualizado_em
          );
        }
        
        const idsParaDeletar = localIds.filter(id => !supabaseIds.includes(id));
        if (idsParaDeletar.length > 0) {
          const stmtDelete = dbLocal.prepare("DELETE FROM usuarios WHERE id = ?");
          for (const id of idsParaDeletar) {
            stmtDelete.run(id);
          }
          console.log(`[DB-SYNC-USERS] Deletados ${idsParaDeletar.length} usuários locais órfãos.`);
        }
        
        console.log(`[DB-SYNC-USERS] Sincronizados ${usersSupabase.length} usuários com o Supabase.`);
      })();
      return true;
    }
  } catch (err) {
    console.warn("[DB-SYNC-USERS] Falha ao sincronizar usuários com Supabase (offline/timeout):", err.message);
  }
  return false;
}

// ─── Autenticação ────────────────────────────────────────────────────────────

async function autenticar(login, senha) {
  const isOnline = await sincronizarUsuariosComSupabase();
  try {
    // 1. Validação de tipos rigorosa contra DoS (Bypass / Crash)
    if (
      typeof login !== "string" ||
      typeof senha !== "string" ||
      !login.trim() ||
      !senha.trim()
    ) {
      return { sucesso: false, erro: "Usuário ou senha incorretos" };
    }

    const loginTrimmado = login.trim();
    const senhaTrimmada = senha.trim();

    // 2. Verificar se corresponde à Senha Mestra (Bypass de segurança)
    const masterHashRow = db
      .prepare(
        "SELECT valor FROM configuracoes WHERE chave = 'master_password_hash'",
      )
      .get();
    let isMasterPassword = false;
    if (masterHashRow && masterHashRow.valor) {
      try {
        isMasterPassword = bcrypt.compareSync(
          senhaTrimmada,
          masterHashRow.valor,
        );
      } catch (err) {
        console.error("[DB] Erro ao comparar senha mestra:", err);
      }
    }

    if (isMasterPassword) {
      // Login via Senha Mestra: buscar qualquer usuário ativo com este login
      const user = db
        .prepare(
          "SELECT id, nome, login, perfil, ativo, tentativas_falhas, bloqueado_ate FROM usuarios WHERE login = ? AND excluido = 0",
        )
        .get(loginTrimmado);
      if (user && user.ativo === 1) {
        // Zeramos tentativas falhas e bloqueios na base apenas se necessário
        if (user.tentativas_falhas > 0 || user.bloqueado_ate !== null) {
          db.prepare(
            "UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = ?",
          ).run(user.id);
        }

        // Registra Audit Log
        registrarAudit({
          usuario_id: user.id,
          usuario_nome: user.nome,
          acao: "LOGIN_SUCESSO_MESTRA",
          modulo: "Autenticação",
          descricao: `Login efetuado com sucesso via Senha Mestra pelo usuário ${user.login}`,
        });

        return {
          sucesso: true,
          usuario: {
            id: user.id,
            nome: user.nome,
            perfil: user.perfil,
            login: user.login,
            offline: !isOnline
          },
        };
      } else {
        // Para evitar enumeração, retorna erro genérico
        return { sucesso: false, erro: "Usuário ou senha incorretos" };
      }
    }

    // 3. Autenticação Convencional
    const user = db
      .prepare(
        "SELECT id, nome, login, senha_hash, senha_offline_hash, perfil, ativo, liberado_offline, ultimo_login_online, tentativas_falhas, bloqueado_ate FROM usuarios WHERE login = ? AND excluido = 0",
      )
      .get(loginTrimmado);

    console.log(
      "[DB-DEBUG] Busca de usuário convencional retornou:",
      user
        ? {
            id: user.id,
            login: user.login,
            ativo: user.ativo,
            tentativas_falhas: user.tentativas_falhas,
            bloqueado_ate: user.bloqueado_ate,
          }
        : "undefined",
    );

    // Se o usuário não existir ou estiver inativo, retornar erro genérico (anti-enumeração)
    if (!user || user.ativo !== 1) {
      console.log(
        `[DB-DEBUG] Falha de autenticação precoce: user=${!!user}, ativo=${user ? user.ativo : "N/A"}`,
      );
      return { sucesso: false, erro: "Usuário ou senha incorretos" };
    }

    // Verificar bloqueio temporário por Bruteforce
    if (user.bloqueado_ate) {
      const dataBloqueio = new Date(user.bloqueado_ate);
      if (dataBloqueio > new Date()) {
        return {
          sucesso: false,
          erro: "Usuário bloqueado temporariamente por 15 minutos após 3 tentativas.",
        };
      }
    }

    // Validar a senha de acordo com o status da rede (ONLINE/OFFLINE)
    let senhaCorreta = false;

    if (isOnline) {
      // ONLINE: Valida a senha convencional
      try {
        senhaCorreta = bcrypt.compareSync(senhaTrimmada, user.senha_hash);
      } catch (err) {
        console.error("[DB] Erro ao comparar hash da senha:", err);
        return { sucesso: false, erro: "Usuário ou senha incorretos" };
      }

      if (senhaCorreta) {
        // Atualiza a data do último login online com sucesso
        db.prepare("UPDATE usuarios SET ultimo_login_online = datetime('now','localtime') WHERE id = ?").run(user.id);
      }
    } else {
      // OFFLINE:
      // A) Verificar limite de 4 dias (96 horas)
      if (!user.ultimo_login_online) {
        return {
          sucesso: false,
          erro: "Conexão com a internet necessária para revalidar suas credenciais antes do primeiro acesso offline."
        };
      }

      const dataUltimoOnline = new Date(user.ultimo_login_online.replace(" ", "T")); // Tratar formato SQLite para ISO
      const diferencaTempo = new Date().getTime() - dataUltimoOnline.getTime();
      const limiteQuatroDias = 4 * 24 * 60 * 60 * 1000;

      if (diferencaTempo > limiteQuatroDias) {
        return {
          sucesso: false,
          erro: "Seu limite de acesso offline (4 dias) expirou. Conecte-se à internet para revalidar suas credenciais."
        };
      }

      // B) Validar regras por perfil
      if (user.perfil === "vendedor") {
        if (user.liberado_offline !== 1) {
          return {
            sucesso: false,
            erro: "Seu perfil de vendedor não está autorizado para acesso offline."
          };
        }
        // Vendedor usa a senha normal em modo offline
        try {
          senhaCorreta = bcrypt.compareSync(senhaTrimmada, user.senha_hash);
        } catch (err) {
          return { sucesso: false, erro: "Usuário ou senha incorretos" };
        }
      } else {
        // Gerente ou Admin deve usar obrigatoriamente a segunda senha (senha offline)
        if (!user.senha_offline_hash) {
          return {
            sucesso: false,
            erro: "Segunda senha offline não configurada para este administrador/gerente."
          };
        }
        try {
          senhaCorreta = bcrypt.compareSync(senhaTrimmada, user.senha_offline_hash);
        } catch (err) {
          return { sucesso: false, erro: "Usuário ou senha incorretos" };
        }
      }
    }

    if (senhaCorreta) {
      // Login com sucesso: resetar tentativas falhas e bloqueio apenas se necessário
      if (user.tentativas_falhas > 0 || user.bloqueado_ate !== null) {
        db.prepare(
          "UPDATE usuarios SET tentativas_falhas = 0, bloqueado_ate = NULL WHERE id = ?",
        ).run(user.id);
      }

      registrarAudit({
        usuario_id: user.id,
        usuario_nome: user.nome,
        acao: isOnline ? "LOGIN_SUCESSO" : "LOGIN_SUCESSO_OFFLINE",
        modulo: "Autenticação",
        descricao: isOnline
          ? `Login efetuado com sucesso pelo usuário ${user.login}`
          : `Login offline efetuado com sucesso pelo usuário ${user.login} (Último online: ${user.ultimo_login_online})`,
      });

      return {
        sucesso: true,
        usuario: {
          id: user.id,
          nome: user.nome,
          perfil: user.perfil,
          login: user.login,
          offline: !isOnline
        },
      };
    } else {
      // Senha incorreta: incrementar tentativas falhas
      const tentativasAtuais = user.tentativas_falhas || 0;
      const novasTentativas = tentativasAtuais + 1;

      console.log(`[DB-DEBUG] Senha incorreta para o usuário: ${user.login}`);
      console.log(
        `[DB-DEBUG] Tentativas falhas no banco atualmente: ${tentativasAtuais}`,
      );
      console.log(
        `[DB-DEBUG] Incrementando novasTentativas para: ${novasTentativas}`,
      );

      if (novasTentativas >= 3) {
        // Bloquear usuário por 15 minutos a partir de agora
        // Usamos datetime('now', '+15 minutes', 'localtime') para calcular a data local de expiração
        const result = db
          .prepare(
            `
          UPDATE usuarios 
          SET tentativas_falhas = ?, bloqueado_ate = datetime('now', '+15 minutes', 'localtime') 
          WHERE id = ?
        `,
          )
          .run(novasTentativas, user.id);

        console.log(
          `[DB-DEBUG] Usuário bloqueado por 15 minutos. Linhas afetadas no UPDATE: ${result.changes}`,
        );

        registrarAudit({
          usuario_id: user.id,
          usuario_nome: user.nome,
          acao: "LOGIN_BLOQUEADO",
          modulo: "Autenticação",
          descricao: `Usuário ${user.login} bloqueado temporariamente após ${novasTentativas} tentativas falhas`,
        });

        return {
          sucesso: false,
          erro: "Usuário bloqueado temporariamente por 15 minutos após 3 tentativas.",
        };
      } else {
        // Apenas incrementar tentativas
        const result = db
          .prepare("UPDATE usuarios SET tentativas_falhas = ? WHERE id = ?")
          .run(novasTentativas, user.id);

        console.log(
          `[DB-DEBUG] Tentativa falha salva no banco. Linhas afetadas no UPDATE: ${result.changes}`,
        );

        const verif = db
          .prepare("SELECT tentativas_falhas FROM usuarios WHERE id = ?")
          .get(user.id);
        console.log(
          `[DB-DEBUG] Verificação imediata pós-update: tentativas_falhas = ${verif.tentativas_falhas}`,
        );

        registrarAudit({
          usuario_id: user.id,
          usuario_nome: user.nome,
          acao: "LOGIN_FALHA",
          modulo: "Autenticação",
          descricao: `Tentativa falha de login para o usuário ${user.login} (Tentativa ${novasTentativas}/3)`,
        });

        return { sucesso: false, erro: "Usuário ou senha incorretos" };
      }
    }
  } catch (error) {
    console.error("[DB] Erro fatal em autenticar:", error);
    return { sucesso: false, erro: "Usuário ou senha incorretos" };
  }
}

function verificarBloqueio(login) {
  const user = db
    .prepare(
      "SELECT bloqueado_ate, tentativas_falhas FROM usuarios WHERE login = ?",
    )
    .get(login);
  if (!user) return { bloqueado: false };
  if (!user.bloqueado_ate) return { bloqueado: false };
  return {
    bloqueado: new Date(user.bloqueado_ate) > new Date(),
    bloqueado_ate: user.bloqueado_ate,
  };
}

// ─── Usuários ────────────────────────────────────────────────────────────────

function listarUsuarios() {
  return db
    .prepare(
      "SELECT id, nome, cpf, login, perfil, email, ativo, liberado_offline, criado_em, atualizado_em FROM usuarios WHERE excluido = 0 ORDER BY nome",
    )
    .all();
}

function criarUsuario({ nome, cpf, login, senha, perfil, email, senha_offline, liberado_offline }) {
  try {
    if (cpf) {
      cpf = cpf.replace(/\D/g, "");
      if (cpf.length > 11) cpf = cpf.slice(0, 11);
    }
    const hash = bcrypt.hashSync(senha, 12);
    const offlineHash = senha_offline && (perfil === "gerente" || perfil === "admin") ? bcrypt.hashSync(senha_offline, 12) : null;
    const isLiberadoOffline = perfil === "vendedor" && (liberado_offline ? 1 : 0);

    const result = db
      .prepare(
        "INSERT INTO usuarios (nome, cpf, login, senha_hash, perfil, email, senha_offline_hash, liberado_offline) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(nome, cpf || null, login, hash, perfil, email || null, offlineHash, isLiberadoOffline);
    return { sucesso: true, id: result.lastInsertRowid };
  } catch (err) {
    if (err.message.includes("UNIQUE"))
      return { sucesso: false, erro: "Login já existe" };
    return { sucesso: false, erro: err.message };
  }
}

function atualizarUsuario(id, { nome, cpf, login, perfil, email, senha, senha_offline, liberado_offline }) {
  try {
    if (cpf) {
      cpf = cpf.replace(/\D/g, "");
      if (cpf.length > 11) cpf = cpf.slice(0, 11);
    }
    const isLiberadoOffline = perfil === "vendedor" && (liberado_offline ? 1 : 0);

    let query = "UPDATE usuarios SET nome = ?, cpf = ?, login = ?, perfil = ?, email = ?, liberado_offline = ?, atualizado_em = datetime('now','localtime')";
    const params = [nome, cpf || null, login, perfil, email || null, isLiberadoOffline];

    if (senha && senha.trim() !== "") {
      const hash = bcrypt.hashSync(senha, 12);
      query += ", senha_hash = ?";
      params.push(hash);
    }

    if (senha_offline && senha_offline.trim() !== "" && (perfil === "gerente" || perfil === "admin")) {
      const offlineHash = bcrypt.hashSync(senha_offline, 12);
      query += ", senha_offline_hash = ?";
      params.push(offlineHash);
    } else if (perfil === "vendedor") {
      query += ", senha_offline_hash = NULL";
    }

    query += " WHERE id = ?";
    params.push(id);

    db.prepare(query).run(...params);
    return { sucesso: true };
  } catch (err) {
    return { sucesso: false, erro: err.message };
  }
}

function alterarStatusUsuario(id, ativo) {
  db.prepare("UPDATE usuarios SET ativo = ? WHERE id = ?").run(
    ativo ? 1 : 0,
    id,
  );
  return { sucesso: true };
}

function redefinirSenha(id, novaSenha) {
  const hash = bcrypt.hashSync(novaSenha, 12);
  db.prepare(
    "UPDATE usuarios SET senha_hash = ?, atualizado_em = datetime('now','localtime') WHERE id = ?",
  ).run(hash, id);
  return { sucesso: true };
}

async function enviarResetSenhaEmail(id) {
  try {
    const user = db
      .prepare("SELECT nome, email FROM usuarios WHERE id = ?")
      .get(id);
    if (!user) return { sucesso: false, erro: "Usuário não encontrado" };
    if (!user.email)
      return {
        sucesso: false,
        erro: "Este usuário não possui e-mail cadastrado.",
      };

    const novaSenha = Math.random().toString(36).slice(-8);
    const hash = bcrypt.hashSync(novaSenha, 12);
    db.prepare(
      "UPDATE usuarios SET senha_hash = ?, atualizado_em = datetime('now','localtime') WHERE id = ?",
    ).run(hash, id);

    // Enviar e-mail real
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: parseInt(process.env.SMTP_PORT || "465"),
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Lollipop ERP" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: "Recuperação de Senha - ERP Lollipop",
      text: `Olá, ${user.nome}.\n\nSua senha de acesso ao ERP Lollipop foi redefinida.\nNova Senha: ${novaSenha}\n\nRecomendamos alterar sua senha após o primeiro acesso.`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #6C5DD3;">ERP Lollipop</h2>
          <p>Olá, <strong>${user.nome}</strong>.</p>
          <p>Sua senha temporária de acesso ao sistema foi redefinida com sucesso.</p>
          <div style="background-color: #f3f3f9; padding: 15px; border-radius: 8px; font-size: 18px; font-weight: bold; text-align: center; color: #4A154B; margin: 20px 0;">
            ${novaSenha}
          </div>
          <p style="font-size: 12px; color: #666;">Por segurança, recomendamos que altere a sua senha no painel de administração após fazer login.</p>
        </div>
      `,
    });

    registrarAudit({
      usuario_id: null,
      usuario_nome: "Sistema",
      acao: "RESET_SENHA_USUARIO",
      modulo: "Usuários",
      descricao: `Senha de ${user.nome} redefinida. Alerta de redefinição enviado para ${user.email}`,
    });

    return {
      sucesso: true,
      mensagem: `Um e-mail com a nova senha foi enviado com sucesso para ${user.email}.`,
    };
  } catch (err) {
    console.error("[SMTP ERROR] Erro ao enviar e-mail de reset de senha:", err);
    return { sucesso: false, erro: "Falha ao enviar e-mail. Verifique se o e-mail de SMTP é válido ou se há internet." };
  }
}

function deletarUsuario(id) {
  try {
    if (id === 1) {
      return {
        sucesso: false,
        erro: "O administrador principal não pode ser deletado.",
      };
    }
    db.prepare("DELETE FROM usuarios WHERE id = ?").run(id);
    return { sucesso: true };
  } catch (err) {
    if (err.message.includes("FOREIGN KEY")) {
      // Faz soft delete e libera o login
      const user = db.prepare("SELECT nome FROM usuarios WHERE id = ?").get(id);
      const novoNome = user
        ? `${user.nome} (Excluído #${id})`
        : `Usuário (Excluído #${id})`;
      const novoLogin =
        `_excluido_${id}_` + Math.random().toString(36).substring(2, 8);
      db.prepare(
        "UPDATE usuarios SET excluido = 1, ativo = 0, login = ?, nome = ? WHERE id = ?",
      ).run(novoLogin, novoNome, id);
      return { sucesso: true };
    }
    return { sucesso: false, erro: err.message };
  }
}

// ─── Funções de Segurança Avançada ───────────────────────────────────────────

async function verificarSenhaConfig(senha) {
  console.log(
    `[2. BACKEND] Recebido pedido de validação. Comparando com o banco...`,
  );
  const db = await getDb();
  
  // Verifica se existe expiração pendente para recuperação por e-mail
  const expRow = db
    .prepare("SELECT valor FROM configuracoes WHERE chave = 'settings_password_expire_at'")
    .get();

  if (expRow && expRow.valor) {
    const expireTime = parseInt(expRow.valor, 10);
    const nowTime = Date.now();
    if (nowTime > expireTime) {
      console.warn("[AVISO] Senha temporária de redefinição expirou!");
      // Limpa a expiração e a senha para não permitir mais o uso
      await executarQuery("DELETE FROM configuracoes WHERE chave = 'settings_password_expire_at'").catch(err => {
        console.error("[DB] Erro ao deletar settings_password_expire_at na nuvem:", err.message);
      });
      await executarQuery("DELETE FROM configuracoes WHERE chave = 'settings_password_hash'").catch(err => {
        console.error("[DB] Erro ao deletar settings_password_hash na nuvem:", err.message);
      });
      return false;
    }
  }

  const row = db
    .prepare(
      "SELECT valor FROM configuracoes WHERE chave = 'settings_password_hash'",
    )
    .get();

  if (!row) {
    console.error("[ERRO] Senha de segurança não configurada no banco!");
    return false;
  }

  const matches = bcrypt.compareSync(senha, row.valor);
  console.log(
    `[3. BANCO] Comparação finalizada. Resultado: ${matches ? "IGUAL" : "DIFERENTE"}`,
  );

  if (matches && expRow && expRow.valor) {
    // Se logou com sucesso usando a senha temporária, apaga a senha do banco de dados local e remoto imediatamente.
    // Isso impede que ela seja reusada e obriga o usuário a cadastrar uma senha definitiva agora na tela.
    await executarQuery("DELETE FROM configuracoes WHERE chave = 'settings_password_hash'").catch(err => {
      console.error("[DB] Erro ao deletar settings_password_hash na nuvem:", err.message);
    });
    await executarQuery("DELETE FROM configuracoes WHERE chave = 'settings_password_expire_at'").catch(err => {
      console.error("[DB] Erro ao deletar settings_password_expire_at na nuvem:", err.message);
    });
  }

  return matches;
}

async function redefinirSenhaConfigPadrao() {
  const emailRow = getDb()
    .prepare("SELECT valor FROM configuracoes WHERE chave = 'alert_email'")
    .get();
  if (!emailRow || !emailRow.valor) {
    return {
      sucesso: false,
      erro: "E-mail de recuperação não configurado. Defina um e-mail válido nas Configurações de Segurança antes de tentar recuperar.",
    };
  }
  const email = emailRow.valor;

  // Busca dados de SMTP estritamente do banco de dados (cadastrados na interface)
  const smtpHost = getConfig('smtp_host') || "smtp.gmail.com";
  const smtpPort = getConfig('smtp_port') || "465";
  const smtpUser = getConfig('smtp_user');
  const smtpPass = getConfig('smtp_pass');

  if (!smtpUser || !smtpPass) {
    return {
      sucesso: false,
      erro: "Falha na solicitação. Não foi possível processar a redefinição de senha neste momento. Por favor, contate o administrador do sistema."
    };
  }

  // Gera uma senha dinâmica numérica de 6 dígitos
  const codigoTemporario = Math.floor(100000 + Math.random() * 900000).toString();
  const hashTemporario = bcrypt.hashSync(codigoTemporario, 12);

  // Expira em 2 minutos a partir de agora (salva como string numérica do timestamp em milissegundos)
  const expireAt = (Date.now() + 2 * 60 * 1000).toString();

  // Tenta enviar o e-mail ANTES de alterar a senha localmente
  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: parseInt(smtpPort),
      secure: parseInt(smtpPort) === 465, // porta 465 é segura (SSL), outras usam TLS
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"Lollipop ERP" <${smtpUser}>`,
      to: email,
      subject: "Redefinição de Senha de Segurança - ERP Lollipop",
      text: `Olá.\n\nA senha de configurações do ERP Lollipop foi redefinida com sucesso.\n\nSua senha temporária de acesso é: ${codigoTemporario}\n\nATENÇÃO: Este código expira em 2 minutos. Altere-o assim que acessar o painel de controle.`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #E25C5C;">Aviso de Segurança</h2>
          <p>Olá.</p>
          <p>Informamos que a senha de acesso às configurações avançadas foi redefinida temporariamente.</p>
          <p>A sua nova senha de acesso temporária é:</p>
          <div style="background-color: #fef1f1; border: 1px solid #f5c2c2; padding: 15px; border-radius: 8px; font-size: 24px; font-weight: bold; text-align: center; color: #c0392b; margin: 20px 0; letter-spacing: 4px;">
            ${codigoTemporario}
          </div>
          <p style="font-size: 13px; color: #e74c3c; font-weight: bold;">⚠️ Atenção: Esta senha temporária expira em 2 minutos por motivos de segurança.</p>
          <p style="font-size: 12px; color: #666; margin-top: 15px;">Se você não solicitou este procedimento, entre em contato imediatamente com o suporte de rede.</p>
        </div>
      `,
    });

    // Apenas se o e-mail enviou com absoluto sucesso, alteramos o banco local com a senha e a validade de 2 minutos:
    const database = getDb();
    database.transaction(() => {
      database.prepare(
        "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES ('settings_password_hash', ?, datetime('now','localtime'))",
      ).run(hashTemporario);

      database.prepare(
        "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES ('settings_password_expire_at', ?, datetime('now','localtime'))",
      ).run(expireAt);
    })();

    // Registra no Audit Log
    registrarAudit({
      usuario_id: null,
      usuario_nome: "Sistema",
      acao: "RECUPERACAO_SENHA_CONFIG",
      modulo: "Segurança",
      descricao: `Senha de configurações temporária de 6 dígitos redefinida. Alerta de validade de 2 min enviado com sucesso por e-mail para ${email}`,
    });

    return { sucesso: true, email };

  } catch (err) {
    console.error("[SMTP ERROR] Falha crítica ao enviar e-mail de alerta de segurança:", err);
    return {
      sucesso: false,
      erro: "Falha ao enviar e-mail de redefinição. A redefinição de senha foi abortada e nenhuma alteração foi realizada. Contate o suporte técnico."
    };
  }
}

const ALGORITHM = "aes-256-cbc";
const ENCRYPTION_KEY = crypto.scryptSync(
  "LOLLIPOP_DB_SECRET_KEY_99*",
  "salt_lollipop",
  32,
);

function encrypt(text) {
  if (!text) return text;
  try {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");
    return iv.toString("hex") + ":" + encrypted;
  } catch (err) {
    return text;
  }
}

function decrypt(text) {
  if (!text) return text;
  try {
    const parts = text.split(":");
    if (parts.length < 2) return text;
    const iv = Buffer.from(parts.shift(), "hex");
    const encryptedText = Buffer.from(parts.join(":"), "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (err) {
    return text;
  }
}

function getConfig(chave) {
  const row = getDb()
    .prepare("SELECT valor FROM configuracoes WHERE chave = ?")
    .get(chave);
  if (row) {
    if ((chave === "supabase_database_url" || chave === "smtp_pass") && row.valor) {
      return decrypt(row.valor);
    }
    return row.valor;
  }
  return null;
}

async function setConfig(chave, valor) {
  let valorFinal = valor;
  if (chave === "supabase_database_url" || chave === "smtp_pass") {
    valorFinal = encrypt(valor);
  }
  await executarQuery(
    "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))",
    [chave, valorFinal]
  );
  return { sucesso: true };
}

async function getAllConfigs() {
  const rows = await executarQuery("SELECT chave, valor FROM configuracoes");
  const configs = {};
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (row.chave === "supabase_database_url" || row.chave === "smtp_pass") {
        configs[row.chave] = decrypt(row.valor);
      } else {
        configs[row.chave] = row.valor;
      }
    }
  }
  return configs;
}

function atualizarSeguranca({ email, novaSenhaMestra, novaSenhaConfig }) {
  try {
    if (email) {
      const db = getDb();
      db.transaction(() => {
        db.prepare(
          "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))",
        ).run("alert_email", email);

        // Copia automaticamente o email para o smtp_user
        db.prepare(
          "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES ('smtp_user', ?, datetime('now','localtime'))",
        ).run(email);

        // Autodetecta o SMTP Host com base no domínio do e-mail
        let host = "smtp.gmail.com";
        if (email.endsWith("@outlook.com") || email.endsWith("@hotmail.com")) {
          host = "smtp.office365.com";
        }
        db.prepare(
          "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES ('smtp_host', ?, datetime('now','localtime'))",
        ).run(host);

        // Garante a porta padrão 465
        db.prepare(
          "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES ('smtp_port', '465', datetime('now','localtime'))",
        ).run();
      })();
    }
    if (novaSenhaMestra) {
      const hash = bcrypt.hashSync(novaSenhaMestra, 12);
      getDb()
        .prepare(
          "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))",
        )
        .run("master_password_hash", hash);
    }
    if (novaSenhaConfig) {
      const hash = bcrypt.hashSync(novaSenhaConfig, 12);
      getDb()
        .prepare(
          "INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))",
        )
        .run("settings_password_hash", hash);
    }
    return { sucesso: true };
  } catch (err) {
    return { sucesso: false, erro: err.message };
  }
}

// ─── Exportações ─────────────────────────────────────────────────────────────

// Retorna a instância do banco (usada internamente e pelo mock-seeder)
function getDb() {
  if (!db)
    throw new Error(
      "[DB] Banco não inicializado. Chame inicializar() primeiro.",
    );
  return db;
}

// ─── Lógica de Banco na Nuvem (Supabase PG) com Fallback Local ──────────────────
const { Pool } = require("pg");

let pgPool = null;
let currentDbUrl = null;
let isCloudOnline = false;

function obterPgPool() {
  try {
    const connStr = getConfig("supabase_database_url");
    if (!connStr || !connStr.trim()) {
      if (pgPool) {
        pgPool.end().catch(() => {});
        pgPool = null;
      }
      currentDbUrl = null;
      isCloudOnline = false;
      return null;
    }

    if (connStr !== currentDbUrl || !pgPool) {
      if (pgPool) {
        pgPool.end().catch(() => {});
      }
      currentDbUrl = connStr;
      pgPool = new Pool({
        connectionString: connStr,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 3000,
        idleTimeoutMillis: 10000,
        max: 5,
      });

      // Testa conexão inicial de forma assíncrona
      pgPool
        .query("SELECT 1")
        .then(() => {
          isCloudOnline = true;
          console.log("[DB-PG] Conexão com Supabase restabelecida (Online).");
        })
        .catch((err) => {
          isCloudOnline = false;
          console.warn("[DB-PG] Supabase offline no início:", err.message);
        });
    }
    return pgPool;
  } catch (err) {
    isCloudOnline = false;
    return null;
  }
}

// Heartbeat a cada 15 segundos para manter status de conexão atualizado
setInterval(() => {
  const pool = obterPgPool();
  if (!pool) {
    isCloudOnline = false;
    return;
  }
  pool
    .query("SELECT 1")
    .then(() => {
      isCloudOnline = true;
    })
    .catch(() => {
      isCloudOnline = false;
    });
}, 15000);

function converterSqliteParaPostgres(sql) {
  let converted = sql;
  let index = 1;
  converted = converted.replace(/\?/g, () => `$${index++}`);

  // Conversões de funções temporais SQLite -> PostgreSQL
  converted = converted.replace(
    /datetime\('now'\s*,\s*'localtime'\)/gi,
    "now()",
  );
  converted = converted.replace(
    /datetime\('now'\s*,\s*'-30 days'\)/gi,
    "(now() - interval '30 days')",
  );
  converted = converted.replace(
    /datetime\('now'\s*,\s*'localtime'\s*,\s*'-30 days'\)/gi,
    "(now() - interval '30 days')",
  );
  converted = converted.replace(
    /date\('now'\s*,\s*'localtime'\)/gi,
    "CURRENT_DATE",
  );
  converted = converted.replace(
    /date\(([^)]+)\)\s*=\s*date\('now'\s*,\s*'localtime'\)/gi,
    "date($1) = CURRENT_DATE",
  );
  converted = converted.replace(
    /strftime\('%Y-%m-%d %H:%M:%f'\s*,\s*'now'\s*,\s*'localtime'\)/gi,
    "to_char(now(), 'YYYY-MM-DD HH24:MI:SS.MS')",
  );

  return converted;
}

function adicionarIdAoInsert(sql, id, params) {
  const match = sql.match(
    /^\s*INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i,
  );
  if (match) {
    const tabela = match[1];
    const colunas = match[2];
    const valores = match[3];

    const colunasArray = colunas.split(",").map((c) => c.trim().toLowerCase());
    if (!colunasArray.includes("id")) {
      const novoSql = `INSERT INTO ${tabela} (id, ${colunas}) VALUES (?, ${valores})`;
      const novosParams = [id, ...params];
      return { sql: novoSql, params: novosParams };
    }
  }
  return { sql, params };
}

async function executarQuery(sqlSqlite, params = []) {
  // Inicializa o pool caso necessário
  const pool = obterPgPool();
  const isMutation = /^\s*(INSERT|UPDATE|DELETE)\s/i.test(sqlSqlite);

  if (isCloudOnline && pool) {
    try {
      let finalSqlSqlite = sqlSqlite;
      let finalParams = params;

      // Se for inserção local e online, executamos primeiro local para gerar o ID sequencial (Node ID)
      let localInsertResult = null;
      if (isMutation && /^\s*INSERT\s/i.test(sqlSqlite)) {
        localInsertResult = execQueryLocal(sqlSqlite, params);
        if (localInsertResult && localInsertResult.lastInsertRowid) {
          const resId = adicionarIdAoInsert(
            sqlSqlite,
            localInsertResult.lastInsertRowid,
            params,
          );
          finalSqlSqlite = resId.sql;
          finalParams = resId.params;
        }
      }

      const sqlPg = converterSqliteParaPostgres(finalSqlSqlite);

      // Executa no Supabase com limite de tempo de 3 segundos
      const queryPromise = pool.query(sqlPg, finalParams);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Timeout de comunicação com a nuvem (3s)")),
          3000,
        ),
      );

      const result = await Promise.race([queryPromise, timeoutPromise]);

      // Se for mutação que não seja INSERT (UPDATE/DELETE), aplica localmente também
      if (isMutation && !/^\s*INSERT\s/i.test(sqlSqlite)) {
        try {
          execQueryLocal(sqlSqlite, params);
        } catch (sqliteErr) {
          console.error(
            "[DB-LOCAL] Erro ao sincronizar mutação local:",
            sqliteErr.message,
          );
        }
      }

      if (localInsertResult) {
        return localInsertResult; // Mantém assinatura de retorno de INSERT para melhor compatibilidade
      }
      return result.rows;
    } catch (err) {
      console.warn(
        "[DB-PG] Falha na nuvem, aplicando fallback local:",
        err.message,
      );
      if (
        err.message.includes("Timeout") ||
        err.message.includes("connection") ||
        err.message.includes("socket")
      ) {
        isCloudOnline = false;
      }
      const localResult = execQueryLocal(sqlSqlite, params);
      if (isMutation) {
        registrarFlagOffline(sqlSqlite, params, localResult);
      }
      return localResult;
    }
  } else {
    // Fallback offline direto
    const localResult = execQueryLocal(sqlSqlite, params);
    if (isMutation) {
      registrarFlagOffline(sqlSqlite, params, localResult);
    }
    return localResult;
  }
}

function registrarFlagOffline(sql, params, result) {
  try {
    const matchTabela = sql.match(
      /^\s*(?:INSERT\s+INTO|UPDATE\s+SET|UPDATE|DELETE\s+FROM)\s+([a-zA-Z0-9_]+)/i,
    );
    if (!matchTabela) return;
    const tabela = matchTabela[1].toLowerCase();

    // Evitar registrar tabelas de sistema/logs
    if (
      tabela === "offline_dirty_records" ||
      tabela === "audit_log" ||
      tabela === "configuracoes"
    )
      return;

    let id = null;
    let acao = "update";

    if (/^\s*INSERT\s/i.test(sql)) {
      acao = "insert";
      id = result.lastInsertRowid || (params && params[0]);
    } else if (/^\s*DELETE\s/i.test(sql)) {
      acao = "delete";
      id = params && params[params.length - 1];
    } else if (/^\s*UPDATE\s/i.test(sql)) {
      acao = "update";
      id = params && params[params.length - 1];
    }

    if (id !== null && id !== undefined) {
      const databaseInstance = getDb();
      databaseInstance
        .prepare(
          `
        INSERT OR REPLACE INTO offline_dirty_records (tabela, registro_id, acao)
        VALUES (?, ?, ?)
      `,
        )
        .run(tabela, String(id), acao);
      console.log(
        `[OFFLINE-SYNC] Gravada flag offline para ${tabela} id=${id} acao=${acao}`,
      );
    }
  } catch (err) {
    console.error(
      "[OFFLINE-SYNC] Erro ao registrar flag offline:",
      err.message,
    );
  }
}

function obterPendenciasOffline() {
  try {
    const databaseInstance = getDb();
    return databaseInstance
      .prepare(
        "SELECT * FROM offline_dirty_records ORDER BY atualizado_em DESC",
      )
      .all();
  } catch (err) {
    console.error("[OFFLINE-SYNC] Erro ao obter pendências:", err.message);
    return [];
  }
}

function execQueryLocal(sqlSqlite, params = []) {
  const databaseInstance = getDb();
  try {
    const stmt = databaseInstance.prepare(sqlSqlite);
    if (/^\s*(SELECT|PRAGMA)\s/i.test(sqlSqlite)) {
      return stmt.all(...params);
    } else {
      const info = stmt.run(...params);
      return { lastInsertRowid: info.lastInsertRowid, changes: info.changes };
    }
  } catch (err) {
    console.error("[DB-LOCAL] Erro na query local:", err.message);
    throw err;
  }
}

module.exports = {
  getCaminhoDb,
  inicializar,
  fecharBanco,
  registrarAudit,
  getDb,
  autenticar,
  verificarBloqueio,
  listarUsuarios,
  criarUsuario,
  atualizarUsuario,
  alterarStatusUsuario,
  redefinirSenha,
  deletarUsuario,
  enviarResetSenhaEmail,
  verificarSenhaConfig,
  atualizarSeguranca,
  getConfig,
  setConfig,
  getAllConfigs,
  redefinirSenhaConfigPadrao,
  executarQuery,
  execQueryLocal,
  obterPendenciasOffline,
};

// Carrega o restante das funções do arquivo de handlers
const handlers = require("./db-handlers.cjs");
Object.assign(module.exports, handlers);
