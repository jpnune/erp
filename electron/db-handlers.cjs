// ERP Lollipop — DB Handlers (Produtos, Clientes, Fornecedores, Estoque, Caixa, Vendas, Relatórios)
// Este arquivo é carregado pelo database.cjs — compartilha a mesma instância do banco

// Reutiliza a instância do banco já inicializada pelo database.cjs
// Isso garante que tanto em dev (data/lollipop-dev.db) quanto em produção
// estamos sempre conectados ao banco correto.
const { getDb } = require('./database.cjs')

function db() {
  return getDb()
}

// ─── Produtos ────────────────────────────────────────────────────────────────

function listarProdutos(filtros = {}) {
  let sql = 'SELECT p.*, f.nome as fornecedor_nome FROM produtos p LEFT JOIN fornecedores f ON p.fornecedor_id = f.id WHERE 1=1'
  const params = []
  if (filtros.categoria) { sql += ' AND p.categoria = ?'; params.push(filtros.categoria) }
  if (filtros.ativo !== undefined) { sql += ' AND p.ativo = ?'; params.push(filtros.ativo ? 1 : 0) }
  if (filtros.marca) { sql += ' AND p.marca = ?'; params.push(filtros.marca) }
  sql += ' ORDER BY p.nome'
  return db().prepare(sql).all(...params)
}

function buscarProdutos(termo) {
  return db().prepare(`
    SELECT * FROM produtos
    WHERE ativo = 1 AND (nome LIKE ? OR sku LIKE ? OR codigo_barras LIKE ?)
    ORDER BY nome LIMIT 50
  `).all(`%${termo}%`, `%${termo}%`, `%${termo}%`)
}

function buscarPorBarras(codigo) {
  return db().prepare('SELECT * FROM produtos WHERE codigo_barras = ? AND ativo = 1').get(codigo) || null
}

