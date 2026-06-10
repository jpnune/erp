const { Client } = require('pg')
const dotenv = require('dotenv')
const path = require('path')
const fs = require('fs')
const database = require('./database.cjs')

// Carregar variáveis de ambiente do .env
const projectRoot = path.join(__dirname, '..')
dotenv.config({ path: path.join(projectRoot, '.env') })

function getConnectionString() {
  // 1. Tentar ler do banco local (configuracoes) se estiver disponível
  try {
    const dbLocal = database.getDb()
    if (dbLocal) {
      const row = dbLocal.prepare("SELECT valor FROM configuracoes WHERE chave = 'supabase_database_url'").get()
      if (row && row.valor && row.valor.trim()) {
        let connStr = row.valor.trim()
        if (connStr.startsWith('base64:')) {
          connStr = Buffer.from(connStr.replace('base64:', ''), 'base64').toString('utf8');
        }
        return connStr
      }
    }
  } catch (err) {
    console.error('[SYNC] Erro ao carregar connectionString do SQLite:', err.message)
  }

  // 2. Fallback para as variáveis de ambiente e arquivo .env
  let connStr = process.env.DATABASE_URL;
  try {
    const { app } = require('electron')
    if (app) {
      const userDataPath = app.getPath('userData')
      const envProdPath = path.join(userDataPath, '.env')
      if (fs.existsSync(envProdPath)) {
        const envConfig = dotenv.parse(fs.readFileSync(envProdPath))
        if (envConfig.DATABASE_URL) {
          connStr = envConfig.DATABASE_URL
        }
      }
    }
  } catch (e) {}

  if (connStr && connStr.startsWith('base64:')) {
    try {
      connStr = Buffer.from(connStr.replace('base64:', ''), 'base64').toString('utf8');
    } catch (_) {}
  }
  return connStr;
}

let syncTimer = null

// DDL para criar as tabelas no Supabase removido por segurança (migrado para script administrativo)
// DDL para criar as tabelas no Supabase removido por segurança (migrado para script administrativo)
const SUPABASE_DDL = ``;

function formatPgDate(val) {
  if (val instanceof Date) {
    const pad = n => n.toString().padStart(2, '0');
    return `${val.getFullYear()}-${pad(val.getMonth()+1)}-${pad(val.getDate())} ${pad(val.getHours())}:${pad(val.getMinutes())}:${pad(val.getSeconds())}.${val.getMilliseconds().toString().padStart(3,'0')}`;
  }
  return val;
}

