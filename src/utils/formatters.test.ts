import { describe, it, expect } from 'vitest'
import {
  formatarMoeda,
  formatarCPF,
  formatarCNPJ,
  formatarTelefone,
  calcularMargem
} from './formatters'

describe('formatters', () => {
  it('deve formatar valor como moeda (BRL)', () => {
    // Usamos replace e includes por conta do espaço invisível ('\xa0') inserido pelo Intl do Node
    const resultado = formatarMoeda(1500.5)
    expect(resultado).toContain('R$')
    expect(resultado.replace(/\s/g, '')).toContain('1.500,50')
  })

  it('deve formatar CPF corretamente', () => {
    expect(formatarCPF('12345678901')).toBe('123.456.789-01')
  })

  it('deve formatar CNPJ corretamente', () => {
    expect(formatarCNPJ('12345678000199')).toBe('12.345.678/0001-99')
  })

  it('deve formatar telefone celular (11 dígitos)', () => {
    expect(formatarTelefone('11988887777')).toBe('(11) 98888-7777')
  })

  it('deve formatar telefone fixo (10 dígitos)', () => {
    expect(formatarTelefone('1133334444')).toBe('(11) 3333-4444')
  })

  it('deve calcular a margem de lucro corretamente', () => {
    expect(calcularMargem(100, 150)).toBe(50) // 50% de margem
    expect(calcularMargem(20, 50)).toBe(150)  // 150% de margem
  })

  it('deve retornar 100% de margem se custo for zero', () => {
    expect(calcularMargem(0, 100)).toBe(100)
  })
})
