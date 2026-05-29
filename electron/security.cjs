const os = require('os');
const crypto = require('crypto');
const logger = require('./logger.cjs');
const database = require('./database.cjs');

// Chave secreta interna para assinar os hashes de hardware (HMAC)
const CHAVE_SECRETA_ASSINATURA = 'LOLLIPOP_SECURE_KEY_99*';

// Fallback seguro dos hashes das Máquinas 01 e 02 para resiliência no primeiro boot
const FALLBACK_MAC_HASHES = '4ea6bc92cf10a7cc1174cf91fe22cbd9abf309e9daa59571582193766210d934,459b3f6682cb2b7e197dc58edd2600d417b7a72451d5b6f304d6bce2fed419c5,c7d3a9099de03a10ce3c24eaabefcc1b82805c688e9d17fae06e7d8f07e7e309';
const FALLBACK_HOST_HASHES = '5f87a9faeb274201c48badbe2a279c0c4c48a55ed0623b64215e57f417ffbc9b,99e6cb8fe73213e1b6b00c8f11e9d3cd01cdfb254ec4a517e908d111ff9471a3';

/**
 * Obtém todos os endereços MAC válidos das placas de rede físicas da máquina
 */
function obterEnderecosMacLocais() {
  const interfaces = os.networkInterfaces();
  const macs = [];
  
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Ignorar interfaces de loopback (internal) e MACs nulos/virtuais comuns
      if (!iface.internal && iface.mac && iface.mac !== '00:00:00:00:00:00') {
        const macFormatado = iface.mac.toUpperCase();
        if (!macs.includes(macFormatado)) {
          macs.push(macFormatado);
        }
      }
    }
  }
  return macs;
}

/**
 * Obtém o hostname da máquina
 */
function obterHostnameLocal() {
  return os.hostname();
}

/**
 * Valida se a máquina atual é uma das máquinas autorizadas na Whitelist.
 * Consome os hashes criptográficos de forma dinâmica da base de dados e os valida via HMAC-SHA256.
 */
function verificarAutorizacaoHardware() {
  try {
    const hostnameLocal = obterHostnameLocal();
    const macsLocais = obterEnderecosMacLocais();
    
    // 1. Busca a whitelist de hashes do banco de dados local com fallback de segurança
    let macsAutorizadosBanco = '';
    let hostnamesAutorizadosBanco = '';
    
    try {
      macsAutorizadosBanco = database.getConfig('whitelist_mac_hashes') || FALLBACK_MAC_HASHES;
      hostnamesAutorizadosBanco = database.getConfig('whitelist_hostname_hashes') || FALLBACK_HOST_HASHES;
    } catch (e) {
      // Caso o banco ainda não esteja inicializado, usa o fallback inicial
      macsAutorizadosBanco = FALLBACK_MAC_HASHES;
      hostnamesAutorizadosBanco = FALLBACK_HOST_HASHES;
    }

    // Separa as strings separadas por vírgula em arrays de hashes limpos
    const arrayMacsAutorizados = macsAutorizadosBanco.split(',').map(h => h.trim().toLowerCase());
    const arrayHostnamesAutorizados = hostnamesAutorizadosBanco.split(',').map(h => h.trim().toLowerCase());

    // 2. Calcula os hashes HMAC-SHA256 dos componentes de hardware locais normalizados
    const hostnameLocalHash = crypto.createHmac('sha256', CHAVE_SECRETA_ASSINATURA)
      .update(hostnameLocal.toLowerCase().trim())
      .digest('hex');

    const macsLocaisHashes = macsLocais.map(mac => {
      const macNormalizado = mac.replace(/[:-]/g, '').toUpperCase().trim();
      return crypto.createHmac('sha256', CHAVE_SECRETA_ASSINATURA).update(macNormalizado).digest('hex');
    });

    // 3. Compara se os hashes locais gerados batem com os hashes autorizados do banco
    const hostnameValido = arrayHostnamesAutorizados.includes(hostnameLocalHash);
    const macValido = macsLocaisHashes.some(hash => arrayMacsAutorizados.includes(hash));

    // A máquina está licenciada se o Hostname e o MAC físico forem válidos
    const autorizado = hostnameValido && macValido;

    logger.info(`[SEGURANÇA] Verificação de Whitelist de Hardware: Hostname: ${hostnameLocal} (Válido: ${hostnameValido}) | MACs: [${macsLocais.join(', ')}] (Válido: ${macValido})`);

    return {
      autorizado,
      hostname: hostnameLocal,
      macs: macsLocais,
      macPrincipal: macsLocais[0] || 'NÃO DETECTADO'
    };
  } catch (err) {
    logger.error('[SEGURANÇA] Erro crítico ao validar hardware de segurança:', err);
    return {
      autorizado: false,
      hostname: 'ERRO',
      macs: [],
      macPrincipal: 'ERRO'
    };
  }
}

module.exports = {
  obterEnderecosMacLocais,
  obterHostnameLocal,
  verificarAutorizacaoHardware
};
