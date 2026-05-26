const Database = require('better-sqlite3');
const path = require('path');

// Caminho real do banco de dados na máquina do usuário (Windows)
const dbPath = path.join(process.env.APPDATA, 'erp-lollipop', 'lollipop.db');
const db = new Database(dbPath);

console.log('[Script] Conectado ao banco de dados em:', dbPath);

db.exec('BEGIN TRANSACTION;');
try {
  const joao = db.prepare("SELECT * FROM usuarios WHERE login = 'joao paulo' AND id != 1").get();
  
  if (joao) {
    console.log('[Script] Migrando usuário Joao Paulo (ID ' + joao.id + ') para ID 1 (Master Admin)...');

    // 1. Aponta todos os registros de vendas, caixas, etc. do joao.id para o id 1
    db.prepare("UPDATE vendas SET operador_id = 1 WHERE operador_id = ?").run(joao.id);
    db.prepare("UPDATE caixas SET operador_id = 1 WHERE operador_id = ?").run(joao.id);
    db.prepare("UPDATE mov_estoque SET usuario_id = 1 WHERE usuario_id = ?").run(joao.id);
    db.prepare("UPDATE audit_log SET usuario_id = 1 WHERE usuario_id = ?").run(joao.id);
    
    // 2. Renomeia o login do joao antigo para não dar conflito de UNIQUE
    db.prepare("UPDATE usuarios SET login = 'joao_deleted' WHERE id = ?").run(joao.id);
    
    // 3. Atualiza o usuário de ID 1 (o admin original) para ter as credenciais do joao
    db.prepare("UPDATE usuarios SET nome = ?, login = 'joao paulo', email = ?, senha_hash = ?, excluido = 0, ativo = 1 WHERE id = 1").run(joao.nome, joao.email, joao.senha_hash);
    
    // 4. Deleta o registro antigo do joao (não vai dar erro de FK porque já movemos)
    db.prepare("DELETE FROM usuarios WHERE id = ?").run(joao.id);
    
    db.exec("COMMIT;");
    console.log('[Script] Sucesso! Joao Paulo agora é o Administrador Master absoluto (ID 1).');
  } else {
    console.log('[Script] O usuário joao paulo não foi encontrado ou já é o Administrador Master (ID 1).');
  }
} catch(err) {
  db.exec("ROLLBACK;");
  console.error('[Script] Erro ao tentar migrar os dados:', err);
}

const { app } = require('electron');
if (app) {
  app.quit();
} else {
  process.exit(0);
}
