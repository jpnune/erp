const dbModule = require('./electron/database.cjs');
dbModule.inicializar();
const db = dbModule.getDb();

console.log("=== JOAO PAULO RECORD IN SQLITE ===");
console.log(db.prepare("SELECT * FROM usuarios WHERE login = 'joao paulo'").get());

dbModule.autenticar('joao paulo', '123').then(res => {
  console.log("AUTHENTICATE RESULT:", res);
  dbModule.fecharBanco();
});
