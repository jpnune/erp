const dbModule = require('./electron/database.cjs');
dbModule.inicializar();
const db = dbModule.getDb();
const configs = db.prepare("SELECT * FROM configuracoes WHERE chave LIKE 'sync_%'").all();
console.log(configs);
