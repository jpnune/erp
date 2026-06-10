// ERP Lollipop — DB Handlers (Produtos, Clientes, Fornecedores, Estoque, Caixa, Vendas, Relatórios)
// Este arquivo é carregado pelo database.cjs — compartilha a mesma instância do banco

// Reutiliza a instância do banco já inicializada pelo database.cjs
// Isso garante que tanto em dev (data/lollipop-dev.db) quanto em produção
// estamos sempre conectados ao banco correto.
const { getDb } = require('./database.cjs')
const crypto = require('crypto')

function db() {
  return getDb()
}

// ─── Produtos ────────────────────────────────────────────────────────────────

function listarProdutos(filtros = {}) {
  console.log('>>> [IPC MAIN] Listando produtos termo:', filtros.termo || 'Vazio');
  let sql = 'SELECT p.*, f.nome as fornecedor_nome FROM produtos p LEFT JOIN fornecedores f ON p.fornecedor_id = f.id WHERE 1=1'
  const params = []
  if (filtros.termo) {
    sql += ' AND (p.nome LIKE ? OR p.sku LIKE ? OR p.codigo_barras LIKE ? OR p.categoria LIKE ? OR p.publico LIKE ?)'
    params.push(`%${filtros.termo}%`, `%${filtros.termo}%`, `%${filtros.termo}%`, `%${filtros.termo}%`, `%${filtros.termo}%`)
  }
  if (filtros.categoria) { sql += ' AND p.categoria = ?'; params.push(filtros.categoria) }
  if (filtros.ativo !== undefined) { sql += ' AND p.ativo = ?'; params.push(filtros.ativo ? 1 : 0) }
  if (filtros.marca) { sql += ' AND p.marca = ?'; params.push(filtros.marca) }
  sql += ' ORDER BY p.nome'
  const rows = db().prepare(sql).all(...params)
  console.log(`>>> [IPC MAIN] Listando produtos resultado: ${rows.length} encontrados`);
  return rows
}

function buscarProdutos(termo) {
  return db().prepare(`
    SELECT * FROM produtos
    WHERE ativo = 1 AND (nome LIKE ? OR sku LIKE ? OR codigo_barras LIKE ? OR categoria LIKE ? OR publico LIKE ?)
    ORDER BY nome LIMIT 50
  `).all(`%${termo}%`, `%${termo}%`, `%${termo}%`, `%${termo}%`, `%${termo}%`)
}

function buscarPorBarras(codigo) {
  return db().prepare('SELECT * FROM produtos WHERE codigo_barras = ? AND ativo = 1').get(codigo) || null
}