async function testarConexaoSupabase() {
  const connStr = getConnectionString()
  if (!connStr) return { sucesso: false, erro: 'Falha de comunicação com o servidor em nuvem (Erro de configuração interna). Contate o suporte.' }

  const client = new Client({
    connectionString: connStr,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 5000
  })
  try {
    await client.connect()

    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `)
    return { sucesso: true, tabelas: result.rows.map(r => r.table_name) }
  } catch (err) {
    console.error('Erro ao testar conexão Supabase:', err)
    return { sucesso: false, erro: 'Não foi possível estabelecer conexão com o servidor em nuvem. Verifique sua internet ou contate o suporte.' }
  } finally {
    await client.end()
  }
}

// Inicializa a sincronização em background
function iniciarAgendamento() {
  if (syncTimer) clearInterval(syncTimer)
  
  // Roda a sincronização imediatamente ao iniciar o sistema
  setTimeout(() => {
    console.log('[SYNC] Executando sincronização inicial do sistema...')
    sincronizarTudo().catch(err => console.error('[SYNC] Erro na sincronização inicial:', err))
  }, 5000) // Aguarda 5 segundos para o app estabilizar
  
  // Rodar sincronização a cada 2 horas (7200000ms)
  syncTimer = setInterval(() => {
    sincronizarTudo().catch(err => console.error('[SYNC] Erro no agendamento:', err))
  }, 7200000)
  console.log('[SYNC] Agendamento de sincronização iniciado (intervalo de 2 horas).')
}

// Função utilitária para executar operações assíncronas com retry resiliente e backoff exponencial
async function executarComRetry(fn, maxTentativas = 3, atrasoInicial = 2000) {
  let tentativa = 1;
  while (tentativa <= maxTentativas) {
    try {
      return await fn();
    } catch (err) {
      console.warn(`[SYNC] Tentativa de conexão ${tentativa}/${maxTentativas} falhou. Motivo: ${err.message}`);
      if (tentativa === maxTentativas) throw err;
      const atraso = atrasoInicial * Math.pow(2, tentativa - 1);
      console.log(`[SYNC] Aguardando ${atraso}ms antes da próxima tentativa de reconexão...`);
      await new Promise(r => setTimeout(r, atraso));
      tentativa++;
    }
  }
}

// Rotina principal para sincronizar todas as tabelas locais com o Supabase
async function sincronizarTudo() {
  const connStr = getConnectionString()
  if (!connStr) {
    console.warn('[SYNC] Sincronização ignorada: Configuração de banco de dados em nuvem ausente.')
    return { sucesso: false, erro: 'Falha de comunicação com o servidor em nuvem (Erro de configuração interna).' }
  }

  const startTime = Date.now()
  console.log('[SYNC] Iniciando sincronização transacional com o Supabase...')
  let client;

  try {
    // Tenta estabelecer a conexão com o Supabase usando o wrapper de retry resiliente
    await executarComRetry(async () => {
      if (client) {
        try { await client.end(); } catch (_) {}
      }
      client = new Client({
        connectionString: connStr,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 10000
      });
      await client.connect();
    }, 3, 2000);

    // 1. INICIAR TRANSAÇÃO NO SUPABASE (Garante atomicidade relacional de rede!)
    await client.query('BEGIN');

    // 2. Definir ordem de tabelas para sincronizar (respeitando chaves estrangeiras)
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
    const progressUpdates = [] // Armazena atualizações locais de progresso para gravar apenas pós-commit de sucesso!

    // ==========================================
    // FASE 1: PULL (Download from Supabase)
    // ==========================================
    for (const tab of tabelas) {
      const chavePull = `sync_last_pull_${tab.nome}`
      const lastPullRow = dbLocal.prepare('SELECT valor FROM configuracoes WHERE chave = ?').get(chavePull)
      const lastPull = lastPullRow ? lastPullRow.valor : '2000-01-01 00:00:00.000'

      const pullResult = await client.query(`SELECT * FROM ${tab.nome} WHERE date_trunc('milliseconds', atualizado_em::timestamp) > $1::timestamp ORDER BY atualizado_em ASC`, [lastPull])
      const rows = pullResult.rows

      if (rows.length > 0) {
        console.log(`[SYNC] PULL: Baixando ${rows.length} registros da tabela ${tab.nome}...`)
        
        dbLocal.transaction(() => {
          const colNames = tab.cols.join(', ')
          const placeholders = tab.cols.map(() => '?').join(', ')
          const conflictCol = tab.nome === 'configuracoes' ? 'chave' : 'id'
          const updateSet = tab.cols.filter(c => c !== conflictCol).map(c => `${c} = EXCLUDED.${c}`).join(', ')
          
          const stmt = dbLocal.prepare(`
            INSERT INTO ${tab.nome} (${colNames}) VALUES (${placeholders})
            ON CONFLICT(${conflictCol}) DO UPDATE SET ${updateSet}
            WHERE ${tab.nome}.atualizado_em < EXCLUDED.atualizado_em
          `)
          
          for (const row of rows) {
            const vals = tab.cols.map(c => formatPgDate(row[c]))
            stmt.run(...vals)
          }
        })()
        
        const maxDate = formatPgDate(rows[rows.length - 1].atualizado_em)
        progressUpdates.push({ chave: chavePull, valor: maxDate })
        totalRegistrosSincronizados += rows.length
      }
    }

    // ==========================================
    // FASE 2: PUSH (Upload to Supabase)
    // ==========================================
    for (const tab of tabelas) {
      const chavePush = `sync_last_push_${tab.nome}`
      const lastPushRow = dbLocal.prepare('SELECT valor FROM configuracoes WHERE chave = ?').get(chavePush)
      const lastPush = lastPushRow ? lastPushRow.valor : '2000-01-01 00:00:00.000'

      const registros = dbLocal.prepare(`SELECT * FROM ${tab.nome} WHERE atualizado_em > ? ORDER BY atualizado_em ASC`).all(lastPush)

      if (registros.length > 0) {
        console.log(`[SYNC] PUSH: Sincronizando ${registros.length} novos/editados registros na tabela ${tab.nome}...`)
        
        const chunkSize = 100
        for (let i = 0; i < registros.length; i += chunkSize) {
          const chunk = registros.slice(i, i + chunkSize)
          
          const colNames = tab.cols.join(', ')
          const placeholdersArray = []
          const values = []
          let paramIndex = 1
          
          for (const reg of chunk) {
            const rowPlaceholders = []
            for (const col of tab.cols) {
              rowPlaceholders.push(`$${paramIndex++}`)
              values.push(reg[col])
            }
            placeholdersArray.push(`(${rowPlaceholders.join(', ')})`)
          }
          
          const placeholders = placeholdersArray.join(', ')
          const conflictColumn = tab.nome === 'configuracoes' ? 'chave' : 'id'
          const updateSetClause = tab.cols
            .filter(c => c !== conflictColumn)
            .map(c => `${c} = EXCLUDED.${c}`)
            .join(', ')

          const query = `
            INSERT INTO ${tab.nome} (${colNames}) 
            VALUES ${placeholders} 
            ON CONFLICT (${conflictColumn}) DO UPDATE SET 
            ${updateSetClause}
          `
          await client.query(query, values)
        }

        const maxDate = registros[registros.length - 1].atualizado_em
        progressUpdates.push({ chave: chavePush, valor: maxDate })
        totalRegistrosSincronizados += registros.length
      }
    }

    // Sincronizar apenas configurações operacionais permitidas (Whitelist rígida para evitar vazamento de credenciais/hashes)
    const configs = dbLocal.prepare(`
      SELECT * FROM configuracoes 
      WHERE chave IN ('nome_loja', 'telefone_loja', 'endereco_loja', 'cnpj_loja', 'sync_node_id')
    `).all()
    if (configs.length > 0) {
      console.log(`[SYNC] Sincronizando ${configs.length} configurações em lote...`)
      
      const colNames = 'chave, valor, atualizado_em'
      const placeholdersArray = []
      const values = []
      let paramIndex = 1

      for (const conf of configs) {
        placeholdersArray.push(`($${paramIndex++}, $${paramIndex++}, $${paramIndex++})`)
        values.push(conf.chave, conf.valor, conf.atualizado_em)
      }

      const placeholders = placeholdersArray.join(', ')
      const query = `
        INSERT INTO configuracoes (${colNames}) 
        VALUES ${placeholders} 
        ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, atualizado_em = EXCLUDED.atualizado_em
      `
      await client.query(query, values)
    }

    // 3. EFETUAR COMMIT NO SUPABASE (Grava de forma atômica e irreversível em nuvem!)
    await client.query('COMMIT');
    console.log('[SYNC] Transação consolidada com sucesso no Supabase.');

    // 4. ATUALIZAR PROGRESSO LOCALMENTE NO SQLite (Somente após sucesso total do Commit remoto!)
    if (progressUpdates.length > 0) {
      dbLocal.transaction(() => {
        const stmt = dbLocal.prepare("INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime('now','localtime'))")
        for (const up of progressUpdates) {
          stmt.run(up.chave, up.valor)
        }
      })()
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2)
    const timestampStr = new Date().toLocaleString('pt-BR')
    
    // Grava o status local de sucesso e limpa erros antigos
    dbLocal.prepare('INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime(\'now\',\'localtime\'))')
      .run('sync_status_last_success', `${timestampStr} — Sincronizados ${totalRegistrosSincronizados} registros (Bulk) em ${duration}s.`)
    dbLocal.prepare('DELETE FROM configuracoes WHERE chave = ?').run('sync_status_last_error')

    console.log(`[SYNC] Sincronização concluída com sucesso! Registros enviados: ${totalRegistrosSincronizados} em ${duration}s.`)
    await client.end()

    return { sucesso: true, registros: totalRegistrosSincronizados, duracao: duration, data: timestampStr }
  } catch (err) {
    console.error('[SYNC] Erro crítico na sincronização com o Supabase. Abortando transação:', err)
    
    // Tenta abortar a transação remota em caso de erro para manter a consistência relacional
    try {
      await client.query('ROLLBACK');
      console.log('[SYNC] Rollback de transação remota efetuado com sucesso.');
    } catch (_) {}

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
