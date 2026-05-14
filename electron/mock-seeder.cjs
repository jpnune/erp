const db = require('./database.cjs')
const crypto = require('crypto')
const bcrypt = require('bcryptjs')

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime())).toISOString()
}

function seedDatabase() {
  const dbase = db.getDb()
  
  // Limpar tabelas principais (cuidado: apaga tudo exceto usuários)
  dbase.exec(`
    DELETE FROM itens_venda;
    DELETE FROM pagamentos;
    DELETE FROM vendas;
    DELETE FROM mov_caixa;
    DELETE FROM caixas;
    DELETE FROM mov_estoque;
    DELETE FROM produtos;
    DELETE FROM clientes;
    DELETE FROM fornecedores;
    DELETE FROM audit_log;
  `)

  // Inserir Fornecedores
  const insertForn = dbase.prepare("INSERT INTO fornecedores (nome, cnpj) VALUES (?, ?)")
  const f1 = insertForn.run('Fornecedor Alpha', '11.111.111/0001-11').lastInsertRowid
  const f2 = insertForn.run('Fornecedor Beta', '22.222.222/0001-22').lastInsertRowid

  // Inserir Produtos
  const insertProd = dbase.prepare(`
    INSERT INTO produtos (sku, nome, preco_custo, preco_venda, estoque_atual, estoque_minimo, fornecedor_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  const produtos = []
  for (let i = 1; i <= 15; i++) {
    const custo = randomInt(20, 100)
    const venda = custo * 2.5
    const id = insertProd.run(`PRD-${1000 + i}`, `Produto Teste ${i}`, custo, venda, randomInt(5, 50), 10, i % 2 === 0 ? f1 : f2).lastInsertRowid
    produtos.push({ id, preco_venda: venda })
  }

  // Inserir Clientes
  const insertCli = dbase.prepare("INSERT INTO clientes (nome, telefone, saldo_vale_troca) VALUES (?, ?, ?)")
  const clientes = []
  for (let i = 1; i <= 10; i++) {
    const id = insertCli.run(`Cliente Teste ${i}`, `(11) 99999-000${i}`, randomInt(0, 50)).lastInsertRowid
    clientes.push(id)
  }

  // Caixa de Hoje
  const insertCaixa = dbase.prepare("INSERT INTO caixas (data_abertura, operador_id, fundo_troco, status) VALUES (?, 1, 100, 'aberto')")
  const dataHoje = new Date().toISOString()
  const caixaHoje = insertCaixa.run(dataHoje).lastInsertRowid

  // Vendas dos últimos 30 dias
  const insertVenda = dbase.prepare(`
    INSERT INTO vendas (numero, data_hora, operador_id, cliente_id, subtotal, desconto, total, status, caixa_id)
    VALUES (?, ?, 1, ?, ?, 0, ?, 'concluida', ?)
  `)
  const insertItem = dbase.prepare(`
    INSERT INTO itens_venda (venda_id, produto_id, quantidade, preco_unitario, desconto_item, subtotal)
    VALUES (?, ?, ?, ?, 0, ?)
  `)
  const insertPag = dbase.prepare(`
    INSERT INTO pagamentos (venda_id, forma, valor, troco)
    VALUES (?, ?, ?, 0)
  `)

  const trintaDiasAtras = new Date()
  trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30)

  const formas = ['dinheiro', 'credito', 'debito', 'pix']

  for (let i = 1; i <= 50; i++) {
    const dataVenda = i > 40 ? new Date().toISOString() : randomDate(trintaDiasAtras, new Date())
    const cli = i % 3 === 0 ? clientes[randomInt(0, clientes.length - 1)] : null
    
    // Escolher produtos
    const numItens = randomInt(1, 3)
    let subtotal = 0
    const itensVendidos = []
    for (let j = 0; j < numItens; j++) {
      const p = produtos[randomInt(0, produtos.length - 1)]
      const qtd = randomInt(1, 2)
      subtotal += p.preco_venda * qtd
      itensVendidos.push({ pid: p.id, qtd, preco: p.preco_venda, total: p.preco_venda * qtd })
    }

    const vendaId = insertVenda.run(`VND-${Math.floor(Math.random() * 100000)}`, dataVenda, cli, subtotal, subtotal, caixaHoje).lastInsertRowid

    for (const item of itensVendidos) {
      insertItem.run(vendaId, item.pid, item.qtd, item.preco, item.total)
    }

    const forma = formas[randomInt(0, formas.length - 1)]
    insertPag.run(vendaId, forma, subtotal)
  }

  db.registrarAudit({ acao: 'MOCK_DATA', modulo: 'Dev', descricao: 'Dados de teste gerados' })
  
  return { sucesso: true }
}

module.exports = { seedDatabase }
