// API helper — abstrai a comunicação com o Electron
// Quando roda no navegador (dev sem Electron), usa mock data

// === TEST SWITCH ===
// Mude para TRUE para forçar o uso do mock data mesmo no Electron
const FORCE_TEST_MODE = false 

import { logger } from './logger'

// === IPC SHIELD — VARIÁVEIS DE SESSÃO DO FRONTEND ===
let SHIELD_TOKEN: string | null = null;
let SHIELD_KEY: string | null = null;

try {
  if (
    typeof window !== 'undefined' &&
    (window as any).electronAPI !== undefined &&
    typeof (window as any).electronAPI.getShieldKeys === 'function'
  ) {
    const keys = (window as any).electronAPI.getShieldKeys();
    if (keys) {
      SHIELD_TOKEN = keys.token;
      SHIELD_KEY = keys.key;
    }
  }
} catch (e) {
  console.error('[IPC SHIELD] Erro ao recuperar chaves criptográficas no boot:', e);
}

/**
 * Gera uma assinatura digital HMAC-SHA256 usando a Web Crypto API nativa
 */
async function gerarAssinaturaHMAC(keyStr: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const keyData = enc.encode(keyStr);
  const msgData = enc.encode(message);
  
  const cryptoKey = await window.crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: { name: "SHA-256" } },
    false,
    ["sign"]
  );
  
  const signatureBuffer = await window.crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    msgData
  );
  
  return Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizarDados(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizarDados(item));
  }
  const clone = { ...obj };
  const sensitiveKeys = ['senha', 'senha_hash', 'novasenha', 'novasenhamestra', 'novasenhaconfig', 'senhaconfig', 'password'];
  for (const key of Object.keys(clone)) {
    if (sensitiveKeys.includes(key.toLowerCase())) {
      clone[key] = '[REDACTED]';
    } else if (typeof clone[key] === 'object' && clone[key] !== null) {
      clone[key] = sanitizarDados(clone[key]);
    }
  }
  return clone;
}

// Verifica se está rodando dentro do Electron (avaliado a cada chamada)
function checkIsElectron(): boolean {
  return typeof window !== 'undefined' && 
         (window as any).electronAPI !== undefined &&
         typeof (window as any).electronAPI.invoke === 'function'
}

export async function invoke<T = unknown>(canal: string, dados?: any): Promise<T> {
  const isElectron = checkIsElectron()
  
  logger.info('IPC', `Chamando: ${canal} | Electron: ${isElectron}`, sanitizarDados(dados))
  
  if (isElectron && !FORCE_TEST_MODE) {
    try {
      let envelope = dados;
      
      // Se as chaves estiverem disponíveis em memória segura, assina o payload (IPC Shield ativo)
      if (SHIELD_TOKEN && SHIELD_KEY) {
        const timestamp = Date.now();
        const payloadStr = JSON.stringify(dados || {});
        const message = `${canal}:${timestamp}:${payloadStr}`;
        const assinatura = await gerarAssinaturaHMAC(SHIELD_KEY, message);
        
        envelope = {
          __shield: true,
          token: SHIELD_TOKEN,
          timestamp,
          assinatura,
          dados
        };
      }
      
      const res = await (window as any).electronAPI.invoke(canal, envelope)
      return res as T
    } catch (err) {
      console.error(`Erro IPC em ${canal}:`, err)
      throw err
    }
  }
  
  // Mock para desenvolvimento no navegador sem Electron
  logger.warn('IPC', `Mock Mode ativo: ${canal}`, sanitizarDados(dados))
  await new Promise(r => setTimeout(r, 100))
  const res = mockHandler(canal, dados)
  logger.info('IPC', `Mock Resposta: ${canal}`, sanitizarDados(res))
  return res as T
}

// ─── Estado do Mock em Memória (Stateful Mock) ───────────────────────────────

