const { Client } = require('pg');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });
let connectionString = process.env.DATABASE_URL;

if (connectionString && connectionString.startsWith('base64:')) {
  connectionString = Buffer.from(connectionString.replace('base64:', ''), 'base64').toString('utf8');
}

const client = new Client({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const tabelas = [
  'usuarios', 'tamanhos', 'cores', 'categorias', 'marcas', 'fornecedores', 
  'clientes', 'produtos', 'caixas', 'mov_caixa', 'vendas', 'itens_venda', 
  'pagamentos', 'mov_estoque', 'mov_vale_troca', 'audit_log', 'configuracoes'
];

async function run() {
  await client.connect();
  for (const tab of tabelas) {
    try {
      await client.query(`ALTER TABLE ${tab} ADD COLUMN atualizado_em TIMESTAMP DEFAULT NOW();`);
      console.log(`Added atualizado_em to ${tab}`);
    } catch (err) {
      if (err.code === '42701') {
        console.log(`Column atualizado_em already exists in ${tab}`);
      } else if (err.code === '42P01') {
        console.log(`Table ${tab} does not exist`);
      } else {
        console.error(`Error for ${tab}:`, err.message);
      }
    }
  }
  await client.end();
  console.log('Done');
}

run();