function criarProduto(dados) {
  try {
    const r = db().prepare(`
      INSERT INTO produtos (sku, codigo_barras, nome, categoria, cor, tamanho, marca, fornecedor_id, preco_custo, preco_venda, estoque_atual, estoque_minimo, estoque_alerta)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(dados.sku, dados.codigo_barras, dados.nome, dados.categoria, dados.cor, dados.tamanho, dados.marca, dados.fornecedor_id || null, dados.preco_custo, dados.preco_venda, dados.estoque_atual || 0, dados.estoque_minimo || 5, dados.estoque_alerta || 10)
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'SKU já existe' }
    return { sucesso: false, erro: err.message }
  }
}

function atualizarProduto(id, dados) {
  try {
    db().prepare(`
      UPDATE produtos SET sku=?, codigo_barras=?, nome=?, categoria=?, cor=?, tamanho=?, marca=?,
      fornecedor_id=?, preco_custo=?, preco_venda=?, estoque_minimo=?, estoque_alerta=?, ativo=? WHERE id=?
    `).run(dados.sku, dados.codigo_barras, dados.nome, dados.categoria, dados.cor, dados.tamanho, dados.marca, dados.fornecedor_id || null, dados.preco_custo, dados.preco_venda, dados.estoque_minimo, dados.estoque_alerta, dados.ativo ? 1 : 0, id)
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
  try {
    const produto = db().prepare('SELECT estoque_atual FROM produtos WHERE id = ?').get(produto_id)
    if (!produto) return { sucesso: false, erro: 'Produto não encontrado' }

    const saldo_anterior = produto.estoque_atual
    let saldo_posterior = saldo_anterior
    
    // Força quantidade a ser número por segurança
    const qtd = Number(quantidade)
    
    if (tipo === 'entrada') saldo_posterior += qtd
    else if (tipo === 'saida') saldo_posterior -= qtd
    else if (tipo === 'ajuste') saldo_posterior = qtd
    else if (tipo === 'inventario') saldo_posterior = qtd

    if (saldo_posterior < 0) return { sucesso: false, erro: 'Estoque insuficiente' }

    // Executa as operações
    db().prepare('UPDATE produtos SET estoque_atual = ? WHERE id = ?').run(saldo_posterior, produto_id)
    
    db().prepare(`
      INSERT INTO mov_estoque (produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(produto_id, tipo, qtd, saldo_anterior, saldo_posterior, motivo, referencia_id || null, usuario_id || 1)

    return { sucesso: true, saldo_posterior }
  } catch (err) {
    console.error('[DB ERROR] movimentarEstoque:', err)
    return { sucesso: false, erro: 'Falha no banco: ' + err.message }
  }
}

function historicoEstoque(produtoId, limit = 50) {
  let sql = 'SELECT m.*, p.nome as produto_nome, u.nome as usuario_nome FROM mov_estoque m LEFT JOIN produtos p ON m.produto_id = p.id LEFT JOIN usuarios u ON m.usuario_id = u.id'
  const params = []
  if (produtoId) { sql += ' WHERE m.produto_id = ?'; params.push(produtoId) }
  sql += ' ORDER BY m.criado_em DESC LIMIT ?'
  params.push(limit)
  return db().prepare(sql).all(...params)
}

// ─── Clientes ────────────────────────────────────────────────────────────────

function listarClientes(filtros = {}) {
  let sql = 'SELECT * FROM clientes WHERE 1=1'
  const params = []
  if (filtros.termo) { sql += ' AND (nome LIKE ? OR cpf LIKE ?)'; params.push(`%${filtros.termo}%`, `%${filtros.termo}%`) }
  sql += ' ORDER BY nome'
  return db().prepare(sql).all(...params)
}

function criarCliente(dados) {
  try {
    const r = db().prepare('INSERT INTO clientes (nome, cpf, telefone, email, data_nascimento, endereco, logradouro, numero, complemento, bairro, cidade, cep, saldo_cashback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(dados.nome, dados.cpf || null, dados.telefone, dados.email, dados.data_nascimento || null, dados.endereco, dados.logradouro, dados.numero, dados.complemento, dados.bairro, dados.cidade, dados.cep, dados.saldo_cashback || 0)
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'CPF já cadastrado' }
    return { sucesso: false, erro: err.message }
  }
}

function atualizarCliente(id, dados) {
  db().prepare('UPDATE clientes SET nome=?, cpf=?, telefone=?, email=?, data_nascimento=?, endereco=?, logradouro=?, numero=?, complemento=?, bairro=?, cidade=?, cep=?, saldo_cashback=? WHERE id=?').run(dados.nome, dados.cpf, dados.telefone, dados.email, dados.data_nascimento, dados.endereco, dados.logradouro, dados.numero, dados.complemento, dados.bairro, dados.cidade, dados.cep, dados.saldo_cashback || 0, id)
  return { sucesso: true }
}

function historicoComprasCliente(clienteId) {
  return db().prepare('SELECT * FROM vendas WHERE cliente_id = ? AND status = "concluida" ORDER BY data_hora DESC').all(clienteId)
}

// ─── Fornecedores ────────────────────────────────────────────────────────────

function listarFornecedores() {
  return db().prepare('SELECT * FROM fornecedores WHERE ativo = 1 ORDER BY nome').all()
}

function criarFornecedor(dados) {
  try {
    const r = db().prepare('INSERT INTO fornecedores (nome, cnpj, contato, telefone, email, endereco, condicoes_pagamento) VALUES (?,?,?,?,?,?,?)').run(dados.nome, dados.cnpj || null, dados.contato, dados.telefone, dados.email, dados.endereco, dados.condicoes_pagamento)
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

function atualizarFornecedor(id, dados) {
  db().prepare('UPDATE fornecedores SET nome=?, cnpj=?, contato=?, telefone=?, email=?, endereco=?, condicoes_pagamento=? WHERE id=?').run(dados.nome, dados.cnpj, dados.contato, dados.telefone, dados.email, dados.endereco, dados.condicoes_pagamento, id)
  return { sucesso: true }
}

// ─── Caixa ───────────────────────────────────────────────────────────────────

function statusCaixa() {
  return db().prepare('SELECT * FROM caixas WHERE status = "aberto" ORDER BY id DESC LIMIT 1').get() || null
}

function abrirCaixa(fundoTroco, operadorId) {
  const aberto = statusCaixa()
  if (aberto) return { sucesso: false, erro: 'Já existe um caixa aberto' }
  const r = db().prepare('INSERT INTO caixas (fundo_troco, operador_id) VALUES (?, ?)').run(fundoTroco, operadorId)
  return { sucesso: true, caixaId: r.lastInsertRowid }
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
    db().prepare('INSERT INTO mov_caixa (caixa_id, tipo, valor, motivo, usuario_id) VALUES (?,?,?,?,?)').run(caixa_id, 'sangria', valor, motivo, usuario_id)
    db().prepare('UPDATE caixas SET total_sangrias = total_sangrias + ? WHERE id = ?').run(valor, caixa_id)
  })()
  return { sucesso: true }
}

function suprimentoCaixa({ caixa_id, valor, motivo, usuario_id }) {
  db().transaction(() => {
    db().prepare('INSERT INTO mov_caixa (caixa_id, tipo, valor, motivo, usuario_id) VALUES (?,?,?,?,?)').run(caixa_id, 'suprimento', valor, motivo, usuario_id)
    db().prepare('UPDATE caixas SET total_suprimentos = total_suprimentos + ? WHERE id = ?').run(valor, caixa_id)
  })()
  return { sucesso: true }
}

function resumoCaixa(caixaId) {
  const cx = db().prepare('SELECT * FROM caixas WHERE id = ?').get(caixaId)
  const vendas = db().prepare('SELECT COUNT(*) as total, SUM(total) as valor FROM vendas WHERE caixa_id = ? AND status = "concluida"').get(caixaId)
  const movs = db().prepare('SELECT * FROM mov_caixa WHERE caixa_id = ? ORDER BY criado_em').all(caixaId)
  return { caixa: cx, vendas, movimentacoes: movs }
}

// ─── Vendas ──────────────────────────────────────────────────────────────────

function gerarNumeroVenda() {
  const ano = new Date().getFullYear()
  const ultima = db().prepare('SELECT numero FROM vendas ORDER BY id DESC LIMIT 1').get()
  let seq = 1
  if (ultima && ultima.numero.startsWith('V' + ano)) {
    seq = parseInt(ultima.numero.slice(5)) + 1
  }
  return `V${ano}${String(seq).padStart(5, '0')}`
}

function criarVenda({ itens, pagamentos, operador_id, cliente_id, caixa_id, desconto }) {
  try {
    const trx = db().transaction(() => {
      const subtotal = itens.reduce((s, i) => s + (i.preco_unitario * i.quantidade - (i.desconto_item || 0)), 0)
      const total = subtotal - (desconto || 0)
      const numero = gerarNumeroVenda()

      const venda = db().prepare(`
        INSERT INTO vendas (numero, operador_id, cliente_id, subtotal, desconto, total, caixa_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(numero, operador_id, cliente_id || null, subtotal, desconto || 0, total, caixa_id)
      const vendaId = venda.lastInsertRowid

      // Insere itens e debita estoque
      for (const item of itens) {
        const itemSubtotal = item.preco_unitario * item.quantidade - (item.desconto_item || 0)
        db().prepare('INSERT INTO itens_venda (venda_id, produto_id, quantidade, preco_unitario, desconto_item, subtotal) VALUES (?,?,?,?,?,?)').run(vendaId, item.produto_id, item.quantidade, item.preco_unitario, item.desconto_item || 0, itemSubtotal)

        // Debita estoque automaticamente
        const prod = db().prepare('SELECT estoque_atual FROM produtos WHERE id = ?').get(item.produto_id)
        const novoSaldo = prod.estoque_atual - item.quantidade
        db().prepare('UPDATE produtos SET estoque_atual = ? WHERE id = ?').run(novoSaldo, item.produto_id)
        db().prepare('INSERT INTO mov_estoque (produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id) VALUES (?,?,?,?,?,?,?,?)').run(item.produto_id, 'saida', item.quantidade, prod.estoque_atual, novoSaldo, 'Venda', vendaId, operador_id)
      }

      // Insere pagamentos e atualiza totais do caixa
      for (const pag of pagamentos) {
        db().prepare('INSERT INTO pagamentos (venda_id, forma, valor, troco) VALUES (?,?,?,?)').run(vendaId, pag.forma, pag.valor, pag.troco || 0)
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
    db().prepare('UPDATE vendas SET status = "cancelada", motivo_cancelamento = ? WHERE id = ?').run(motivo, vendaId)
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
  const venda = db().prepare('SELECT v.*, u.nome as operador_nome FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id WHERE v.id = ?').get(vendaId)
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
  const caixa = db().prepare('SELECT * FROM caixas WHERE status="aberto" ORDER BY id DESC LIMIT 1').get()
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

function getConfig(chave) {
  const row = db().prepare('SELECT valor FROM configuracoes WHERE chave = ?').get(chave)
  return row ? row.valor : null
}

function setConfig(chave, valor) {
  db().prepare('INSERT OR REPLACE INTO configuracoes (chave, valor, atualizado_em) VALUES (?, ?, datetime("now","localtime"))').run(chave, valor)
  return { sucesso: true }
}

function getAllConfigs() {
  const rows = db().prepare('SELECT chave, valor FROM configuracoes').all()
  const obj = {}
  rows.forEach(r => obj[r.chave] = r.valor)
  return obj
}

// ─── Exportações ─────────────────────────────────────────────────────────────

module.exports = {
  listarProdutos, buscarProdutos, buscarPorBarras, criarProduto, atualizarProduto, produtosEstoqueMinimo,
  movimentarEstoque, historicoEstoque,
  listarClientes, criarCliente, atualizarCliente, historicoComprasCliente,
  listarFornecedores, criarFornecedor, atualizarFornecedor,
  statusCaixa, abrirCaixa, fecharCaixa, sangriaCaixa, suprimentoCaixa, resumoCaixa,
  criarVenda, cancelarVenda, vendasHoje, buscarVenda, relatorioVendas,
  kpisDashboard, vendas30Dias, topProdutos, fluxoCaixa, relatorioEstoque,
  listarAuditLog, getConfig, setConfig, getAllConfigs,
}
