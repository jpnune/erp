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
  const insertCli = dbase.prepare("INSERT INTO clientes (nome, cpf, telefone, email, logradouro, numero, bairro, cidade, cep, saldo_vale_troca, saldo_cashback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
  const mockClientes = [
    { nome: 'Maria Oliveira', cpf: '12345678900', tel: '(11) 98765-4321', email: 'maria.oli@email.com', rua: 'Rua das Flores', num: '123', bairro: 'Centro', cidade: 'São Paulo', cep: '01001-000', vale: 150, cashback: 45.50 },
    { nome: 'João Santos', cpf: '23456789011', tel: '(11) 91234-5678', email: 'joao.santos@email.com', rua: 'Av. Paulista', num: '1500', bairro: 'Bela Vista', cidade: 'São Paulo', cep: '01311-200', vale: 0, cashback: 12.00 },
    { nome: 'Ana Costa', cpf: '34567890122', tel: '(21) 99888-7777', email: 'ana.costa@email.com', rua: 'Rua Barão da Torre', num: '45', bairro: 'Ipanema', cidade: 'Rio de Janeiro', cep: '22411-001', vale: 50, cashback: 8.90 },
    { nome: 'Pedro Souza', cpf: '45678901233', tel: '(31) 98765-0000', email: 'pedro.souza@email.com', rua: 'Rua Fernandes Tourinho', num: '300', bairro: 'Savassi', cidade: 'Belo Horizonte', cep: '30112-000', vale: 0, cashback: 0 },
    { nome: 'Carla Pereira', cpf: '56789012344', tel: '(41) 95555-4444', email: 'carla.p@email.com', rua: 'Rua Desembargador Motta', num: '120', bairro: 'Batel', cidade: 'Curitiba', cep: '80420-190', vale: 200, cashback: 120.00 },
    { nome: 'Lucas Martins', cpf: '67890123455', tel: '(51) 94444-3333', email: 'lucas.m@email.com', rua: 'Rua Padre Chagas', num: '88', bairro: 'Moinhos de Vento', cidade: 'Porto Alegre', cep: '90570-080', vale: 0, cashback: 0 },
    { nome: 'Beatriz Lima', cpf: '78901234566', tel: '(61) 93333-2222', email: 'bia.lima@email.com', rua: 'CLS 405', num: 'Bl B', bairro: 'Asa Sul', cidade: 'Brasília', cep: '70239-520', vale: 75, cashback: 15.30 },
    { nome: 'Ricardo Rocha', cpf: '89012345677', tel: '(71) 92222-1111', email: 'ricardo.r@email.com', rua: 'Rua Anísio Teixeira', num: '10', bairro: 'Itaigara', cidade: 'Salvador', cep: '41815-060', vale: 0, cashback: 0 },
    { nome: 'Julia Alvez', cpf: '90123456788', tel: '(81) 91111-0000', email: 'julia.a@email.com', rua: 'Av. Boa Viagem', num: '500', bairro: 'Boa Viagem', cidade: 'Recife', cep: '51011-000', vale: 30, cashback: 5.00 },
    { nome: 'Fernando Gomes', cpf: '01234567899', tel: '(91) 90000-9999', email: 'fernando.g@email.com', rua: 'Av. Nazaré', num: '200', bairro: 'Nazaré', cidade: 'Belém', cep: '66035-000', vale: 0, cashback: 0 },
  ]

  const clientes = []
  for (const c of mockClientes) {
    const id = insertCli.run(c.nome, c.cpf, c.tel, c.email, c.rua, c.num, c.bairro, c.cidade, c.cep, c.vale, c.cashback).lastInsertRowid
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
