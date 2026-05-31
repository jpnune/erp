const dbModule = require('./electron/database.cjs');
dbModule.inicializar();
const res = dbModule.getDb().prepare("SELECT valor FROM configuracoes WHERE chave = 'sync_last_push_produtos'").get();
console.log('sync_last_push_produtos:', res);
