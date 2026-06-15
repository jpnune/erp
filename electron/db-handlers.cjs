// ERP Lollipop — DB Handlers (Produtos, Clientes, Fornecedores, Estoque, Caixa, Vendas, Relatórios)
// Carrega funções do banco prioritariamente na nuvem (executarQuery) e fallback local SQLite

const { executarQuery } = require('./database.cjs')
const crypto = require('crypto')

// ─── Produtos ────────────────────────────────────────────────────────────────

async function listarProdutos(filtros = {}) {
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
  const rows = await executarQuery(sql, params)
  console.log(`>>> [IPC MAIN] Listando produtos resultado: ${rows.length} encontrados`);
  return rows
}

async function buscarProdutos(termo) {
  return executarQuery(`
    SELECT * FROM produtos
    WHERE ativo = 1 AND (nome LIKE ? OR sku LIKE ? OR codigo_barras LIKE ? OR categoria LIKE ? OR publico LIKE ?)
    ORDER BY nome LIMIT 50
  `, [`%${termo}%`, `%${termo}%`, `%${termo}%`, `%${termo}%`, `%${termo}%`])
}

async function buscarPorBarras(codigo) {
  const rows = await executarQuery('SELECT * FROM produtos WHERE codigo_barras = ? AND ativo = 1', [codigo])
  return rows[0] || null
}

