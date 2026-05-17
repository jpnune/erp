// Funções utilitárias de formatação

/**
 * Formata valor como moeda brasileira (R$)
 */
export function formatarMoeda(valor: number | null | undefined): string {
  const v = Number(valor) || 0
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(v)
}

/**
 * Formata data ISO para formato brasileiro
 */
export function formatarData(data: string): string {
  if (!data) return '—'
  const d = new Date(data)
  return d.toLocaleDateString('pt-BR')
}

/**
 * Formata data e hora
 */
export function formatarDataHora(data: string): string {
  if (!data) return '—'
  const d = new Date(data)
  return d.toLocaleString('pt-BR')
}

/**
 * Formata CPF: 000.000.000-00
 */
export function formatarCPF(cpf: string): string {
  if (!cpf) return ''
  const nums = cpf.replace(/\D/g, '')
  return nums.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

/**
 * Formata CNPJ: 00.000.000/0000-00
 */
export function formatarCNPJ(cnpj: string): string {
  if (!cnpj) return ''
  const nums = cnpj.replace(/\D/g, '')
  return nums.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
}

/**
 * Formata telefone: (00) 00000-0000
 */
export function formatarTelefone(tel: string): string {
  if (!tel) return ''
  
  // Se houver múltiplos números separados por "; "
  if (tel.includes(';')) {
    return tel.split('; ').map(t => {
      const nums = t.replace(/\D/g, '')
      if (nums.length === 11) return nums.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
      if (nums.length === 10) return nums.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
      return t
    }).join('; ')
  }

  const nums = tel.replace(/\D/g, '')
  if (nums.length === 11) return nums.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
  if (nums.length === 10) return nums.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
  return tel
}

/**
 * Calcula margem de lucro percentual
 */
export function calcularMargem(custo: number, venda: number): number {
  if (custo === 0) return 100
  return ((venda - custo) / custo) * 100
}

/**
 * Labels dos perfis em português
 */
export const PERFIL_LABELS: Record<string, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  vendedor: 'Vendedor',
}

/**
 * Labels das formas de pagamento
 */
export const FORMA_PAGAMENTO_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  credito: 'Cartão de Crédito',
  debito: 'Cartão de Débito',
  pix: 'PIX',
  vale: 'Vale-Troca',
}
