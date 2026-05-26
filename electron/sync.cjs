const { Client } = require('pg')
const dotenv = require('dotenv')
const path = require('path')
const fs = require('fs')
const database = require('./database.cjs')

// Carregar variáveis de ambiente do .env
const projectRoot = path.join(__dirname, '..')
dotenv.config({ path: path.join(projectRoot, '.env') })

// No Electron em produção, tentar ler do AppData
let connectionString = process.env.DATABASE_URL;
try {
  const { app } = require('electron')
  if (app) {
    const userDataPath = app.getPath('userData')
    const envProdPath = path.join(userDataPath, '.env')
    if (fs.existsSync(envProdPath)) {
      const envConfig = dotenv.parse(fs.readFileSync(envProdPath))
      if (envConfig.DATABASE_URL) {
        connectionString = envConfig.DATABASE_URL
      }
    }
  }
} catch (e) {
  console.log('Não foi possível ler .env do AppData', e)
}
let syncTimer = null

// DDL para criar as tabelas no Supabase caso não existam
const SUPABASE_DDL = `
  CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    cpf TEXT,
    login TEXT UNIQUE NOT NULL,
    senha_hash TEXT NOT NULL,
    perfil TEXT NOT NULL,
    email TEXT,
    ativo INTEGER DEFAULT 1,
    tentativas_falhas INTEGER DEFAULT 0,
    bloqueado_ate TEXT,
    excluido INTEGER DEFAULT 0,
    criado_em TEXT,
    atualizado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS fornecedores (
    id SERIAL PRIMARY KEY,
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
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS tamanhos (
    id SERIAL PRIMARY KEY,
    nome TEXT UNIQUE NOT NULL,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS cores (
    id SERIAL PRIMARY KEY,
    nome TEXT UNIQUE NOT NULL,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS categorias (
    id SERIAL PRIMARY KEY,
    nome TEXT UNIQUE NOT NULL,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS marcas (
    id SERIAL PRIMARY KEY,
    nome TEXT UNIQUE NOT NULL,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS produtos (
    id SERIAL PRIMARY KEY,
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
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS clientes (
    id SERIAL PRIMARY KEY,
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
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS caixas (
    id SERIAL PRIMARY KEY,
    data_abertura TEXT,
    data_fechamento TEXT,
    operador_id INTEGER,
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
    status TEXT
  );

  CREATE TABLE IF NOT EXISTS mov_caixa (
    id SERIAL PRIMARY KEY,
    caixa_id INTEGER,
    tipo TEXT NOT NULL,
    valor REAL NOT NULL,
    motivo TEXT,
    usuario_id INTEGER,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS vendas (
    id SERIAL PRIMARY KEY,
    numero TEXT UNIQUE NOT NULL,
    data_hora TEXT,
    operador_id INTEGER,
    cliente_id INTEGER,
    subtotal REAL NOT NULL,
    desconto REAL DEFAULT 0,
    total REAL NOT NULL,
    status TEXT,
    motivo_cancelamento TEXT,
    caixa_id INTEGER
  );

  CREATE TABLE IF NOT EXISTS itens_venda (
    id SERIAL PRIMARY KEY,
    venda_id INTEGER,
    produto_id INTEGER,
    quantidade INTEGER NOT NULL,
    preco_unitario REAL NOT NULL,
    desconto_item REAL DEFAULT 0,
    subtotal REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pagamentos (
    id SERIAL PRIMARY KEY,
    venda_id INTEGER,
    forma TEXT NOT NULL,
    valor REAL NOT NULL,
    troco REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS mov_estoque (
    id SERIAL PRIMARY KEY,
    produto_id INTEGER,
    tipo TEXT NOT NULL,
    quantidade INTEGER NOT NULL,
    saldo_anterior INTEGER,
    saldo_posterior INTEGER,
    motivo TEXT,
    referencia_id INTEGER,
    usuario_id INTEGER,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS configuracoes (
    chave TEXT PRIMARY KEY,
    valor TEXT,
    atualizado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS mov_vale_troca (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER,
    tipo TEXT NOT NULL,
    valor REAL NOT NULL,
    motivo TEXT,
    criado_em TEXT
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER,
    usuario_nome TEXT,
    acao TEXT NOT NULL,
    modulo TEXT,
    descricao TEXT,
    ip_local TEXT,
    data_hora TEXT,
    hash_linha TEXT
  );
`