const mockDB = {
  config: { nome_loja: 'Loja Lollipop (Test Mode)', telefone_loja: '(11) 9999-9999', endereco_loja: 'Rua Mock, 123' },
  usuarios: [
    { id: 1, nome: 'Administrador', login: 'adm', perfil: 'admin', ativo: 1, criado_em: new Date().toISOString() },
    { id: 2, nome: 'Admin (Mock)', login: 'admin', perfil: 'admin', ativo: 1, criado_em: new Date().toISOString() },
    { id: 3, nome: 'Admin Alias (Mock)', login: 'dm', perfil: 'admin', ativo: 1, criado_em: new Date().toISOString() },
    { id: 4, nome: 'Paulo (Gerente Mock)', login: 'paulo', perfil: 'gerente', ativo: 1, criado_em: new Date().toISOString() },
    { id: 5, nome: 'Vendedor (Mock)', login: 'vendedor', perfil: 'vendedor', ativo: 1, criado_em: new Date().toISOString() }
  ],
  produtos: [
    { id: 1, codigo_barras: '789123456001', nome: 'Camiseta Básica P', sku: 'CB-001', preco_venda: 50, preco_custo: 20, estoque_atual: 45, estoque_minimo: 10, estoque_alerta: 15, cor: 'Branco', tamanho: 'P', categoria: 'Básicos', ativo: 1 },
    { id: 2, codigo_barras: '789123456002', nome: 'Calça Jeans M', sku: 'CJ-002', preco_venda: 150, preco_custo: 80, estoque_atual: 12, estoque_minimo: 15, estoque_alerta: 20, cor: 'Azul', tamanho: 'M', categoria: 'Jeans', ativo: 1 },
    { id: 3, codigo_barras: '789123456003', nome: 'Saia Midi Floral', sku: 'SM-003', preco_venda: 89, preco_custo: 35, estoque_atual: 8, estoque_minimo: 5, estoque_alerta: 10, cor: 'Estampado', tamanho: 'G', categoria: 'Saias', ativo: 1 },
    { id: 4, codigo_barras: '789123456004', nome: 'Vestido Curto Verão', sku: 'VC-004', preco_venda: 120, preco_custo: 55, estoque_atual: 25, estoque_minimo: 8, estoque_alerta: 12, cor: 'Amarelo', tamanho: 'M', categoria: 'Vestidos', ativo: 1 },
    { id: 5, codigo_barras: '789123456005', nome: 'Blusa Gola Alta', sku: 'BG-005', preco_venda: 45, preco_custo: 18, estoque_atual: 3, estoque_minimo: 10, estoque_alerta: 15, cor: 'Preto', tamanho: 'P', categoria: 'Blusas', ativo: 1 },
    { id: 6, codigo_barras: '789123456006', nome: 'Jaqueta Couro Eco', sku: 'JC-006', preco_venda: 250, preco_custo: 110, estoque_atual: 15, estoque_minimo: 5, estoque_alerta: 8, cor: 'Marrom', tamanho: 'G', categoria: 'Casacos', ativo: 1 },
    { id: 7, codigo_barras: '789123456007', nome: 'Shorts Alfaiataria', sku: 'SA-007', preco_venda: 75, preco_custo: 30, estoque_atual: 40, estoque_minimo: 12, estoque_alerta: 18, cor: 'Bege', tamanho: 'M', categoria: 'Shorts', ativo: 1 },
    { id: 8, codigo_barras: '789123456008', nome: 'Regata Silk', sku: 'RS-008', preco_venda: 35, preco_custo: 12, estoque_atual: 60, estoque_minimo: 20, estoque_alerta: 30, cor: 'Cinza', tamanho: 'G', categoria: 'Básicos', ativo: 1 },
    { id: 9, codigo_barras: '789123456009', nome: 'Cardigan Tricô', sku: 'CT-009', preco_venda: 110, preco_custo: 48, estoque_atual: 7, estoque_minimo: 10, estoque_alerta: 15, cor: 'Vinho', tamanho: 'M', categoria: 'Casacos', ativo: 1 },
    { id: 10, codigo_barras: '789123456010', nome: 'Calça Pantalona', sku: 'CP-010', preco_venda: 180, preco_custo: 75, estoque_atual: 22, estoque_minimo: 10, estoque_alerta: 15, cor: 'Verde', tamanho: 'G', categoria: 'Calças', ativo: 1 },
    { id: 11, codigo_barras: '789123456011', nome: 'Camisa Linho', sku: 'CL-011', preco_venda: 140, preco_custo: 62, estoque_atual: 18, estoque_minimo: 8, estoque_alerta: 12, cor: 'Cru', tamanho: 'M', categoria: 'Camisas', ativo: 1 },
    { id: 12, codigo_barras: '789123456012', nome: 'Top Cropped', sku: 'TC-012', preco_venda: 30, preco_custo: 10, estoque_atual: 55, estoque_minimo: 15, estoque_alerta: 25, cor: 'Rosa', tamanho: 'P', categoria: 'Tops', ativo: 1 },
    { id: 13, codigo_barras: '789123456013', nome: 'Macacão Longo', sku: 'ML-013', preco_venda: 210, preco_custo: 95, estoque_atual: 4, estoque_minimo: 5, estoque_alerta: 10, cor: 'Preto', tamanho: 'G', categoria: 'Macacões', ativo: 1 },
    { id: 14, codigo_barras: '789123456014', nome: 'Body Renda', sku: 'BR-014', preco_venda: 85, preco_custo: 32, estoque_atual: 30, estoque_minimo: 10, estoque_alerta: 15, cor: 'Branco', tamanho: 'M', categoria: 'Moda Íntima', ativo: 1 },
    { id: 15, codigo_barras: '789123456015', nome: 'T-Shirt Estampada', sku: 'TE-015', preco_venda: 55, preco_custo: 22, estoque_atual: 10, estoque_minimo: 15, estoque_alerta: 20, cor: 'Azul Marinho', tamanho: 'P', categoria: 'Básicos', ativo: 1 },
    { id: 16, codigo_barras: '789123456016', nome: 'Bermuda Sarja', sku: 'BS-016', preco_venda: 95, preco_custo: 40, estoque_atual: 28, estoque_minimo: 12, estoque_alerta: 18, cor: 'Caqui', tamanho: '42', categoria: 'Bermudas', ativo: 1 },
    { id: 17, codigo_barras: '789123456017', nome: 'Suéter Gola V', sku: 'SG-017', preco_venda: 130, preco_custo: 58, estoque_atual: 5, estoque_minimo: 10, estoque_alerta: 15, cor: 'Cinza Mescla', tamanho: 'G', categoria: 'Casacos', ativo: 1 },
    { id: 18, codigo_barras: '789123456018', nome: 'Saia Plissada', sku: 'SP-018', preco_venda: 115, preco_custo: 50, estoque_atual: 14, estoque_minimo: 8, estoque_alerta: 12, cor: 'Coral', tamanho: 'M', categoria: 'Saias', ativo: 1 },
    { id: 19, codigo_barras: '789123456019', nome: 'Colete Puffer', sku: 'CP-019', preco_venda: 160, preco_custo: 72, estoque_atual: 9, estoque_minimo: 6, estoque_alerta: 10, cor: 'Preto', tamanho: 'M', categoria: 'Casacos', ativo: 1 },
    { id: 20, codigo_barras: '789123456020', nome: 'Legging Fitness', sku: 'LF-020', preco_venda: 70, preco_custo: 28, estoque_atual: 42, estoque_minimo: 20, estoque_alerta: 30, cor: 'Grafite', tamanho: 'G', categoria: 'Fitness', ativo: 1 },
    { id: 21, codigo_barras: '789123456021', nome: 'Top Fitness', sku: 'TF-021', preco_venda: 40, preco_custo: 15, estoque_atual: 38, estoque_minimo: 15, estoque_alerta: 25, cor: 'Azul Royal', tamanho: 'M', categoria: 'Fitness', ativo: 1 },
    { id: 22, codigo_barras: '789123456022', nome: 'Blazer Estruturado', sku: 'BE-022', preco_venda: 280, preco_custo: 130, estoque_atual: 6, estoque_minimo: 5, estoque_alerta: 10, cor: 'Nude', tamanho: 'P', categoria: 'Blazers', ativo: 1 },
    { id: 23, codigo_barras: '789123456023', nome: 'Camiseta Longline', sku: 'CL-023', preco_venda: 65, preco_custo: 25, estoque_atual: 20, estoque_minimo: 15, estoque_alerta: 22, cor: 'Off-White', tamanho: 'G', categoria: 'Básicos', ativo: 1 },
    { id: 24, codigo_barras: '789123456024', nome: 'Calça Cargo', sku: 'CC-024', preco_venda: 195, preco_custo: 85, estoque_atual: 11, estoque_minimo: 8, estoque_alerta: 14, cor: 'Oliva', tamanho: 'M', categoria: 'Calças', ativo: 1 },
    { id: 25, codigo_barras: '789123456025', nome: 'Vestido Longo Boho', sku: 'VL-025', preco_venda: 230, preco_custo: 105, estoque_atual: 3, estoque_minimo: 5, estoque_alerta: 8, cor: 'Terra', tamanho: 'U', categoria: 'Vestidos', ativo: 1 },
    { id: 26, codigo_barras: '789123456026', nome: 'Camisa Xadrez', sku: 'CX-026', preco_venda: 125, preco_custo: 52, estoque_atual: 16, estoque_minimo: 10, estoque_alerta: 15, cor: 'Vermelho/Preto', tamanho: 'G', categoria: 'Camisas', ativo: 1 },
    { id: 27, codigo_barras: '789123456027', nome: 'Shorts Jeans Destroyed', sku: 'SJ-027', preco_venda: 85, preco_custo: 38, estoque_atual: 24, estoque_minimo: 12, estoque_alerta: 20, cor: 'Celeste', tamanho: '38', categoria: 'Jeans', ativo: 1 },
    { id: 28, codigo_barras: '789123456028', nome: 'Kimono Estampado', sku: 'KE-028', preco_venda: 95, preco_custo: 42, estoque_atual: 13, estoque_minimo: 6, estoque_alerta: 10, cor: 'Multicolor', tamanho: 'U', categoria: 'Acessórios', ativo: 1 },
    { id: 29, codigo_barras: '789123456029', nome: 'Blusa Crepe', sku: 'BC-029', preco_venda: 78, preco_custo: 30, estoque_atual: 19, estoque_minimo: 12, estoque_alerta: 18, cor: 'Lilás', tamanho: 'P', categoria: 'Blusas', ativo: 1 },
    { id: 30, codigo_barras: '789123456030', nome: 'Pantacourt Listrada', sku: 'PL-030', preco_venda: 145, preco_custo: 65, estoque_atual: 7, estoque_minimo: 8, estoque_alerta: 12, cor: 'P&B', tamanho: 'M', categoria: 'Calças', ativo: 1 },
    { id: 31, codigo_barras: '789123456031', nome: 'Jaqueta Bomber', sku: 'JB-031', preco_venda: 190, preco_custo: 82, estoque_atual: 10, estoque_minimo: 5, estoque_alerta: 10, cor: 'Satin Rose', tamanho: 'G', categoria: 'Casacos', ativo: 1 },
    { id: 32, codigo_barras: '789123456032', nome: 'Regata Cetim', sku: 'RC-032', preco_venda: 58, preco_custo: 22, estoque_atual: 26, estoque_minimo: 15, estoque_alerta: 22, cor: 'Champagne', tamanho: 'M', categoria: 'Blusas', ativo: 1 },
    { id: 33, codigo_barras: '789123456033', nome: 'Moletom Canguru', sku: 'MC-033', preco_venda: 165, preco_custo: 75, estoque_atual: 33, estoque_minimo: 10, estoque_alerta: 18, cor: 'Chumbo', tamanho: 'GG', categoria: 'Casacos', ativo: 1 },
    { id: 34, codigo_barras: '789123456034', nome: 'Calça Clochard', sku: 'CC-034', preco_venda: 175, preco_custo: 78, estoque_atual: 8, estoque_minimo: 8, estoque_alerta: 12, cor: 'Caramelo', tamanho: 'P', categoria: 'Calças', ativo: 1 },
    { id: 35, codigo_barras: '789123456035', nome: 'Tricô Oversized', sku: 'TO-035', preco_venda: 215, preco_custo: 98, estoque_atual: 4, estoque_minimo: 5, estoque_alerta: 8, cor: 'Mostarda', tamanho: 'U', categoria: 'Casacos', ativo: 1 },
    { id: 36, codigo_barras: '789123456036', nome: 'Blusa Ciganinha', sku: 'BC-036', preco_venda: 68, preco_custo: 25, estoque_atual: 21, estoque_minimo: 10, estoque_alerta: 15, cor: 'Azul Bebê', tamanho: 'M', categoria: 'Blusas', ativo: 1 },
    { id: 37, codigo_barras: '789123456037', nome: 'Saia Lápis', sku: 'SL-037', preco_venda: 98, preco_custo: 42, estoque_atual: 12, estoque_minimo: 10, estoque_alerta: 15, cor: 'Bordô', tamanho: 'M', categoria: 'Saias', ativo: 1 },
    { id: 38, codigo_barras: '789123456038', nome: 'Biquíni Ripple', sku: 'BR-038', preco_venda: 135, preco_custo: 60, estoque_atual: 17, estoque_minimo: 8, estoque_alerta: 14, cor: 'Turquesa', tamanho: 'G', categoria: 'Moda Praia', ativo: 1 },
    { id: 39, codigo_barras: '789123456039', nome: 'Saída de Praia', sku: 'SP-039', preco_venda: 75, preco_custo: 32, estoque_atual: 11, estoque_minimo: 5, estoque_alerta: 10, cor: 'Branco', tamanho: 'U', categoria: 'Moda Praia', ativo: 1 },
    { id: 40, codigo_barras: '789123456040', nome: 'Blusa Canelada', sku: 'BC-040', preco_venda: 48, preco_custo: 18, estoque_atual: 50, estoque_minimo: 20, estoque_alerta: 35, cor: 'Terracota', tamanho: 'P', categoria: 'Básicos', ativo: 1 },
    { id: 41, codigo_barras: '789123456041', nome: 'Macacão Pantacourt', sku: 'MP-041', preco_venda: 185, preco_custo: 82, estoque_atual: 6, estoque_minimo: 5, estoque_alerta: 8, cor: 'Azul Petróleo', tamanho: 'M', categoria: 'Macacões', ativo: 1 },
    { id: 42, codigo_barras: '789123456042', nome: 'Parka Militar', sku: 'PM-042', preco_venda: 260, preco_custo: 115, estoque_atual: 8, estoque_minimo: 5, estoque_alerta: 10, cor: 'Verde Musgo', tamanho: 'G', categoria: 'Casacos', ativo: 1 },
    { id: 43, codigo_barras: '789123456043', nome: 'Top Transpassado', sku: 'TT-043', preco_venda: 45, preco_custo: 16, estoque_atual: 35, estoque_minimo: 15, estoque_alerta: 25, cor: 'Fúcsia', tamanho: 'P', categoria: 'Tops', ativo: 1 },
    { id: 44, codigo_barras: '789123456044', nome: 'Calça Slouchy', sku: 'CS-044', preco_venda: 205, preco_custo: 90, estoque_atual: 9, estoque_minimo: 6, estoque_alerta: 12, cor: 'Jeans Claro', tamanho: '40', categoria: 'Jeans', ativo: 1 },
    { id: 45, codigo_barras: '789123456045', nome: 'Chemise Linho', sku: 'CL-045', preco_venda: 195, preco_custo: 85, estoque_atual: 5, estoque_minimo: 8, estoque_alerta: 12, cor: 'Areia', tamanho: 'G', categoria: 'Vestidos', ativo: 1 },
    { id: 46, codigo_barras: '789123456046', nome: 'Camiseta Dry Fit', sku: 'CD-046', preco_venda: 75, preco_custo: 30, estoque_atual: 27, estoque_minimo: 15, estoque_alerta: 22, cor: 'Limão', tamanho: 'M', categoria: 'Fitness', ativo: 1 },
    { id: 47, codigo_barras: '789123456047', nome: 'Bermuda Ciclista', sku: 'BC-047', preco_venda: 55, preco_custo: 22, estoque_atual: 19, estoque_minimo: 10, estoque_alerta: 15, cor: 'Roxo', tamanho: 'G', categoria: 'Fitness', ativo: 1 },
    { id: 48, codigo_barras: '789123456048', nome: 'Blusa Ombro a Ombro', sku: 'BO-048', preco_venda: 82, preco_custo: 35, estoque_atual: 14, estoque_minimo: 8, estoque_alerta: 12, cor: 'Amarelo Pastel', tamanho: 'M', categoria: 'Blusas', ativo: 1 },
    { id: 49, codigo_barras: '789123456049', nome: 'Saia de Couro', sku: 'SC-049', preco_venda: 170, preco_custo: 78, estoque_atual: 2, estoque_minimo: 5, estoque_alerta: 8, cor: 'Vinho', tamanho: 'P', categoria: 'Saias', ativo: 1 },
    { id: 50, codigo_barras: '789123456050', nome: 'Vestido Envelope', sku: 'VE-050', preco_venda: 155, preco_custo: 68, estoque_atual: 12, estoque_minimo: 10, estoque_alerta: 15, cor: 'Verde Bandeira', tamanho: 'G', categoria: 'Vestidos', ativo: 1 },
  ],
  clientes: [
    { id: 1, nome: 'Maria Oliveira', cpf: '12345678900', telefone: '(11) 98765-4321', email: 'maria.oli@email.com', logradouro: 'Rua das Flores', numero: '123', bairro: 'Centro', cidade: 'São Paulo', cep: '01001-000', saldo_vale_troca: 150, criado_em: new Date().toISOString() },
    { id: 2, nome: 'João Santos', cpf: '23456789011', telefone: '(11) 91234-5678', email: 'joao.santos@email.com', logradouro: 'Av. Paulista', numero: '1500', bairro: 'Bela Vista', cidade: 'São Paulo', cep: '01311-200', saldo_vale_troca: 0, criado_em: new Date().toISOString() },
    { id: 3, nome: 'Ana Costa', cpf: '34567890122', telefone: '(21) 99888-7777', email: 'ana.costa@email.com', logradouro: 'Rua Barão da Torre', numero: '45', bairro: 'Ipanema', cidade: 'Rio de Janeiro', cep: '22411-001', saldo_vale_troca: 50, criado_em: new Date().toISOString() },
    { id: 4, nome: 'Pedro Souza', cpf: '45678901233', telefone: '(31) 98765-0000', email: 'pedro.souza@email.com', logradouro: 'Rua Fernandes Tourinho', numero: '300', bairro: 'Savassi', cidade: 'Belo Horizonte', cep: '30112-000', saldo_vale_troca: 0, criado_em: new Date().toISOString() },
    { id: 5, nome: 'Carla Pereira', cpf: '56789012344', telefone: '(41) 95555-4444', email: 'carla.p@email.com', logradouro: 'Rua Desembargador Motta', numero: '120', bairro: 'Batel', cidade: 'Curitiba', cep: '80420-190', saldo_vale_troca: 200, criado_em: new Date().toISOString() },
    { id: 6, nome: 'Lucas Martins', cpf: '67890123455', telefone: '(51) 94444-3333', email: 'lucas.m@email.com', logradouro: 'Rua Padre Chagas', numero: '88', bairro: 'Moinhos de Vento', cidade: 'Porto Alegre', cep: '90570-080', saldo_vale_troca: 0, criado_em: new Date().toISOString() },
    { id: 7, nome: 'Beatriz Lima', cpf: '78901234566', telefone: '(61) 93333-2222', email: 'bia.lima@email.com', logradouro: 'CLS 405', numero: 'Bl B', bairro: 'Asa Sul', cidade: 'Brasília', cep: '70239-520', saldo_vale_troca: 75, criado_em: new Date().toISOString() },
    { id: 8, nome: 'Ricardo Rocha', cpf: '89012345677', telefone: '(71) 92222-1111', email: 'ricardo.r@email.com', logradouro: 'Rua Anísio Teixeira', numero: '10', bairro: 'Itaigara', cidade: 'Salvador', cep: '41815-060', saldo_vale_troca: 0, criado_em: new Date().toISOString() },
    { id: 9, nome: 'Julia Alvez', cpf: '90123456788', telefone: '(81) 91111-0000', email: 'julia.a@email.com', logradouro: 'Av. Boa Viagem', numero: '500', bairro: 'Boa Viagem', cidade: 'Recife', cep: '51011-000', saldo_vale_troca: 30, criado_em: new Date().toISOString() },
    { id: 10, nome: 'Fernando Gomes', cpf: '01234567899', telefone: '(91) 90000-9999', email: 'fernando.g@email.com', logradouro: 'Av. Nazaré', numero: '200', bairro: 'Nazaré', cidade: 'Belém', cep: '66035-000', saldo_vale_troca: 0, criado_em: new Date().toISOString() },
  ],
  fornecedores: [
    { id: 1, nome: 'Distribuidora Doce Sabor', cnpj: '11.111.111/0001-11', contato: 'Marcos Doce', telefone: '(11) 3333-1111', email: 'vendas@docesabor.com.br', endereco: 'Galpão Principal', logradouro: 'Rua dos Doces', numero: '100', bairro: 'Vila Açucarada', cidade: 'São Paulo', estado: 'SP', cep: '01010-000', condicoes_pagamento: '30/60 dias', formas_pagamento: 'Boleto, Pix', ativo: 1 },
    { id: 2, nome: 'Lollipop Indústria', cnpj: '22.222.222/0001-22', contato: 'Ana Loli', telefone: '(11) 3333-2222', email: 'contato@lollipop.ind.br', endereco: 'Próximo à estação', logradouro: 'Av. Industrial', numero: '500', bairro: 'Distrito Alpha', cidade: 'São Paulo', estado: 'SP', cep: '02020-000', condicoes_pagamento: 'À vista', formas_pagamento: 'Pix, Transferência', ativo: 1 },
    { id: 3, nome: 'Artigos de Festa Alegria', cnpj: '33.333.333/0001-33', contato: 'Roberto Festa', telefone: '(21) 2222-3333', email: 'comercial@alegriafestas.com', endereco: 'Loja 01', logradouro: 'Rua da Alegria', numero: '45', bairro: 'Lapa', cidade: 'Rio de Janeiro', estado: 'RJ', cep: '20210-000', condicoes_pagamento: '15 dias', formas_pagamento: 'Boleto', ativo: 1 },
    { id: 4, nome: 'Embalagens Prime', cnpj: '44.444.444/0001-44', contato: 'Carla Pack', telefone: '(41) 3030-4444', email: 'atendimento@primepack.com', endereco: 'Setor de Carga', logradouro: 'Rua das Caixas', numero: '88', bairro: 'Cidade Industrial', cidade: 'Curitiba', estado: 'PR', cep: '80800-000', condicoes_pagamento: '30 dias', formas_pagamento: 'Boleto, Cartão', ativo: 1 },
    { id: 5, nome: 'Brinquedos & Cia', cnpj: '55.555.555/0001-55', contato: 'Sérgio Toys', telefone: '(31) 3434-5555', email: 'vendas@toyscia.com.br', endereco: 'Bloco B', logradouro: 'Rua do Lazer', numero: '200', bairro: 'Savassi', cidade: 'Belo Horizonte', estado: 'MG', cep: '30310-000', condicoes_pagamento: '60 dias', formas_pagamento: 'Boleto', ativo: 1 },
    { id: 6, nome: 'Importadora Global', cnpj: '66.666.666/0001-66', contato: 'John Global', telefone: '(11) 4004-6666', email: 'import@globalimp.com', endereco: 'Armazém 4', logradouro: 'Porto Seco', numero: '10', bairro: 'Jaguaré', cidade: 'São Paulo', estado: 'SP', cep: '05050-000', condicoes_pagamento: 'Antecipado', formas_pagamento: 'Pix, Ted', ativo: 1 },
    { id: 7, nome: 'Papelaria Criativa', cnpj: '77.777.777/0001-77', contato: 'Bia Papel', telefone: '(51) 3232-7777', email: 'contato@papelcriativa.com', endereco: 'Sala 302', logradouro: 'Rua das Letras', numero: '12', bairro: 'Moinhos de Vento', cidade: 'Porto Alegre', estado: 'RS', cep: '90900-000', condicoes_pagamento: '21 dias', formas_pagamento: 'Boleto', ativo: 1 },
    { id: 8, nome: 'Logística Express', cnpj: '88.888.888/0001-88', contato: 'Fábio Transp', telefone: '(19) 3838-8888', email: 'fretes@logexpress.com', endereco: 'Pátio 2', logradouro: 'Rodovia Anhanguera', numero: 'KM 100', bairro: 'Swiss Park', cidade: 'Campinas', estado: 'SP', cep: '13013-000', condicoes_pagamento: 'Mensal', formas_pagamento: 'Boleto, Pix', ativo: 1 },
    { id: 9, nome: 'Suprimentos ERP', cnpj: '99.999.999/0001-99', contato: 'Marcela Soft', telefone: '(48) 3333-9999', email: 'suporte@erpsoft.com', endereco: 'Prédio Inovação', logradouro: 'Tecnoparque', numero: 'Bl A', bairro: 'Itacorubi', cidade: 'Florianópolis', estado: 'SC', cep: '88000-000', condicoes_pagamento: 'Anual', formas_pagamento: 'Cartão, Pix', ativo: 1 },
    { id: 10, nome: 'Tech Lollipop Soluções', cnpj: '00.000.000/0001-00', contato: 'Igor Tech', telefone: '(11) 5555-0000', email: 'contato@techloli.com', endereco: 'Andar 15', logradouro: 'Cyber Street', numero: '101', bairro: 'Pinheiros', cidade: 'São Paulo', estado: 'SP', cep: '05400-000', condicoes_pagamento: '30/60/90 dias', formas_pagamento: 'Boleto, Pix', ativo: 1 },
  ],
  caixa: null as any,
  vendas: [] as any[],
  auditLog: [] as any[],
  movimentacoes: [] as any[],
  tamanhos: [
    { id: 1, nome: 'P' }, { id: 2, nome: 'M' }, { id: 3, nome: 'G' }, { id: 4, nome: 'GG' },
    { id: 5, nome: 'Único' }, { id: 6, nome: '36' }, { id: 7, nome: '38' }, { id: 8, nome: '40' },
    { id: 9, nome: '42' }, { id: 10, nome: '44' }, { id: 11, nome: '46' }
  ] as any[],
  cores: [
    { id: 1, nome: 'Preto' }, { id: 2, nome: 'Branco' }, { id: 3, nome: 'Vermelho' },
    { id: 4, nome: 'Azul' }, { id: 5, nome: 'Verde' }, { id: 6, nome: 'Rosa' },
    { id: 7, nome: 'Amarelo' }, { id: 8, nome: 'Cinza' }
  ] as any[],
  categorias: [
    { id: 1, nome: 'Masculino' }, { id: 2, nome: 'Feminino' },
    { id: 3, nome: 'Infantil' }, { id: 4, nome: 'Acessórios' }
  ] as any[],
  marcas: [
    { id: 1, nome: 'Lollipop' }, { id: 2, nome: 'Nike' }, { id: 3, nome: 'Adidas' },
    { id: 4, nome: 'Puma' }, { id: 5, nome: 'Zara' }, { id: 6, nome: 'H&M' }
  ] as any[]
}

