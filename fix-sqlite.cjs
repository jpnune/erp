const dbModule = require('./electron/database.cjs');
dbModule.inicializar();
const db = dbModule.getDb();
const tables = ['tamanhos', 'cores', 'categorias', 'marcas', 'fornecedores', 'clientes', 'produtos', 'caixas', 'mov_caixa', 'vendas', 'itens_venda', 'pagamentos', 'mov_estoque', 'mov_vale_troca'];

tables.forEach(t => {
  try {
    db.prepare('ALTER TABLE ' + t + ' ADD COLUMN atualizado_em TEXT').run();
    db.prepare("UPDATE " + t + " SET atualizado_em = datetime('now', 'localtime') WHERE atualizado_em IS NULL").run();
    console.log('Added to', t);
  } catch (e) {
    console.log(t, e.message);
  }
});