async function testarConexaoSupabase() {
  if (!connectionString) return { sucesso: false, erro: 'Falha de comunicação com o servidor em nuvem (Erro de configuração interna). Contate o suporte.' }

  const client = new Client({ connectionString })
  try {
    await client.connect()
    // Criar as tabelas no Supabase caso não existam
    await client.query(SUPABASE_DDL)

    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `)
    return { sucesso: true, tabelas: result.rows.map(r => r.table_name) }
  } catch (err) {
    logger.error('Erro ao testar conexão Supabase:', err)
    return { sucesso: false, erro: 'Não foi possível estabelecer conexão com o servidor em nuvem. Verifique sua internet ou contate o suporte.' }
  } finally {
    await client.end()
  }
}

// Inicializa a sincronização em background
function iniciarAgendamento() {
  if (syncTimer) clearInterval(syncTimer)
  // Rodar sincronização a cada 2 horas (7200000ms)
  syncTimer = setInterval(() => {
    sincronizarTudo().catch(err => console.error('[SYNC] Erro no agendamento:', err))
  }, 7200000)
  console.log('[SYNC] Agendamento de sincronização iniciado (intervalo de 2 horas).')
}

// Rotina principal para sincronizar todas as tabelas locais com o Supabase
async function sincronizarTudo() {
  if (!connectionString) {
    console.warn('[SYNC] Sincronização ignorada: Configuração de banco de dados em nuvem ausente.')
    return { sucesso: false, erro: 'Falha de comunicação com o servidor em nuvem (Erro de configuração interna).' }
  }

  const startTime = Date.now()
  console.log('[SYNC] Iniciando sincronização das 2 horas com o Supabase...')
  const client = new Client({ connectionString })

  try {
    await client.connect()

    // 1. Criar tabelas espelhos no Supabase se não existirem
    await client.query(SUPABASE_DDL)

    // 2. Definir ordem de tabelas para sincronizar
    const tabelas = [
      { nome: 'usuarios', cols: ['id', 'nome', 'cpf', 'login', 'senha_hash', 'perfil', 'email', 'ativo', 'tentativas_falhas', 'bloqueado_ate', 'excluido', 'criado_em', 'atualizado_em'] },
      { nome: 'tamanhos', cols: ['id', 'nome', 'criado_em'] },
      { nome: 'cores', cols: ['id', 'nome', 'criado_em'] },
      { nome: 'categorias', cols: ['id', 'nome', 'criado_em'] },
      { nome: 'marcas', cols: ['id', 'nome', 'criado_em'] },
      { nome: 'fornecedores', cols: ['id', 'nome', 'cnpj', 'contato', 'telefone', 'email', 'endereco', 'logradouro', 'numero', 'bairro', 'cidade', 'estado', 'cep', 'condicoes_pagamento', 'formas_pagamento', 'ativo', 'criado_em'] },
      { nome: 'clientes', cols: ['id', 'nome', 'cpf', 'telefone', 'email', 'data_nascimento', 'endereco', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'estado', 'cep', 'saldo_vale_troca', 'saldo_cashback', 'criado_em'] },
      { nome: 'produtos', cols: ['id', 'sku', 'codigo_barras', 'nome', 'categoria', 'cor', 'tamanho', 'marca', 'publico', 'fornecedor_id', 'preco_custo', 'preco_venda', 'estoque_atual', 'estoque_minimo', 'estoque_alerta', 'foto_path', 'ativo', 'criado_em'] },
      { nome: 'caixas', cols: ['id', 'data_abertura', 'data_fechamento', 'operador_id', 'fundo_troco', 'total_dinheiro', 'total_credito', 'total_debito', 'total_pix', 'total_vale', 'total_vendas', 'total_sangrias', 'total_suprimentos', 'valor_contado', 'diferenca', 'status'] },
      { nome: 'mov_caixa', cols: ['id', 'caixa_id', 'tipo', 'valor', 'motivo', 'usuario_id', 'criado_em'] },
      { nome: 'vendas', cols: ['id', 'numero', 'data_hora', 'operador_id', 'cliente_id', 'subtotal', 'desconto', 'total', 'status', 'motivo_cancelamento', 'caixa_id'] },
      { nome: 'itens_venda', cols: ['id', 'venda_id', 'produto_id', 'quantidade', 'preco_unitario', 'desconto_item', 'subtotal'] },
      { nome: 'pagamentos', cols: ['id', 'venda_id', 'forma', 'valor', 'troco'] },
      { nome: 'mov_estoque', cols: ['id', 'produto_id', 'tipo', 'quantidade', 'saldo_anterior', 'saldo_posterior', 'motivo', 'referencia_id', 'usuario_id', 'criado_em'] },
      { nome: 'mov_vale_troca', cols: ['id', 'cliente_id', 'tipo', 'valor', 'motivo', 'criado_em'] },
      { nome: 'audit_log', cols: ['id', 'usuario_id', 'usuario_nome', 'acao', 'modulo', 'descricao', 'ip_local', 'data_hora', 'hash_linha'] }
    ]

    const dbLocal = database.getDb()
    let totalRegistrosSincronizados = 0

    // Sincronizar cada tabela de forma incremental
    for (const tab of tabelas) {
      // Obter o último ID sincronizado para esta tabela
      const chaveConf = `sync_last_id_${tab.nome}`
      const lastIdRow = dbLocal.prepare('SELECT valor FROM configuracoes WHERE chave = ?').get(chaveConf)
      const lastId = lastIdRow ? parseInt(lastIdRow.valor) : 0

      // Buscar novos dados no SQLite
      const registros = dbLocal.prepare(`SELECT * FROM ${tab.nome} WHERE id > ? ORDER BY id ASC`).all(lastId)

      if (registros.length > 0) {
        console.log(`[SYNC] Sincronizando ${registros.length} novos registros na tabela ${tab.nome}...`)
        
        // Inserir de forma incremental e resiliente (UPSERT ou INSERT) no PostgreSQL
        for (const reg of registros) {
          const colNames = tab.cols.join(', ')
          const placeholders = tab.cols.map((_, i) => `$${i + 1}`).join(', ')
          const values = tab.cols.map(c => reg[c])

          // Montar o query dinâmico com tratamento de conflitos
          const query = `
            INSERT INTO ${tab.nome} (${colNames}) 
            VALUES (${placeholders}) 
            ON CONFLICT (id) DO UPDATE SET 
            ${tab.cols.filter(c => c !== 'id').map((c, i) => `${c} = EXCLUDED.${c}`).join(', ')}
          `
          await client.query(query, values)
        }

        // Atualizar o progresso localmente
        const maxId = registros[registros.length - 1].id
        dbLocal.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime(\'now\',\'localtime\'))')
          .run(chaveConf, String(maxId))
        
        totalRegistrosSincronizados += registros.length
      }
    }

    // Sincronizar configurações, mas ignorar chaves internas de controle do sync
    const configs = dbLocal.prepare("SELECT * FROM configuracoes WHERE chave NOT LIKE 'sync_%'").all()
    for (const conf of configs) {
      await client.query(`
        INSERT INTO configuracoes (chave, valor, atualizado_em) 
        VALUES ($1, $2, $3) 
        ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, atualizado_em = EXCLUDED.atualizado_em
      `, [conf.chave, conf.valor, conf.atualizado_em])
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2)
    const timestampStr = new Date().toLocaleString('pt-BR')
    
    // Gravar o status da sincronização
    dbLocal.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime(\'now\',\'localtime\'))')
      .run('sync_status_last_success', `${timestampStr} — Sincronizados ${totalRegistrosSincronizados} registros em ${duration}s.`)

    console.log(`[SYNC] Sincronização concluída com sucesso! Registros enviados: ${totalRegistrosSincronizados} em ${duration}s.`)
    await client.end()

    return { sucesso: true, registros: totalRegistrosSincronizados, duracao: duration, data: timestampStr }
  } catch (err) {
    console.error('[SYNC] Erro na sincronização com o Supabase:', err)
    const dbLocal = database.getDb()
    const timestampStr = new Date().toLocaleString('pt-BR')
    
    dbLocal.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime(\'now\',\'localtime\'))')
      .run('sync_status_last_error', `${timestampStr} — Falha: ${err.message}`)

    try {
      await client.end()
    } catch (_) {}
    return { sucesso: false, erro: err.message }
  }
}

module.exports = {
  testarConexaoSupabase,
  sincronizarTudo,
  iniciarAgendamento
}
