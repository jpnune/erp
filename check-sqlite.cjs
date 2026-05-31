const dbModule = require('./electron/database.cjs');
dbModule.inicializar();
const db = dbModule.getDb();
const tabelas = ['usuarios', 'tamanhos', 'cores', 'categorias', 'marcas', 'fornecedores', 'clientes', 'produtos', 'caixas', 'mov_caixa', 'vendas', 'itens_venda', 'pagamentos', 'mov_estoque', 'mov_vale_troca', 'audit_log'];

tabelas.forEach(t => {
  try {
    const cols = db.prepare(`PRAGMA table_info(${t})`).all();
    const hasAtualizadoEm = cols.some(c => c.name === 'atualizado_em');
    console.log(t, 'has atualizado_em:', hasAtualizadoEm);
  } catch (e) {
    console.log('Error checking', t, e.message);
  }
});