function mockHandler(canal: string, dados?: any): unknown {
  switch (canal) {
    case 'auth:login': {
      const loginBuscado = dados?.login?.trim()?.toLowerCase() || ''
      const senhaBuscada = dados?.senha?.trim()
      const isAdminLogin = ['adm', 'admin', 'dm'].includes(loginBuscado)
      const user = mockDB.usuarios.find(u => 
        u.login.toLowerCase() === loginBuscado || 
        (isAdminLogin && ['adm', 'admin', 'dm'].includes(u.login.toLowerCase()))
      )
      if (user) {
        // Aceita senhas padrão ou a senha de teste do mock
        if (senhaBuscada === '123' || senhaBuscada === 'admin123' || senhaBuscada === 'gerente123') {
          return { sucesso: true, usuario: user }
        }
      }
      return { sucesso: false, erro: 'Usuário ou senha inválidos (Mock)' }
    }
    // Atributos de Produtos
    case 'tamanhos:listar':
      return [...mockDB.tamanhos]
    case 'tamanhos:criar': {
      const { nome } = dados || {}
      if (!nome) return { sucesso: false, erro: 'Nome é obrigatório' }
      if (mockDB.tamanhos.some(t => t.nome.toLowerCase() === nome.toLowerCase())) {
        return { sucesso: false, erro: 'Tamanho já cadastrado' }
      }
      const novo = { id: mockDB.tamanhos.length + 1, nome }
      mockDB.tamanhos.push(novo)
      return { sucesso: true, id: novo.id }
    }

    case 'cores:listar':
      return [...mockDB.cores]
    case 'cores:criar': {
      const { nome } = dados || {}
      if (!nome) return { sucesso: false, erro: 'Nome é obrigatório' }
      if (mockDB.cores.some(c => c.nome.toLowerCase() === nome.toLowerCase())) {
        return { sucesso: false, erro: 'Cor já cadastrada' }
      }
      const novo = { id: mockDB.cores.length + 1, nome }
      mockDB.cores.push(novo)
      return { sucesso: true, id: novo.id }
    }

    case 'categorias:listar':
      return [...mockDB.categorias]
    case 'categorias:criar': {
      const { nome } = dados || {}
      if (!nome) return { sucesso: false, erro: 'Nome é obrigatório' }
      if (mockDB.categorias.some(c => c.nome.toLowerCase() === nome.toLowerCase())) {
        return { sucesso: false, erro: 'Categoria já cadastrada' }
      }
      const novo = { id: mockDB.categorias.length + 1, nome }
      mockDB.categorias.push(novo)
      return { sucesso: true, id: novo.id }
    }

    case 'marcas:listar':
      return [...mockDB.marcas]
    case 'marcas:criar': {
      const { nome } = dados || {}
      if (!nome) return { sucesso: false, erro: 'Nome é obrigatório' }
      if (mockDB.marcas.some(m => m.nome.toLowerCase() === nome.toLowerCase())) {
        return { sucesso: false, erro: 'Marca já cadastrada' }
      }
      const novo = { id: mockDB.marcas.length + 1, nome }
      mockDB.marcas.push(novo)
      return { sucesso: true, id: novo.id }
    }

    // Produtos
    case 'produtos:listar':
      return [...mockDB.produtos]
    case 'produtos:buscar':
      if (dados?.termo) {
        const t = String(dados.termo).toLowerCase()
        return mockDB.produtos.filter(p => 
          p.nome.toLowerCase().includes(t) || 
          p.sku.toLowerCase().includes(t) || 
          (p.codigo_barras && String(p.codigo_barras).toLowerCase().includes(t))
        )
      }
      return [...mockDB.produtos]
    case 'produtos:buscar-barras':
      return mockDB.produtos.find(p => p.codigo_barras === dados?.codigo) || null
    case 'produtos:criar':
      const np = { id: Date.now(), ...dados, ativo: 1 }
      mockDB.produtos.push(np)
      return { sucesso: true, id: np.id }
    case 'produtos:atualizar':
      const pIdx = mockDB.produtos.findIndex(p => p.id === dados.id)
      if (pIdx >= 0) mockDB.produtos[pIdx] = { ...mockDB.produtos[pIdx], ...dados.dados }
      return { sucesso: true }
    
    // Clientes
    case 'clientes:listar':
      return [...mockDB.clientes]
    case 'clientes:criar':
      const nc = { id: Date.now(), ...dados, saldo_vale_troca: 0 }
      mockDB.clientes.push(nc)
      return { sucesso: true, id: nc.id }
    case 'clientes:atualizar':
      const cIdx = mockDB.clientes.findIndex(c => c.id === dados.id)
      if (cIdx >= 0) mockDB.clientes[cIdx] = { ...mockDB.clientes[cIdx], ...dados.dados }
      return { sucesso: true }
    case 'clientes:historico-compras':
      const cid = typeof dados === 'object' ? dados.clienteId : dados
      return mockDB.vendas.filter((v: any) => v.cliente_id === cid).map((v: any) => ({ id: v.id, numero: v.numero, data_hora: v.data_hora, total: v.total, status: v.status }))
    case 'clientes:adicionarVale': {
      const c = mockDB.clientes.find(cli => cli.id === dados.clienteId)
      if (c) c.saldo_vale_troca += dados.valor
      return { sucesso: true }
    }
    case 'clientes:historico-vale':
      return []

    // Fornecedores
    case 'fornecedores:listar':
      return [...mockDB.fornecedores]
    case 'fornecedores:criar':
      const nf = { id: Date.now(), ...dados, ativo: 1 }
      mockDB.fornecedores.push(nf)
      return { sucesso: true, id: nf.id }
    case 'fornecedores:atualizar':
      const fIdx = mockDB.fornecedores.findIndex(f => f.id === dados.id)
      if (fIdx >= 0) mockDB.fornecedores[fIdx] = { ...mockDB.fornecedores[fIdx], ...dados.dados }
      return { sucesso: true }

    // Caixa e Vendas
    case 'caixa:status':
      return mockDB.caixa
    case 'caixa:abrir':
      mockDB.caixa = { id: 1, data_abertura: new Date().toISOString(), fundo_troco: dados.fundoTroco, status: 'aberto' }
      return { sucesso: true, caixaId: 1 }
    case 'caixa:fechar': {
      const hoje = new Date().toISOString().split('T')[0]
      const vendasHoje = mockDB.vendas.filter((v: any) => v.data_hora.startsWith(hoje) && v.status !== 'cancelada')
      const movHoje = mockDB.movimentacoes.filter((m: any) => m.data_hora.startsWith(hoje))
      
      const totalVendasDinheiro = vendasHoje.reduce((s: number, v: any) => {
        const pagDinheiro = v.pagamentos?.find((p: any) => p.forma === 'dinheiro')
        return s + (pagDinheiro ? pagDinheiro.valor : 0)
      }, 0)
      
      const totalSuprimentos = movHoje.filter((m: any) => m.tipo === 'suprimento').reduce((s: number, m: any) => s + m.valor, 0)
      const totalSangrias = movHoje.filter((m: any) => m.tipo === 'sangria').reduce((s: number, m: any) => s + m.valor, 0)
      const fundoInicial = mockDB.caixa?.fundo_troco || 0
      
      const saldoEsperado = fundoInicial + totalVendasDinheiro + totalSuprimentos - totalSangrias
      const valorContado = dados.valorContado || 0
      const diferenca = valorContado - saldoEsperado

      mockDB.caixa = null
      return { sucesso: true, esperado: saldoEsperado, contado: valorContado, diferenca }
    }
    case 'caixa:sangria':
    case 'caixa:suprimento':
      mockDB.movimentacoes.push({
        id: Date.now(),
        tipo: canal === 'caixa:sangria' ? 'sangria' : 'suprimento',
        valor: dados.valor,
        motivo: dados.motivo,
        data_hora: new Date().toISOString()
      })
      return { sucesso: true }
    
    case 'caixa:resumo': {
      const hoje = new Date().toISOString().split('T')[0]
      const vendasHoje = mockDB.vendas.filter((v: any) => v.data_hora.startsWith(hoje) && v.status !== 'cancelada')
      const movHoje = mockDB.movimentacoes.filter((m: any) => m.data_hora.startsWith(hoje))
      
      const totalVendasDinheiro = vendasHoje.reduce((s: number, v: any) => {
        const valor = v.pagamentos?.filter((p: any) => p.forma === 'dinheiro').reduce((sum: number, p: any) => sum + p.valor, 0) || 0
        return s + valor
      }, 0)

      const totalVendasCredito = vendasHoje.reduce((s: number, v: any) => {
        const valor = v.pagamentos?.filter((p: any) => p.forma === 'credito').reduce((sum: number, p: any) => sum + p.valor, 0) || 0
        return s + valor
      }, 0)

      const totalVendasDebito = vendasHoje.reduce((s: number, v: any) => {
        const valor = v.pagamentos?.filter((p: any) => p.forma === 'debito').reduce((sum: number, p: any) => sum + p.valor, 0) || 0
        return s + valor
      }, 0)

      const totalVendasPix = vendasHoje.reduce((s: number, v: any) => {
        const valor = v.pagamentos?.filter((p: any) => p.forma === 'pix').reduce((sum: number, p: any) => sum + p.valor, 0) || 0
        return s + valor
      }, 0)

      const totalVendasVale = vendasHoje.reduce((s: number, v: any) => {
        const valor = v.pagamentos?.filter((p: any) => p.forma === 'vale').reduce((sum: number, p: any) => sum + p.valor, 0) || 0
        return s + valor
      }, 0)
      
      const totalSuprimentos = movHoje.filter((m: any) => m.tipo === 'suprimento').reduce((s: number, m: any) => s + m.valor, 0)
      const totalSangrias = movHoje.filter((m: any) => m.tipo === 'sangria').reduce((s: number, m: any) => s + m.valor, 0)
      const fundoInicial = mockDB.caixa?.fundo_troco || 0
      
      const saldoDinheiro = fundoInicial + totalVendasDinheiro + totalSuprimentos - totalSangrias
      
      return {
        fundo_inicial: fundoInicial,
        vendas_dinheiro: totalVendasDinheiro,
        vendas_credito: totalVendasCredito,
        vendas_debito: totalVendasDebito,
        vendas_pix: totalVendasPix,
        vendas_vale: totalVendasVale,
        suprimentos: totalSuprimentos,
        sangrias: totalSangrias,
        saldo_dinheiro: saldoDinheiro,
        vendas_total: vendasHoje.reduce((s: number, v: any) => s + v.total, 0)
      }
    }
    
    case 'vendas:criar': {
      const agora = new Date()
      const dia = String(agora.getDate()).padStart(2, '0')
      const mes = String(agora.getMonth() + 1).padStart(2, '0')
      const ano = agora.getFullYear()
      const prefixo = `VND-${dia}${mes}${ano}-`
      const seq = mockDB.vendas.filter((v: any) => v.data_hora.startsWith(agora.toISOString().split('T')[0])).length + 1
      const numero = `${prefixo}${String(seq).padStart(3, '0')}`

      const totalVenda = dados.total || (dados.pagamentos?.reduce((s: number, p: any) => s + p.valor, 0)) || 0
      const nVenda = {
        id: Date.now(), numero, data_hora: agora.toISOString(),
        ...dados, total: totalVenda, status: 'concluida'
      }
      mockDB.vendas.push(nVenda)
      return { sucesso: true, numero: nVenda.numero, vendaId: nVenda.id }
    }
    case 'vendas:listar-hoje':
      return [...mockDB.vendas]
    case 'vendas:buscar':
      return mockDB.vendas.find((v: any) => v.id === dados.vendaId)
    case 'vendas:cancelar':
      const vIdx = mockDB.vendas.findIndex((v: any) => v.id === dados.vendaId)
      if (vIdx >= 0) mockDB.vendas[vIdx].status = 'cancelada'
      return { sucesso: true }
    case 'vendas:relatorio':
      return mockDB.vendas.map((v: any) => ({ ...v, operador_nome: 'Admin (Mock)' }))

    // Dashboard e Config
    case 'dashboard:kpis': {
      const hoje = new Date().toISOString().split('T')[0]
      const vendasHoje = mockDB.vendas.filter((v: any) => v.data_hora.startsWith(hoje) && v.status !== 'cancelada')
      const totalValor = vendasHoje.reduce((s: number, v: any) => s + v.total, 0)
      const ticketMedio = vendasHoje.length > 0 ? totalValor / vendasHoje.length : 0
      const estoqueCritico = mockDB.produtos.filter(p => p.estoque_atual <= p.estoque_minimo).length
      
      return { 
        vendas_dia: vendasHoje.length, 
        valor_dia: totalValor, 
        ticket_medio: ticketMedio, 
        estoque_critico: estoqueCritico, 
        caixa_aberto: !!mockDB.caixa 
      }
    }
    case 'dashboard:vendas-30-dias': {
      const result = []
      const hj = new Date()
      for (let i = 29; i >= 0; i--) {
        const d = new Date()
        d.setDate(hj.getDate() - i)
        const dataStr = d.toISOString().split('T')[0]
        result.push({ 
          data: dataStr, 
          total: Math.floor(Math.random() * 10) + 2, 
          valor: Math.floor(Math.random() * 2000) + 300 
        })
      }
      return result
    }
    case 'dashboard:top-produtos': {
      return mockDB.produtos.slice(0, 5).map((p, i) => ({ 
        nome: p.nome, 
        sku: p.sku, 
        total_vendido: 45 - (i * 5) + Math.floor(Math.random() * 5), 
        total_valor: (45 - (i * 5)) * p.preco_venda 
      }))
    }
    case 'relatorios:estoque':
      return mockDB.produtos.map(p => ({ 
        ...p, 
        fornecedor_nome: 'Fornecedor Mock',
        valor_custo: p.preco_custo * p.estoque_atual, 
        valor_venda: p.preco_venda * p.estoque_atual 
      }))
    case 'relatorios:fluxo-caixa': {
      const result = []
      const hj = new Date()
      for (let i = 0; i < 7; i++) {
        const d = new Date()
        d.setDate(hj.getDate() - i)
        result.push({ 
          data: d.toISOString().split('T')[0], 
          vendas: Math.floor(Math.random() * 5000) + 1000, 
          sangrias: Math.floor(Math.random() * 500), 
          suprimentos: Math.floor(Math.random() * 200) 
        })
      }
      return result
    }
    
    case 'config:todos':
      return mockDB.config
    case 'config:set':
      (mockDB.config as any)[dados.chave] = dados.valor
      return { sucesso: true }
      
    case 'usuarios:listar':
      return [...mockDB.usuarios]
    case 'usuarios:criar':
      const nu = { id: Date.now(), ...dados, ativo: 1 }
      mockDB.usuarios.push(nu)
      return { sucesso: true }
    case 'usuarios:alterar-status':
      const uIdx = mockDB.usuarios.findIndex(u => u.id === dados.id)
      if (uIdx >= 0) mockDB.usuarios[uIdx].ativo = dados.ativo ? 1 : 0
      return { sucesso: true }

    case 'audit:listar':
      return [...mockDB.auditLog]
    
    case 'estoque:movimentar': {
      const prod = mockDB.produtos.find(p => p.id === dados?.produto_id)
      if (!prod) return { sucesso: false, erro: 'Produto não encontrado no mock' }
      const qtd = Number(dados?.quantidade || 0)
      if (dados?.tipo === 'entrada') prod.estoque_atual += qtd
      else if (dados?.tipo === 'saida') prod.estoque_atual -= qtd
      else if (dados?.tipo === 'ajuste') prod.estoque_atual = qtd
      return { sucesso: true, saldo_posterior: prod.estoque_atual }
    }
    case 'estoque:historico':
      return []
    
    case 'app:versao':
      return '1.0.5'
    
    case 'dev:seed-database':
      return { sucesso: true }
    
    case 'sync:obter-pendencias':
      return []
    
    default:
      console.warn(`Nenhum mock definido para ${canal}`)
      return null
  }
}
