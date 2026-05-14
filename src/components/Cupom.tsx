import React, { forwardRef } from 'react'
import type { Venda } from '@/types'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'

interface CupomProps {
  venda: Venda | null
  nomeLoja?: string
  enderecoLoja?: string
  telefoneLoja?: string
}

export const Cupom = forwardRef<HTMLDivElement, CupomProps>(({ venda, nomeLoja = 'ERP Lollipop', enderecoLoja = 'Rua das Flores, 123', telefoneLoja = '(00) 0000-0000' }, ref) => {
  if (!venda) return null

  return (
    <div ref={ref} className="bg-white text-black p-4 text-[12px] font-mono w-[300px]">
      <div className="text-center mb-4">
        <h2 className="font-bold text-[14px] uppercase">{nomeLoja}</h2>
        <p>{enderecoLoja}</p>
        <p>{telefoneLoja}</p>
        <p>----------------------------------------</p>
        <p className="font-bold mt-2">CUPOM NÃO FISCAL</p>
        <p>----------------------------------------</p>
      </div>

      <div className="mb-2">
        <p>Data/Hora: {formatarDataHora(venda.data_hora)}</p>
        <p>Cupom: {venda.numero}</p>
        <p>Operador: {venda.operador_nome || 'Caixa'}</p>
        <p>----------------------------------------</p>
      </div>

      <div className="mb-4">
        <div className="flex justify-between font-bold mb-1">
          <span>ITEM</span>
          <span>VLR</span>
        </div>
        {venda.itens?.map(item => (
          <div key={item.id} className="mb-1">
            <p className="truncate">{item.produto_nome}</p>
            <div className="flex justify-between">
              <span>{item.quantidade} x {formatarMoeda(item.preco_unitario)}</span>
              <span>{formatarMoeda(item.subtotal)}</span>
            </div>
          </div>
        ))}
        <p>----------------------------------------</p>
      </div>

      <div className="mb-4 space-y-1">
        <div className="flex justify-between">
          <span>SUBTOTAL:</span>
          <span>{formatarMoeda(venda.subtotal)}</span>
        </div>
        {venda.desconto > 0 && (
          <div className="flex justify-between">
            <span>DESCONTO:</span>
            <span>-{formatarMoeda(venda.desconto)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-[14px]">
          <span>TOTAL:</span>
          <span>{formatarMoeda(venda.total)}</span>
        </div>
        <p>----------------------------------------</p>
      </div>

      <div className="mb-4">
        <p className="font-bold mb-1">PAGAMENTOS:</p>
        {venda.pagamentos?.map(pag => (
          <div key={pag.id} className="flex justify-between">
            <span className="uppercase">{pag.forma}</span>
            <span>{formatarMoeda(pag.valor)}</span>
          </div>
        ))}
        {venda.pagamentos?.some(p => p.troco > 0) && (
          <div className="flex justify-between font-bold mt-1">
            <span>TROCO:</span>
            <span>{formatarMoeda(venda.pagamentos.reduce((acc, p) => acc + p.troco, 0))}</span>
          </div>
        )}
      </div>

      <div className="text-center mt-6">
        <p>Obrigado pela preferência!</p>
        <p>Volte Sempre</p>
        <p className="mt-4 text-[10px] text-gray-500">Desenvolvido com ERP Lollipop</p>
      </div>
    </div>
  )
})