async function criarProduto(dados) {
  console.log('>>> [IPC MAIN] Criando produto:', dados.nome);
  try {
    const existe = await executarQuery(`
      SELECT 1 FROM produtos 
      WHERE nome = ? 
        AND COALESCE(cor, '') = COALESCE(?, '') 
        AND COALESCE(tamanho, '') = COALESCE(?, '') 
        AND ativo = 1
    `, [dados.nome, dados.cor || '', dados.tamanho || ''])
    if (existe && existe.length > 0) {
      return { sucesso: false, erro: 'Já existe um produto ativo cadastrado com o mesmo nome, cor e tamanho.' }
    }

    const r = await executarQuery(`
      INSERT INTO produtos (sku, codigo_barras, nome, categoria, cor, tamanho, marca, publico, fornecedor_id, preco_custo, preco_venda, estoque_atual, estoque_minimo, estoque_alerta)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [dados.sku, dados.codigo_barras, dados.nome, dados.categoria, dados.cor, dados.tamanho, dados.marca, dados.publico || 'geral', dados.fornecedor_id || null, dados.preco_custo, dados.preco_venda, dados.estoque_atual || 0, dados.estoque_minimo || 5, dados.estoque_alerta || 10])
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'SKU já existe' }
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarProduto(id, dados) {
  try {
    const existe = await executarQuery(`
      SELECT 1 FROM produtos 
      WHERE nome = ? 
        AND COALESCE(cor, '') = COALESCE(?, '') 
        AND COALESCE(tamanho, '') = COALESCE(?, '') 
        AND ativo = 1
        AND id != ?
    `, [dados.nome, dados.cor || '', dados.tamanho || '', id])
    if (existe && existe.length > 0) {
      return { sucesso: false, erro: 'Já existe outro produto ativo cadastrado com o mesmo nome, cor e tamanho.' }
    }

    await executarQuery(`
      UPDATE produtos SET sku=?, codigo_barras=?, nome=?, categoria=?, cor=?, tamanho=?, marca=?, publico=?,
      fornecedor_id=?, preco_custo=?, preco_venda=?, estoque_minimo=?, estoque_alerta=?, ativo=?, atualizado_em=datetime('now','localtime') WHERE id=?
    `, [dados.sku, dados.codigo_barras, dados.nome, dados.categoria, dados.cor, dados.tamanho, dados.marca, dados.publico || 'geral', dados.fornecedor_id || null, dados.preco_custo, dados.preco_venda, dados.estoque_minimo, dados.estoque_alerta, dados.ativo ? 1 : 0, id])
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function produtosEstoqueMinimo() {
  return executarQuery('SELECT * FROM produtos WHERE ativo = 1 AND estoque_atual <= estoque_minimo ORDER BY estoque_atual ASC')
}

// ─── Estoque ─────────────────────────────────────────────────────────────────

async function movimentarEstoque({ produto_id, tipo, quantidade, motivo, usuario_id, referencia_id }) {
  console.log(`>>> [IPC MAIN] Movimentando estoque PRODUTO: ${produto_id} TIPO: ${tipo} QTD: ${quantidade}`);
  try {
    const prodRows = await executarQuery('SELECT nome, estoque_atual FROM produtos WHERE id = ?', [produto_id])
    const produto = prodRows[0]
    if (!produto) return { sucesso: false, erro: 'Produto não encontrado' }

    const saldo_anterior = produto.estoque_atual
    let saldo_posterior = saldo_anterior
    const qtd = Number(quantidade)
    
    if (tipo === 'entrada') saldo_posterior += qtd
    else if (tipo === 'saida') saldo_posterior -= qtd
    else if (tipo === 'ajuste') saldo_posterior = qtd
    else if (tipo === 'inventario') saldo_posterior = qtd

    if (saldo_posterior < 0) return { sucesso: false, erro: 'Estoque insuficiente' }

    await executarQuery('UPDATE produtos SET estoque_atual = ? WHERE id = ?', [saldo_posterior, produto_id])
    
    const movId = crypto.randomUUID();
    await executarQuery(`
      INSERT INTO mov_estoque (id, produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id, criado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'))
    `, [movId, produto_id, tipo, qtd, saldo_anterior, saldo_posterior, motivo, referencia_id || null, usuario_id || 1])

    return { sucesso: true, saldo_posterior }
  } catch (err) {
    console.error('>>> [IPC MAIN] ERRO movimentarEstoque:', err)
    return { sucesso: false, erro: 'Falha no banco: ' + err.message }
  }
}

async function historicoEstoque(produtoId, limit = 50) {
  let sql = 'SELECT m.*, p.nome as produto_nome, u.nome as usuario_nome FROM mov_estoque m LEFT JOIN produtos p ON m.produto_id = p.id LEFT JOIN usuarios u ON m.usuario_id = u.id'
  const params = []
  if (produtoId) { sql += ' WHERE m.produto_id = ?'; params.push(produtoId) }
  sql += ' ORDER BY m.criado_em DESC LIMIT ?'
  params.push(limit)
  return executarQuery(sql, params)
}

// ─── Clientes ────────────────────────────────────────────────────────────────

async function listarClientes(filtros = {}) {
  let sql = 'SELECT * FROM clientes WHERE id > 1'
  const params = []
  if (filtros.termo) { sql += ' AND (nome LIKE ? OR cpf LIKE ?)'; params.push(`%${filtros.termo}%`, `%${filtros.termo}%`) }
  sql += ' ORDER BY nome'
  return executarQuery(sql, params)
}

async function criarCliente(dados) {
  try {
    const r = await executarQuery('INSERT INTO clientes (nome, cpf, telefone, email, data_nascimento, endereco, logradouro, numero, complemento, bairro, city_placeholder, estado, cep, saldo_cashback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [dados.nome, dados.cpf || null, dados.telefone, dados.email, dados.data_nascimento || null, dados.endereco, dados.logradouro, dados.numero, dados.complemento, dados.bairro, dados.cidade, dados.estado || null, dados.cep, dados.saldo_cashback || 0])
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    if (err.message.includes('UNIQUE')) return { sucesso: false, erro: 'CPF já cadastrado' }
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarCliente(id, dados) {
  await executarQuery('UPDATE clientes SET nome=?, cpf=?, telefone=?, email=?, data_nascimento=?, endereco=?, logradouro=?, numero=?, complemento=?, bairro=?, cidade=?, estado=?, cep=?, saldo_cashback=? WHERE id=?', [dados.nome, dados.cpf, dados.telefone, dados.email, dados.data_nascimento, dados.endereco, dados.logradouro, dados.numero, dados.complemento, dados.bairro, dados.cidade, dados.estado || null, dados.cep, dados.saldo_cashback || 0, id])
  return { sucesso: true }
}

async function historicoComprasCliente(clienteId) {
  return executarQuery("SELECT * FROM vendas WHERE cliente_id = ? AND status = 'concluida' ORDER BY data_hora DESC", [clienteId])
}

async function adicionarVale({ clienteId, valor, motivo }) {
  try {
    await executarQuery('BEGIN')
    try {
      const movValeId = crypto.randomUUID()
      await executarQuery('INSERT INTO mov_vale_troca (id, cliente_id, tipo, valor, motivo, criado_em) VALUES (?, ?, ?, ?, ?, datetime(\'now\',\'localtime\'))', [movValeId, clienteId, 'entrada', valor, motivo])
      await executarQuery('UPDATE clientes SET saldo_vale_troca = saldo_vale_troca + ? WHERE id = ?', [valor, clienteId])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function historicoVale(clienteId) {
  return executarQuery('SELECT * FROM mov_vale_troca WHERE cliente_id = ? ORDER BY criado_em DESC', [clienteId])
}

// ─── Fornecedores ────────────────────────────────────────────────────────────

async function listarFornecedores(filtros = {}) {
  let sql = 'SELECT * FROM fornecedores WHERE ativo = 1'
  const params = []
  if (filtros.termo) {
    sql += ' AND (nome LIKE ? OR cnpj LIKE ? OR contato LIKE ?)'
    params.push(`%${filtros.termo}%`, `%${filtros.termo}%`, `%${filtros.termo}%`)
  }
  sql += ' ORDER BY nome'
  return executarQuery(sql, params)
}

async function criarFornecedor(dados) {
  try {
    const r = await executarQuery('INSERT INTO fornecedores (nome, cnpj, contato, telefone, email, endereco, logradouro, numero, bairro, cidade, estado, cep, condicoes_pagamento, formas_pagamento) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [dados.nome, dados.cnpj || null, dados.contato, dados.telefone, dados.email, dados.endereco, dados.logradouro, dados.numero, dados.bairro, dados.cidade, dados.estado, dados.cep, dados.condicoes_pagamento, dados.formas_pagamento])
    return { sucesso: true, id: r.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarFornecedor(id, dados) {
  try {
    await executarQuery('UPDATE fornecedores SET nome=?, cnpj=?, contato=?, telefone=?, email=?, endereco=?, logradouro=?, numero=?, bairro=?, cidade=?, estado=?, cep=?, condicoes_pagamento=?, formas_pagamento=? WHERE id=?', [dados.nome, dados.cnpj, dados.contato, dados.telefone, dados.email, dados.endereco, dados.logradouro, dados.numero, dados.bairro, dados.cidade, dados.estado, dados.cep, dados.condicoes_pagamento, dados.formas_pagamento, id])
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

// ─── Caixa ───────────────────────────────────────────────────────────────────

async function statusCaixa() {
  const rows = await executarQuery("SELECT * FROM caixas WHERE status = 'aberto' ORDER BY id DESC LIMIT 1")
  return rows[0] || null
}

async function abrirCaixa(fundoTroco, operadorId) {
  try {
    const aberto = await statusCaixa()
    if (aberto) return { sucesso: false, erro: 'Já existe um caixa aberto' }
    if (!operadorId) return { sucesso: false, erro: 'ID do operador não identificado' }
    
    const caixaId = crypto.randomUUID();
    await executarQuery("INSERT INTO caixas (id, fundo_troco, operador_id, status, data_abertura) VALUES (?, ?, ?, 'aberto', datetime('now','localtime'))", [caixaId, fundoTroco, operadorId])
    return { sucesso: true, caixaId }
  } catch (err) {
    return { sucesso: false, erro: 'Erro ao abrir caixa: ' + err.message }
  }
}

async function fecharCaixa(caixaId, valorContado) {
  try {
    const rows = await executarQuery('SELECT * FROM caixas WHERE id = ?', [caixaId])
    const cx = rows[0]
    if (!cx) return { sucesso: false, erro: 'Caixa não encontrado' }
    const esperado = cx.fundo_troco + cx.total_dinheiro + cx.total_suprimentos - cx.total_sangrias
    const diferenca = valorContado - esperado
    await executarQuery(`UPDATE caixas SET data_fechamento = datetime('now','localtime'), valor_contado = ?, diferenca = ?, status = 'fechado' WHERE id = ?`, [valorContado, diferenca, caixaId])
    return { sucesso: true, esperado, diferenca }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function sangriaCaixa({ caixa_id, valor, motivo, usuario_id }) {
  try {
    await executarQuery('BEGIN')
    try {
      const movCaixaId = crypto.randomUUID()
      await executarQuery('INSERT INTO mov_caixa (id, caixa_id, tipo, valor, motivo, usuario_id, criado_em) VALUES (?,?,?,?,?,?, datetime(\'now\',\'localtime\'))', [movCaixaId, caixa_id, 'sangria', valor, motivo, usuario_id])
      await executarQuery('UPDATE caixas SET total_sangrias = total_sangrias + ? WHERE id = ?', [valor, caixa_id])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function suprimentoCaixa({ caixa_id, valor, motivo, usuario_id }) {
  try {
    await executarQuery('BEGIN')
    try {
      const movCaixaId = crypto.randomUUID()
      await executarQuery('INSERT INTO mov_caixa (id, caixa_id, tipo, valor, motivo, usuario_id, criado_em) VALUES (?,?,?,?,?,?, datetime(\'now\',\'localtime\'))', [movCaixaId, caixa_id, 'suprimento', valor, motivo, usuario_id])
      await executarQuery('UPDATE caixas SET total_suprimentos = total_suprimentos + ? WHERE id = ?', [valor, caixa_id])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function resumoCaixa(caixaId) {
  const cxRows = await executarQuery('SELECT * FROM caixas WHERE id = ?', [caixaId])
  const cx = cxRows[0]
  if (!cx) return { saldo_dinheiro: 0, vendas_total: 0, sangrias: 0, suprimentos: 0 }

  const saldo_dinheiro = cx.fundo_troco + cx.total_dinheiro + cx.total_suprimentos - cx.total_sangrias
  const vendasRows = await executarQuery("SELECT COUNT(*) as total, SUM(total) as valor FROM vendas WHERE caixa_id = ? AND status = 'concluida'", [caixaId])
  const vendas = vendasRows[0] || { total: 0, valor: 0 }
  const movs = await executarQuery('SELECT * FROM mov_caixa WHERE caixa_id = ? ORDER BY criado_em', [caixaId])
  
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

async function gerarNumeroVenda() {
  const agora = new Date()
  const dia = String(agora.getDate()).padStart(2, '0')
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const ano = agora.getFullYear()
  const prefixo = `VND-${dia}${mes}${ano}-`
  
  const rows = await executarQuery(`
    SELECT numero FROM vendas 
    WHERE numero LIKE ? 
    ORDER BY numero DESC LIMIT 1
  `, [prefixo + '%'])

  const ultima = rows[0]
  let seq = 1
  if (ultima) {
    const partes = ultima.numero.split('-')
    seq = parseInt(partes[partes.length - 1]) + 1
  }

  return `${prefixo}${String(seq).padStart(3, '0')}`
}

async function criarVenda({ itens, pagamentos, operador_id, cliente_id, caixa_id, desconto }) {
  try {
    const subtotal = itens.reduce((s, i) => s + (i.preco_unitario * i.quantidade - (i.desconto_item || 0)), 0)
    const total = subtotal - (desconto || 0)
    const numero = await gerarNumeroVenda()
    const vendaId = crypto.randomUUID()

    await executarQuery('BEGIN')
    try {
      await executarQuery(`
        INSERT INTO vendas (id, numero, operador_id, cliente_id, subtotal, desconto, total, caixa_id, status, data_hora)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'concluida', datetime('now','localtime'))
      `, [vendaId, numero, operador_id, cliente_id || null, subtotal, desconto || 0, total, caixa_id])

      // Insere itens e debita estoque
      for (const item of itens) {
        const itemSubtotal = item.preco_unitario * item.quantidade - (item.desconto_item || 0)
        const itemId = crypto.randomUUID()
        await executarQuery('INSERT INTO itens_venda (id, venda_id, produto_id, quantidade, preco_unitario, desconto_item, subtotal) VALUES (?,?,?,?,?,?,?)', [itemId, vendaId, item.produto_id, item.quantidade, item.preco_unitario, item.desconto_item || 0, itemSubtotal])

        // Debita estoque automaticamente
        const prodRows = await executarQuery('SELECT estoque_atual FROM produtos WHERE id = ?', [item.produto_id])
        const prod = prodRows[0]
        if (!prod) throw new Error('Produto não encontrado')
        const novoSaldo = prod.estoque_atual - item.quantidade
        await executarQuery('UPDATE produtos SET estoque_atual = ? WHERE id = ?', [novoSaldo, item.produto_id])
        
        const movEstoqueId = crypto.randomUUID()
        await executarQuery('INSERT INTO mov_estoque (id, produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id) VALUES (?,?,?,?,?,?,?,?,?)', [movEstoqueId, item.produto_id, 'saida', item.quantidade, prod.estoque_atual, novoSaldo, 'Venda', vendaId, operador_id])
      }

      // Insere pagamentos e atualiza totais do caixa
      for (const pag of pagamentos) {
        const pagId = crypto.randomUUID()
        await executarQuery('INSERT INTO pagamentos (id, venda_id, forma, valor, troco) VALUES (?,?,?,?,?)', [pagId, vendaId, pag.forma, pag.valor, pag.troco || 0])
        const col = { dinheiro: 'total_dinheiro', credito: 'total_credito', debito: 'total_debito', pix: 'total_pix', vale: 'total_vale' }
        const campo = col[pag.forma]
        if (campo) {
          await executarQuery(`UPDATE caixas SET ${campo} = ${campo} + ?, total_vendas = total_vendas + ? WHERE id = ?`, [pag.valor - (pag.troco || 0), 0, caixa_id])
        }

        if (pag.forma === 'vale') {
          if (!cliente_id) throw new Error('Cliente é obrigatório para pagamento com vale-troca')
          const clientRows = await executarQuery('SELECT saldo_vale_troca FROM clientes WHERE id = ?', [cliente_id])
          const cliente = clientRows[0]
          if (!cliente || cliente.saldo_vale_troca < pag.valor) throw new Error('Saldo de vale-troca insuficiente')
          await executarQuery('UPDATE clientes SET saldo_vale_troca = saldo_vale_troca - ? WHERE id = ?', [pag.valor, cliente_id])
        }
      }
      await executarQuery('UPDATE caixas SET total_vendas = total_vendas + ? WHERE id = ?', [total, caixa_id])

      await executarQuery('COMMIT')
      return { sucesso: true, vendaId, numero, total }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function cancelarVenda(vendaId, motivo, usuarioId) {
  try {
    const rows = await executarQuery('SELECT * FROM vendas WHERE id = ?', [vendaId])
    const venda = rows[0]
    if (!venda) return { sucesso: false, erro: 'Venda não encontrada' }
    if (venda.status === 'cancelada') return { sucesso: false, erro: 'Venda já cancelada' }

    await executarQuery('BEGIN')
    try {
      await executarQuery("UPDATE vendas SET status = 'cancelada', motivo_cancelamento = ? WHERE id = ?", [motivo, vendaId])
      // Estorna estoque
      const itens = await executarQuery('SELECT * FROM itens_venda WHERE venda_id = ?', [vendaId])
      for (const item of itens) {
        const prodRows = await executarQuery('SELECT estoque_atual FROM produtos WHERE id = ?', [item.produto_id])
        const prod = prodRows[0]
        if (prod) {
          const novoSaldo = prod.estoque_atual + item.quantidade
          await executarQuery('UPDATE produtos SET estoque_atual = ? WHERE id = ?', [novoSaldo, item.produto_id])
          const movEstoqueId = crypto.randomUUID()
          await executarQuery('INSERT INTO mov_estoque (id, produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, referencia_id, usuario_id) VALUES (?,?,?,?,?,?,?,?,?)', [movEstoqueId, item.produto_id, 'entrada', item.quantidade, prod.estoque_atual, novoSaldo, 'Cancelamento venda', vendaId, usuarioId])
        }
      }
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function vendasHoje() {
  return executarQuery(`SELECT v.*, u.nome as operador_nome FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id WHERE date(v.data_hora) = date('now','localtime') ORDER BY v.data_hora DESC`)
}

async function buscarVenda(vendaId) {
  const rows = await executarQuery('SELECT v.*, u.nome as operador_nome, c.nome as cliente_nome, c.cpf as cliente_cpf FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id LEFT JOIN clientes c ON v.cliente_id = c.id WHERE v.id = ?', [vendaId])
  const venda = rows[0]
  if (!venda) return null
  venda.itens = await executarQuery('SELECT iv.*, p.nome as produto_nome, p.sku FROM itens_venda iv LEFT JOIN produtos p ON iv.produto_id = p.id WHERE iv.venda_id = ?', [vendaId])
  venda.pagamentos = await executarQuery('SELECT * FROM pagamentos WHERE venda_id = ?', [vendaId])
  return venda
}

async function relatorioVendas(dataInicio, dataFim) {
  return executarQuery(`SELECT v.*, u.nome as operador_nome FROM vendas v LEFT JOIN usuarios u ON v.operador_id = u.id WHERE v.status = 'concluida' AND date(v.data_hora) BETWEEN ? AND ? ORDER BY v.data_hora DESC`, [dataInicio, dataFim])
}

// ─── Dashboard / Relatórios ──────────────────────────────────────────────────

async function kpisDashboard() {
  const vendasRows = await executarQuery(`SELECT COUNT(*) as total, COALESCE(SUM(total),0) as valor FROM vendas WHERE status='concluida' AND date(data_hora)=date('now','localtime')`)
  const vendas = vendasRows[0] || { total: 0, valor: 0 }
  const ticketMedio = vendas.total > 0 ? vendas.valor / vendas.total : 0
  const estoqueCriticoRows = await executarQuery('SELECT COUNT(*) as total FROM produtos WHERE ativo=1 AND estoque_atual <= estoque_minimo')
  const estoqueCritico = estoqueCriticoRows[0] || { total: 0 }
  const caixaRows = await executarQuery("SELECT * FROM caixas WHERE status = 'aberto' ORDER BY id DESC LIMIT 1")
  return { vendas_dia: vendas.total, valor_dia: vendas.valor, ticket_medio: ticketMedio, estoque_critico: estoqueCritico.total, caixa_aberto: !!caixaRows[0] }
}

async function vendas30Dias() {
  return executarQuery(`SELECT date(data_hora) as data, COUNT(*) as total, SUM(total) as valor FROM vendas WHERE status='concluida' AND data_hora >= datetime('now','localtime','-30 days') GROUP BY date(data_hora) ORDER BY data`)
}

async function topProdutos() {
  return executarQuery(`SELECT p.nome, p.sku, SUM(iv.quantidade) as total_vendido, SUM(iv.subtotal) as total_valor FROM itens_venda iv JOIN produtos p ON iv.produto_id = p.id JOIN vendas v ON iv.venda_id = v.id WHERE v.status='concluida' GROUP BY iv.produto_id ORDER BY total_vendido DESC LIMIT 5`)
}

async function fluxoCaixa(dataInicio, dataFim) {
  return executarQuery(`SELECT date(data_abertura) as data, SUM(total_vendas) as vendas, SUM(total_sangrias) as sangrias, SUM(total_suprimentos) as suprimentos FROM caixas WHERE date(data_abertura) BETWEEN ? AND ? GROUP BY date(data_abertura) ORDER BY data`, [dataInicio, dataFim])
}

async function relatorioEstoque() {
  return executarQuery(`SELECT p.*, COALESCE(f.nome,'—') as fornecedor_nome, (p.preco_custo * p.estoque_atual) as valor_custo, (p.preco_venda * p.estoque_atual) as valor_venda FROM produtos p LEFT JOIN fornecedores f ON p.fornecedor_id = f.id WHERE p.ativo = 1 ORDER BY p.nome`)
}

// ─── Audit Log ───────────────────────────────────────────────────────────────

async function listarAuditLog(limit = 100, offset = 0) {
  return executarQuery('SELECT * FROM audit_log ORDER BY data_hora DESC LIMIT ? OFFSET ?', [limit, offset])
}

// ─── Atributos de Produto Dinâmicos ──────────────────────────────────────────

async function listarTamanhos() {
  return executarQuery('SELECT * FROM tamanhos ORDER BY nome ASC')
}

async function criarTamanho(nome) {
  try {
    const res = await executarQuery('INSERT INTO tamanhos (nome) VALUES (?)', [nome])
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarTamanho(id, nome) {
  try {
    const antigoRows = await executarQuery('SELECT nome FROM tamanhos WHERE id = ?', [id])
    const antigo = antigoRows[0]
    if (!antigo) return { sucesso: false, erro: 'Tamanho não encontrado.' }
    
    await executarQuery('BEGIN')
    try {
      await executarQuery('UPDATE tamanhos SET nome = ? WHERE id = ?', [nome, id])
      await executarQuery('UPDATE produtos SET tamanho = ? WHERE tamanho = ?', [nome, antigo.nome])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function deletarTamanho(id) {
  try {
    const registroRows = await executarQuery('SELECT nome FROM tamanhos WHERE id = ?', [id])
    const registro = registroRows[0]
    if (!registro) return { sucesso: false, erro: 'Tamanho não encontrado.' }

    const countRows = await executarQuery('SELECT COUNT(*) as qtd FROM produtos WHERE tamanho = ?', [registro.nome])
    const count = countRows[0].qtd
    if (count > 0) {
      return { sucesso: false, erro: `Este tamanho não pode ser excluído pois está associado a ${count} produto(s).` }
    }

    await executarQuery('DELETE FROM tamanhos WHERE id = ?', [id])
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function listarCores() {
  return executarQuery('SELECT * FROM cores ORDER BY nome ASC')
}

async function criarCor(nome) {
  try {
    const res = await executarQuery('INSERT INTO cores (nome) VALUES (?)', [nome])
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarCor(id, nome) {
  try {
    const antigoRows = await executarQuery('SELECT nome FROM cores WHERE id = ?', [id])
    const antigo = antigoRows[0]
    if (!antigo) return { sucesso: false, erro: 'Cor não encontrada.' }
    
    await executarQuery('BEGIN')
    try {
      await executarQuery('UPDATE cores SET nome = ? WHERE id = ?', [nome, id])
      await executarQuery('UPDATE produtos SET cor = ? WHERE cor = ?', [nome, antigo.nome])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function deletarCor(id) {
  try {
    const registroRows = await executarQuery('SELECT nome FROM cores WHERE id = ?', [id])
    const registro = registroRows[0]
    if (!registro) return { sucesso: false, erro: 'Cor não encontrada.' }

    const countRows = await executarQuery('SELECT COUNT(*) as qtd FROM produtos WHERE cor = ?', [registro.nome])
    const count = countRows[0].qtd
    if (count > 0) {
      return { sucesso: false, erro: `Esta cor não pode ser excluída pois está associada a ${count} produto(s).` }
    }

    await executarQuery('DELETE FROM cores WHERE id = ?', [id])
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function listarCategorias() {
  return executarQuery('SELECT * FROM categorias ORDER BY nome ASC')
}

async function criarCategoria(nome) {
  try {
    const res = await executarQuery('INSERT INTO categorias (nome) VALUES (?)', [nome])
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarCategoria(id, nome) {
  try {
    const antigoRows = await executarQuery('SELECT nome FROM categorias WHERE id = ?', [id])
    const antigo = antigoRows[0]
    if (!antigo) return { sucesso: false, erro: 'Categoria não encontrada.' }
    
    await executarQuery('BEGIN')
    try {
      await executarQuery('UPDATE categorias SET nome = ? WHERE id = ?', [nome, id])
      await executarQuery('UPDATE produtos SET categoria = ? WHERE categoria = ?', [nome, antigo.nome])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function deletarCategoria(id) {
  try {
    const registroRows = await executarQuery('SELECT nome FROM categorias WHERE id = ?', [id])
    const registro = registroRows[0]
    if (!registro) return { sucesso: false, erro: 'Categoria não encontrada.' }

    const countRows = await executarQuery('SELECT COUNT(*) as qtd FROM produtos WHERE categoria = ?', [registro.nome])
    const count = countRows[0].qtd
    if (count > 0) {
      return { sucesso: false, erro: `Esta categoria não pode ser excluída pois está associada a ${count} produto(s).` }
    }

    await executarQuery('DELETE FROM categorias WHERE id = ?', [id])
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function listarMarcas() {
  return executarQuery('SELECT * FROM marcas ORDER BY nome ASC')
}

async function criarMarca(nome) {
  try {
    const res = await executarQuery('INSERT INTO marcas (nome) VALUES (?)', [nome])
    return { sucesso: true, id: res.lastInsertRowid }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function atualizarMarca(id, nome) {
  try {
    const antigoRows = await executarQuery('SELECT nome FROM marcas WHERE id = ?', [id])
    const antigo = antigoRows[0]
    if (!antigo) return { sucesso: false, erro: 'Marca não encontrada.' }
    
    await executarQuery('BEGIN')
    try {
      await executarQuery('UPDATE marcas SET nome = ? WHERE id = ?', [nome, id])
      await executarQuery('UPDATE produtos SET marca = ? WHERE marca = ?', [nome, antigo.nome])
      await executarQuery('COMMIT')
      return { sucesso: true }
    } catch (err) {
      await executarQuery('ROLLBACK')
      throw err
    }
  } catch (err) {
    return { sucesso: false, erro: err.message }
  }
}

async function deletarMarca(id) {
  try {
    const registroRows = await executarQuery('SELECT nome FROM marcas WHERE id = ?', [id])
    const registro = registroRows[0]
    if (!registro) return { sucesso: false, erro: 'Marca não encontrada.' }

    const countRows = await executarQuery('SELECT COUNT(*) as qtd FROM produtos WHERE marca = ?', [registro.nome])
    const count = countRows[0].qtd
    if (count > 0) {
      return { sucesso: false, erro: `Esta marca não pode ser excluída pois está associada a ${count} produto(s).` }
    }

    await executarQuery('DELETE FROM marcas WHERE id = ?', [id])
    return { sucesso: true }
  } catch (err) {
    return { sucesso: false, erro: err.message }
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
  listarAuditLog,
  listarTamanhos, criarTamanho, atualizarTamanho, deletarTamanho,
  listarCores, criarCor, atualizarCor, deletarCor,
  listarCategorias, criarCategoria, atualizarCategoria, deletarCategoria,
  listarMarcas, criarMarca, atualizarMarca, deletarMarca
}