function criarProduto(dados) {
  console.log('>>> [IPC MAIN] Criando produto:', dados.nome);
  try {
    const existe = db().prepare(`
      SELECT 1 FROM produtos 
      WHERE nome = ? 
        AND COALESCE(cor, '') = COALESCE(?, '') 
        AND COALESCE(tamanho, '') = COALESCE(?, '') 
        AND ativo = 1
    `).get(dados.nome, dados.cor || '', dados.tamanho || '')
    if (existe) {
      return { sucesso: false, erro: 'Já existe um produto ativo cadastrado com o mesmo nome, cor e tamanho.' }
    }

    const r = db().prepare(`
      INSERT INTO produtos (sku, codigo_barras, nome, categoria, cor, tamanho, marca, publico, fornecedor_id, preco_custo, preco_venda, estoque_atual, estoque_minimo, estoque_alerta)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(dados.sku, dados.codigo_barras, dados.nome, dados.categoria, dados.cor, dados.tamanho, dados.marca, dados.publico || 'geral', dados.fornecedor_id || null, dados.preco_custo, dados.preco_venda, dados.estoque_atual || 0, dados.estoque_minimo || 5, dados.estoque_alerta || 10)
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'SKU já existe' }
    return { sucesso: false, erro: err.message }
  }
}

function atualizarProduto(id, dados) {
  try {
    const existe = db().prepare(`
      SELECT 1 FROM produtos 
      WHERE nome = ? 
        AND COALESCE(cor, '') = COALESCE(?, '') 
        AND COALESCE(tamanho, '') = COALESCE(?, '') 
        AND ativo = 1
        AND id != ?
    `).get(dados.nome, dados.cor || '', dados.tamanho || '', id)
    if (existe) {
      return { sucesso: false, erro: 'Já existe outro produto ativo cadastrado com o mesmo nome, cor e tamanho.' }
    }

    db().prepare(`
      UPDATE produtos SET sku=?, codigo_barras=?, nome=?, categoria=?, cor=?, tamanho=?, marca=?, publico=?,
      fornecedor_id=?, preco_custo=?, preco_venda=?, estoque_minimo=?, estoque_alerta=?, ativo=?, atualizado_em=datetime('now','localtime') WHERE id=?
    `).run(dados.sku, dados.codigo_barras, dados.nome, dados.categoria, dados.cor, dados.tamanho, dados.marca, dados.publico || 'geral', dados.fornecedor_id || null, dados.preco_custo, dados.preco_venda, dados.estoque_minimo, dados.estoque_alerta, dados.ativo ? 1 : 0, id)
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function produtosEstoqueMinimo() {
  return db().prepare('SELECT * FROM produtos WHERE ativo = 1 AND estoque_atual <= estoque_minimo ORDER BY estoque_atual ASC').all()
}

// ─── Estoque ─────────────────────────────────────────────────────────────────

function movimentarEstoque({ produto_id, tipo, quantidade, motivo, usuario_id, referencia_id }) {
  console.log(`>>> [IPC MAIN] Movimentando estoque PRODUTO: ${produto_id} TIPO: ${tipo} QTD: ${quantidade}`);
  try {
    const produto = db().prepare('SELECT nome, estoque_atual FROM produtos WHERE id = ?').get(produto_id)
    if (!produto) return { sucesso: false, erro: 'Produto não encontrado' }

    const saldo_anterior = produto.estoque_atual
    let saldo_posterior = saldo_anterior
    
    // Força quantidade a ser número por segurança
    const qtd = Number(quantidade)
    
    if (tipo === 'entrada') saldo_posterior += qtd
    else if (tipo === 'saida') saldo_posterior -= qtd
    else if (tipo === 'ajuste') saldo_posterior = qtd
    else if (tipo === 'inventario') saldo_posterior = qtd

    console.log(`>>> [IPC MAIN] ${produto.nome} | Saldo: ${saldo_anterior} -> ${saldo_posterior}`);

    if (saldo_posterior < 0) return { sucesso: false, erro: 'Estoque insuficiente' }

    // Executa as operações
    db().prepare('UPDATE produtos SET estoque_atual = ? WHERE id = ?').run(saldo_posterior, produto_id)
    
    const movId = crypto.randomUUID();
    db().prepare(`
      INSERT INTO mov_estoque (id, produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(movId, produto_id, tipo, qtd, saldo_anterior, saldo_posterior, motivo, referencia_id || null, usuario_id || 1)

    return { sucesso: true, saldo_posterior }
  } catch (err) {
    console.error('>>> [IPC MAIN] ERRO movimentarEstoque:', err)
    return { sucesso: false, erro: 'Falha no banco: ' + err.message }
  }
}

function historicoEstoque(produtoId, limit = 50) {
  console.log(`>>> [IPC MAIN] Consultando histórico. ProdutoID: ${produtoId || 'Todos'}, Limit: ${limit}`);
  let sql = 'SELECT m.*, p.nome as produto_nome, u.nome as usuario_nome FROM mov_estoque m LEFT JOIN produtos p ON m.produto_id = p.id LEFT JOIN usuarios u ON m.usuario_id = u.id'
  const params = []
  if (produtoId) { sql += ' WHERE m.produto_id = ?'; params.push(produtoId) }
  sql += ' ORDER BY m.criado_em DESC LIMIT ?'
  params.push(limit)
  const rows = db().prepare(sql).all(...params)
  console.log(`>>> [IPC MAIN] Histórico retornado: ${rows.length} registros`);
  return rows
}

// ─── Clientes ────────────────────────────────────────────────────────────────

function listarClientes(filtros = {}) {
  console.log('>>> [IPC MAIN] Listando clientes termo:', filtros.termo || 'Vazio');
  let sql = 'SELECT * FROM clientes WHERE id > 1'
  const params = []
  if (filtros.termo) { sql += ' AND (nome LIKE ? OR cpf LIKE ?)'; params.push(`%${filtros.termo}%`, `%${filtros.termo}%`) }
  sql += ' ORDER BY nome'
  const rows = db().prepare(sql).all(...params)
  console.log(`>>> [IPC MAIN] Listando clientes resultado: ${rows.length} registros encontrados`);
  if (filtros.termo && rows.length === 0) {
     console.log(`>>> [IPC MAIN] AVISO: Nenhum cliente encontrado para o termo: "${filtros.termo}"`);
  }
  return rows
}

async function criarCliente(dados) {
  console.log('>>> [IPC MAIN] Criando cliente:', dados.nome);
  try {
    const r = db().prepare('INSERT INTO clientes (nome, cpf, telefone, email, data_nascimento, endereco, logradouro, numero, complemento, bairro, cidade, estado, cep, saldo_cashback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(dados.nome, dados.cpf || null, dados.telefone, dados.email, dados.data_nascimento || null, dados.endereco, dados.logradouro, dados.numero, dados.complemento, dados.bairro, dados.cidade, dados.estado || null, dados.cep, dados.saldo_cashback || 0)
    console.log('>>> [IPC MAIN] Cliente criado com sucesso! ID:', r.lastInsertRowid);
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    console.error('>>> [IPC MAIN] Erro ao criar cliente:', err)
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'CPF já cadastrado' }
    return { sucesso: false, erro: err.message }
  }
}

function atualizarCliente(id, dados) {
  db().prepare('UPDATE clientes SET nome=?, cpf=?, telefone=?, email=?, data_nascimento=?, endereco=?, logradouro=?, numero=?, complemento=?, bairro=?, cidade=?, estado=?, cep=?, saldo_cashback=? WHERE id=?').run(dados.nome, dados.cpf, dados.telefone, dados.email, dados.data_nascimento, dados.endereco, dados.logradouro, dados.numero, dados.complemento, dados.bairro, dados.cidade, dados.estado || null, dados.cep, dados.saldo_cashback || 0, id)
  return { sucesso: true }
}

function historicoComprasCliente(clienteId) {
  return db().prepare("SELECT * FROM vendas WHERE cliente_id = ? AND status = 'concluida' ORDER BY data_hora DESC").all(clienteId)
}

function adicionarVale({ clienteId, valor, motivo }) {
  console.log(`[DB] Tentando adicionar vale: Cliente=${clienteId}, Valor=${valor}, Motivo=${motivo}`);
  try {
    const trx = db().transaction(() => {
      console.log('[DB] Iniciando transação de vale...');
      // 1. Registra a movimentação
      const movValeId = crypto.randomUUID();
      const r1 = db().prepare('INSERT INTO mov_vale_troca (id, cliente_id, tipo, valor, motivo) VALUES (?, ?, ?, ?, ?)').run(movValeId, clienteId, 'entrada', valor, motivo)
      console.log('[DB] Registro de movimentação OK:', movValeId);
      
      // 2. Atualiza o saldo do cliente
      const r2 = db().prepare('UPDATE clientes SET saldo_vale_troca = saldo_vale_troca + ? WHERE id = ?').run(valor, clienteId)
      console.log('[DB] Atualização de saldo OK. Rows affected:', r2.changes);
      
      return { sucesso: true }
    })
    const res = trx()
    console.log('[DB] Resultado da transação:', res);
    return res
  } catch (err) {
    console.error('[DB ERROR] Falha em adicionarVale:', err.message);
    return { sucesso: false, erro: err.message }
  }
}

function historicoVale(clienteId) {
  return db().prepare('SELECT * FROM mov_vale_troca WHERE cliente_id = ? ORDER BY criado_em DESC').all(clienteId)
}

// ─── Fornecedores ────────────────────────────────────────────────────────────

function listarFornecedores(filtros = {}) {
  console.log('>>> [IPC MAIN] Listando fornecedores termo:', filtros.termo || 'Vazio');
  let sql = 'SELECT * FROM fornecedores WHERE ativo = 1'
  const params = []
  if (filtros.termo) {
    sql += ' AND (nome LIKE ? OR cnpj LIKE ? OR contato LIKE ?)'
    params.push(`%${filtros.termo}%`, `%${filtros.termo}%`, `%${filtros.termo}%`)
  }
  sql += ' ORDER BY nome'
  const rows = db().prepare(sql).all(...params)
  console.log(`>>> [IPC MAIN] Listando fornecedores resultado: ${rows.length} registros encontrados`);
  return rows
}

async function criarFornecedor(dados) {
  console.log('>>> [IPC MAIN] Criando fornecedor:', dados.nome);
  try {
    const r = db().prepare('INSERT INTO fornecedores (nome, cnpj, contato, telefone, email, endereco, logradouro, numero, bairro, cidade, estado, cep, condicoes_pagamento, formas_pagamento) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(dados.nome, dados.cnpj || null, dados.contato, dados.telefone, dados.email, dados.endereco, dados.logradouro, dados.numero, dados.bairro, dados.cidade, dados.estado, dados.cep, dados.condicoes_pagamento, dados.formas_pagamento)
    console.log('>>> [IPC MAIN] Fornecedor criado com sucesso! ID:', r.lastInsertRowid);
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    console.error('>>> [IPC MAIN] Erro ao criar fornecedor:', err)
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarFornecedor(id, dados) {
  console.log('>>> [IPC MAIN] Atualizando fornecedor ID:', id);
  try {
    db().prepare('UPDATE fornecedores SET nome=?, cnpj=?, contato=?, telefone=?, email=?, endereco=?, logradouro=?, numero=?, bairro=?, cidade=?, estado=?, cep=?, condicoes_pagamento=?, formas_pagamento=? WHERE id=?').run(dados.nome, dados.cnpj, dados.contato, dados.telefone, dados.email, dados.endereco, dados.logradouro, dados.numero, dados.bairro, dados.cidade, dados.estado, dados.cep, dados.condicoes_pagamento, dados.formas_pagamento, id)
    return { sucesso: true }
  } catch (err) {
    console.error('>>> [IPC MAIN] Erro ao atualizar fornecedor:', err)
    return { sucesso: false, erro: err.message }
  }
}

// ─── Caixa ───────────────────────────────────────────────────────────────────

function statusCaixa() {
  return db().prepare("SELECT * FROM caixas WHERE status = 'aberto' ORDER BY id DESC LIMIT 1").get() || null
}

function abrirCaixa(fundoTroco, operadorId) {
  try {
    const aberto = statusCaixa()
    if (aberto) return { sucesso: false, erro: 'Já existe um caixa aberto' }
    if (!operadorId) return { sucesso: false, erro: 'ID do operador não identificado' }
    
    const caixaId = crypto.randomUUID();
    db().prepare('INSERT INTO caixas (id, fundo_troco, operador_id) VALUES (?, ?, ?)').run(caixaId, fundoTroco, operadorId)
    return { sucesso: true, caixaId }
  } catch (err) {
    console.error('[DB ERROR] abrirCaixa:', err)
    return { sucesso: false, erro: 'Erro ao abrir caixa: ' + err.message }
  }
}

function fecharCaixa(caixaId, valorContado) {
  const cx = db().prepare('SELECT * FROM caixas WHERE id = ?').get(caixaId)
  if (!cx) return { sucesso: false, erro: 'Caixa não encontrado' }
  const esperado = cx.fundo_troco + cx.total_dinheiro + cx.total_suprimentos - cx.total_sangrias
  const diferenca = valorContado - esperado
  db().prepare(`UPDATE caixas SET data_fechamento = datetime('now','localtime'), valor_contado = ?, diferenca = ?, status = 'fechado' WHERE id = ?`).run(valorContado, diferenca, caixaId)
  return { sucesso: true, esperado, diferenca }
}

function sangriaCaixa({ caixa_id, valor, motivo, usuario_id }) {
  db().transaction(() => {
    const movCaixaId = crypto.randomUUID();
    db().prepare('INSERT INTO mov_caixa (id, caixa_id, tipo, valor, motivo, usuario_id) VALUES (?,?,?,?,?,?)').run(movCaixaId, caixa_id, 'sangria', valor, motivo, usuario_id)
    db().prepare('UPDATE caixas SET total_sangrias = total_sangrias + ? WHERE id = ?').run(valor, caixa_id)
  })()
  return { sucesso: true }
}

function suprimentoCaixa({ caixa_id, valor, motivo, usuario_id }) {
  db().transaction(() => {
    const movCaixaId = crypto.randomUUID();
    db().prepare('INSERT INTO mov_caixa (id, caixa_id, tipo, valor, motivo, usuario_id) VALUES (?,?,?,?,?,?)').run(movCaixaId, caixa_id, 'suprimento', valor, motivo, usuario_id)
    db().prepare('UPDATE caixas SET total_suprimentos = total_suprimentos + ? WHERE id = ?').run(valor, caixa_id)
  })()
  return { sucesso: true }
}

function resumoCaixa(caixaId) {
  console.log(`>>> [IPC MAIN] Gerando resumo do caixa ID: ${caixaId}`);
  const cx = db().prepare('SELECT * FROM caixas WHERE id = ?').get(caixaId)
  if (!cx) return { saldo_dinheiro: 0, vendas_total: 0, sangrias: 0, suprimentos: 0 }

  const saldo_dinheiro = cx.fundo_troco + cx.total_dinheiro + cx.total_suprimentos - cx.total_sangrias
  const vendas = db().prepare("SELECT COUNT(*) as total, SUM(total) as valor FROM vendas WHERE caixa_id = ? AND status = 'concluida'").get(caixaId)
  const movs = db().prepare('SELECT * FROM mov_caixa WHERE caixa_id = ? ORDER BY criado_em').all(caixaId)
  
  return { 
    ...cx, 
    fundo_inicial: cx.fundo_troco,
    sangrias: cx.total_sangrias,
    suprimentos: cx.total_suprimentos,
    vendas_dinheiro: cx.total_dinheiro,
    vendas_credito: cx.total_credito,
    vendas_debito: cx.total_debito,
    vendas_pix: cx.total_pix,
    vendas_vale: cx.total_vale,
    saldo_dinheiro, 
    vendas_total: vendas.valor || 0,
    vendas_count: vendas.total || 0,
    movimentacoes: movs 
  }
}

// ─── Vendas ──────────────────────────────────────────────────────────────────

function gerarNumeroVenda() {
  const agora = new Date()
  const dia = String(agora.getDate()).padStart(2, '0')
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const ano = agora.getFullYear()
  const prefixo = `VND-${dia}${mes}${ano}-`
  
  // Busca a última venda do dia de hoje para incrementar a sequência
  const ultima = db().prepare(`
    SELECT numero FROM vendas 
    WHERE numero LIKE ? 
    AND date(data_hora) = date('now', 'localtime')
    ORDER BY id DESC LIMIT 1
  `).get(prefixo + '%')

  let seq = 1
  if (ultima) {
    const partes = ultima.numero.split('-')
    seq = parseInt(partes[partes.length - 1]) + 1
  }

  return `${prefixo}${String(seq).padStart(3, '0')}`
}

function criarVenda({ itens, pagamentos, operador_id, cliente_id, caixa_id, desconto }) {
  try {
    const trx = db().transaction(() => {
      const subtotal = itens.reduce((s, i) => s + (i.preco_unitario * i.quantidade - (i.desconto_item || 0)), 0)
      const total = subtotal - (desconto || 0)
      const numero = gerarNumeroVenda()
      const vendaId = crypto.randomUUID()

      db().prepare(`
        INSERT INTO vendas (id, numero, operador_id, cliente_id, subtotal, desconto, total, caixa_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(vendaId, numero, operador_id, cliente_id || null, subtotal, desconto || 0, total, caixa_id)

      // Insere itens e debita estoque
      for (const item of itens) {
        const itemSubtotal = item.preco_unitario * item.quantidade - (item.desconto_item || 0)
        const itemId = crypto.randomUUID()
        db().prepare('INSERT INTO itens_venda (id, venda_id, produto_id, quantidade, preco_unitario, desconto_item, subtotal) VALUES (?,?,?,?,?,?,?)').run(itemId, vendaId, item.produto_id, item.quantidade, item.preco_unitario, item.desconto_item || 0, itemSubtotal)

        // Debita estoque automaticamente
        const prod = db().prepare('SELECT estoque_atual FROM produtos WHERE id = ?').get(item.produto_id)
        const novoSaldo = prod.estoque_atual - item.quantidade
        db().prepare('UPDATE produtos SET estoque_atual = ? WHERE id = ?').run(novoSaldo, item.produto_id)
        
        const movEstoqueId = crypto.randomUUID()
        db().prepare('INSERT INTO mov_estoque (id, produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id) VALUES (?,?,?,?,?,?,?,?,?)').run(movEstoqueId, item.produto_id, 'saida', item.quantidade, prod.estoque_atual, novoSaldo, 'Venda', vendaId, operador_id)
      }

      // Insere pagamentos e atualiza totais do caixa
      for (const pag of pagamentos) {
        const pagId = crypto.randomUUID()
        db().prepare('INSERT INTO pagamentos (id, venda_id, forma, valor, troco) VALUES (?,?,?,?,?)').run(pagId, vendaId, pag.forma, pag.valor, pag.troco || 0)
        const col = { dinheiro: 'total_dinheiro', credito: 'total_credito', debito: 'total_debito', pix: 'total_pix', vale: 'total_vale' }
        const campo = col[pag.forma]
        if (campo) {
          db().prepare(`UPDATE caixas SET ${campo} = ${campo} + ?, total_vendas = total_vendas + ? WHERE id = ?`).run(pag.valor - (pag.troco || 0), 0, caixa_id)
        }

        if (pag.forma === 'vale') {
          if (!cliente_id) throw new Error('Cliente é obrigatório para pagamento com vale-troca')
          const cliente = db().prepare('SELECT saldo_vale_troca FROM clientes WHERE id = ?').get(cliente_id)
          if (!cliente || cliente.saldo_vale_troca < pag.valor) throw new Error('Saldo de vale-troca insuficiente')
          db().prepare('UPDATE clientes SET saldo_vale_troca = saldo_vale_troca - ? WHERE id = ?').run(pag.valor, cliente_id)
        }
      }
      db().prepare('UPDATE caixas SET total_vendas = total_vendas + ? WHERE id = ?').run(total, caixa_id)

      return { sucesso: true, vendaId, numero, total }
    })
    return trx()
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function cancelarVenda(vendaId, motivo, usuarioId) {
  const venda = db().prepare('SELECT * FROM vendas WHERE id = ?').get(vendaId)
  if (!venda) return { sucesso: false, erro: 'Venda não encontrada' }
  if (venda.status === 'cancelada') return { sucesso: false, erro: 'Venda já cancelada' }

  const trx = db().transaction(() => {
    db().prepare("UPDATE vendas SET status = 'cancelada', motivo_cancelamento = ? WHERE id = ?").run(motivo, vendaId)
    // Estorna estoque
    const itens = db().prepare('SELECT * FROM itens_venda WHERE venda_id = ?').all(vendaId)
    for (const item of itens) {
      const prod = db().prepare('SELECT estoque_atual FROM produtos WHERE id = ?').get(item.produto_id)
      const novoSaldo = prod.estoque_atual + item.quantidade
      db().prepare('UPDATE produtos SET estoque_atual = ? WHERE id = ?').run(novoSaldo, item.produto_id)
      db().prepare('INSERT INTO mov_estoque (produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id) VALUES (?,?,?,?,?,?,?,?)').run(item.produto_id, 'entrada', item.quantidade, prod.estoque_atual, novoSaldo, 'Cancelamento venda', vendaId, usuarioId)
    }
  })
  trx()
  return { sucesso: true }
}

function vendasHoje() {
  return db().prepare(`SELECT v.*, u.nome as operador_nome FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id WHERE date(v.data_hora) = date('now','localtime') ORDER BY v.data_hora DESC`).all()
}

function buscarVenda(vendaId) {
  const venda = db().prepare('SELECT v.*, u.nome as operador_nome, c.nome as cliente_nome, c.cpf as cliente_cpf FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id LEFT JOIN clientes c ON v.cliente_id = c.id WHERE v.id = ?').get(vendaId)
  if (!venda) return null
  venda.itens = db().prepare('SELECT iv.*, p.nome as produto_nome, p.sku FROM itens_venda iv LEFT JOIN produtos p ON iv.produto_id = p.id WHERE iv.venda_id = ?').all(vendaId)
  venda.pagamentos = db().prepare('SELECT * FROM pagamentos WHERE venda_id = ?').all(vendaId)
  return venda
}

function relatorioVendas(dataInicio, dataFim) {
  return db().prepare(`SELECT v.*, u.nome as operador_nome FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id WHERE v.status = 'concluida' AND date(v.data_hora) BETWEEN ? AND ? ORDER BY v.data_hora DESC`).all(dataInicio, dataFim)
}

// ─── Dashboard / Relatórios ──────────────────────────────────────────────────

function kpisDashboard() {
  const vendas = db().prepare(`SELECT COUNT(*) as total, COALESCE(SUM(total),0) as valor FROM vendas WHERE status='concluida' AND date(data_hora)=date('now','localtime')`).get()
  const ticketMedio = vendas.total > 0 ? vendas.valor / vendas.total : 0
  const estoqueCritico = db().prepare('SELECT COUNT(*) as total FROM produtos WHERE ativo=1 AND estoque_atual <= estoque_minimo').get()
  const caixa = db().prepare("SELECT * FROM caixas WHERE status = 'aberto' ORDER BY id DESC LIMIT 1").get()
  return { vendas_dia: vendas.total, valor_dia: vendas.valor, ticket_medio: ticketMedio, estoque_critico: estoqueCritico.total, caixa_aberto: !!caixa }
}

function vendas30Dias() {
  return db().prepare(`SELECT date(data_hora) as data, COUNT(*) as total, SUM(total) as valor FROM vendas WHERE status='concluida' AND data_hora >= datetime('now','localtime','-30 days') GROUP BY date(data_hora) ORDER BY data`).all()
}

function topProdutos() {
  return db().prepare(`SELECT p.nome, p.sku, SUM(iv.quantidade) as total_vendido, SUM(iv.subtotal) as total_valor FROM itens_venda iv JOIN produtos p ON iv.produto_id = p.id JOIN vendas v ON iv.venda_id = v.id WHERE v.status='concluida' GROUP BY iv.produto_id ORDER BY total_vendido DESC LIMIT 5`).all()
}

function fluxoCaixa(dataInicio, dataFim) {
  return db().prepare(`SELECT date(data_abertura) as data, SUM(total_vendas) as vendas, SUM(total_sangrias) as sangrias, SUM(total_suprimentos) as suprimentos FROM caixas WHERE date(data_abertura) BETWEEN ? AND ? GROUP BY date(data_abertura) ORDER BY data`).all(dataInicio, dataFim)
}

function relatorioEstoque() {
  return db().prepare(`SELECT p.*, COALESCE(f.nome,'—') as fornecedor_nome, (p.preco_custo * p.estoque_atual) as valor_custo, (p.preco_venda * p.estoque_atual) as valor_venda FROM produtos p LEFT JOIN fornecedores f ON p.fornecedor_id = f.id WHERE p.ativo = 1 ORDER BY p.nome`).all()
}

// ─── Audit Log ───────────────────────────────────────────────────────────────

function listarAuditLog(limit = 100, offset = 0) {
  return db().prepare('SELECT * FROM audit_log ORDER BY data_hora DESC LIMIT ? OFFSET ?').all(limit, offset)
}

// ─── Configurações ───────────────────────────────────────────────────────────

const ALGORITHM = 'aes-256-cbc';
const ENCRYPTION_KEY = crypto.scryptSync('LOLLIPOP_DB_SECRET_KEY_99*', 'salt_lollipop', 32);

function encrypt(text) {
  if (!text) return text;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(text) {
  if (!text) return text;
  try {
    const parts = text.split(':');
    if (parts.length < 2) return text; // fallback para texto plano antigo
    const iv = Buffer.from(parts.shift(), 'hex');
    const encryptedText = Buffer.from(parts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    return text; // fallback
  }
}

function getConfig(chave) {
  const row = db().prepare('SELECT valor FROM configuracoes WHERE chave = ?').get(chave)
  if (row) {
    if (chave === 'supabase_database_url' && row.valor) {
      return decrypt(row.valor);
    }
    return row.valor;
  }
  return null;
}

function setConfig(chave, valor) {
  let valorFinal = valor;
  if (chave === 'supabase_database_url' && valor) {
    valorFinal = encrypt(valor);
  }
  db().prepare('INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime(\'now\',\'localtime\'))').run(chave, valorFinal)
  return { sucesso: true }
}

function getAllConfigs() {
  const rows = db().prepare('SELECT chave, valor FROM configuracoes').all()
  const obj = {}
  rows.forEach(r => obj[r.chave] = r.valor)
  return obj
}

// ─── Exportações ─────────────────────────────────────────────────────────────

function execSQL(sql, params = []) {
  try {
    const stmt = db().prepare(sql);
    if (sql.trim().toUpperCase().startsWith('SELECT') || sql.trim().toUpperCase().startsWith('PRAGMA')) {
      return stmt.all(...params);
    } else {
      return stmt.run(...params);
    }
  } catch (e) {
    console.error('[DB EXEC ERROR]', e);
    throw e;
  }
}

module.exports = {
  listarProdutos, buscarProdutos, buscarPorBarras, criarProduto, atualizarProduto, produtosEstoqueMinimo,
  movimentarEstoque, historicoEstoque,
  listarClientes, criarCliente, atualizarCliente, historicoComprasCliente, adicionarVale, historicoVale,
  listarFornecedores, criarFornecedor, atualizarFornecedor,
  statusCaixa, abrirCaixa, fecharCaixa, sangriaCaixa, suprimentoCaixa, resumoCaixa,
  criarVenda, cancelarVenda, vendasHoje, buscarVenda, relatorioVendas,
  kpisDashboard, vendas30Dias, topProdutos, fluxoCaixa, relatorioEstoque,
  listarAuditLog, getConfig, setConfig, getAllConfigs,
  execSQL,
  listarTamanhos, criarTamanho, atualizarTamanho, deletarTamanho,
  listarCores, criarCor, atualizarCor, deletarCor,
  listarCategorias, criarCategoria, atualizarCategoria, deletarCategoria,
  listarMarcas, criarMarca, atualizarMarca, deletarMarca
}

// Atributos de Produto Dinâmicos
function listarTamanhos() {
  return db().prepare('SELECT * FROM tamanhos ORDER BY nome ASC').all()
}
function criarTamanho(nome) {
  try {
    const res = db().prepare('INSERT INTO tamanhos (nome) VALUES (?)').run(nome)
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function atualizarTamanho(id, nome) {
  try {
    const antigo = db().prepare('SELECT nome FROM tamanhos WHERE id = ?').get(id)
    if (!antigo) return { sucesso: false, erro: 'Tamanho não encontrado.' }
    
    db().transaction(() => {
      db().prepare('UPDATE tamanhos SET nome = ? WHERE id = ?').run(nome, id)
      db().prepare('UPDATE produtos SET tamanho = ? WHERE tamanho = ?').run(nome, antigo.nome)
    })()
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function deletarTamanho(id) {
  try {
    const registro = db().prepare('SELECT nome FROM tamanhos WHERE id = ?').get(id)
    if (!registro) return { sucesso: false, erro: 'Tamanho não encontrado.' }

    const count = db().prepare('SELECT COUNT(*) as qtd FROM produtos WHERE tamanho = ?').get(registro.nome).qtd
    if (count > 0) {
      return { sucesso: false, erro: `Este tamanho não pode ser excluído pois está associado a ${count} produto(s).` }
    }

    db().prepare('DELETE FROM tamanhos WHERE id = ?').run(id)
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function listarCores() {
  return db().prepare('SELECT * FROM cores ORDER BY nome ASC').all()
}
function criarCor(nome) {
  try {
    const res = db().prepare('INSERT INTO cores (nome) VALUES (?)').run(nome)
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function atualizarCor(id, nome) {
  try {
    const antigo = db().prepare('SELECT nome FROM cores WHERE id = ?').get(id)
    if (!antigo) return { sucesso: false, erro: 'Cor não encontrada.' }
    
    db().transaction(() => {
      db().prepare('UPDATE cores SET nome = ? WHERE id = ?').run(nome, id)
      db().prepare('UPDATE produtos SET cor = ? WHERE cor = ?').run(nome, antigo.nome)
    })()
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function deletarCor(id) {
  try {
    const registro = db().prepare('SELECT nome FROM cores WHERE id = ?').get(id)
    if (!registro) return { sucesso: false, erro: 'Cor não encontrada.' }

    const count = db().prepare('SELECT COUNT(*) as qtd FROM produtos WHERE cor = ?').get(registro.nome).qtd
    if (count > 0) {
      return { sucesso: false, erro: `Esta cor não pode ser excluída pois está associada a ${count} produto(s).` }
    }

    db().prepare('DELETE FROM cores WHERE id = ?').run(id)
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function listarCategorias() {
  return db().prepare('SELECT * FROM categorias ORDER BY nome ASC').all()
}
function criarCategoria(nome) {
  try {
    const res = db().prepare('INSERT INTO categorias (nome) VALUES (?)').run(nome)
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function atualizarCategoria(id, nome) {
  try {
    const antigo = db().prepare('SELECT nome FROM categorias WHERE id = ?').get(id)
    if (!antigo) return { sucesso: false, erro: 'Categoria não encontrada.' }
    
    db().transaction(() => {
      db().prepare('UPDATE categorias SET nome = ? WHERE id = ?').run(nome, id)
      db().prepare('UPDATE produtos SET categoria = ? WHERE categoria = ?').run(nome, antigo.nome)
    })()
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function deletarCategoria(id) {
  try {
    const registro = db().prepare('SELECT nome FROM categorias WHERE id = ?').get(id)
    if (!registro) return { sucesso: false, erro: 'Categoria não encontrada.' }

    const count = db().prepare('SELECT COUNT(*) as qtd FROM produtos WHERE categoria = ?').get(registro.nome).qtd
    if (count > 0) {
      return { sucesso: false, erro: `Esta categoria não pode ser excluída pois está associada a ${count} produto(s).` }
    }

    db().prepare('DELETE FROM categorias WHERE id = ?').run(id)
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function listarMarcas() {
  return db().prepare('SELECT * FROM marcas ORDER BY nome ASC').all()
}
function criarMarca(nome) {
  try {
    const res = db().prepare('INSERT INTO marcas (nome) VALUES (?)').run(nome)
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function atualizarMarca(id, nome) {
  try {
    const antigo = db().prepare('SELECT nome FROM marcas WHERE id = ?').get(id)
    if (!antigo) return { sucesso: false, erro: 'Marca não encontrada.' }
    
    db().transaction(() => {
      db().prepare('UPDATE marcas SET nome = ? WHERE id = ?').run(nome, id)
      db().prepare('UPDATE produtos SET marca = ? WHERE marca = ?').run(nome, antigo.nome)
    })()
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}
function deletarMarca(id) {
  try {
    const registro = db().prepare('SELECT nome FROM marcas WHERE id = ?').get(id)
    if (!registro) return { sucesso: false, erro: 'Marca não encontrada.' }

    const count = db().prepare('SELECT COUNT(*) as qtd FROM produtos WHERE marca = ?').get(registro.nome).qtd
    if (count > 0) {
      return { sucesso: false, erro: `Esta marca não pode ser excluída pois está associada a ${count} produto(s).` }
    }

    db().prepare('DELETE FROM marcas WHERE id = ?').run(id)
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

