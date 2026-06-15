import { forwardRef } from 'react'
import type { Venda } from '@/types'
import { formatarMoeda, formatarDataHora } from '@/utils/formatters'

interface CupomProps {
  venda: Venda | null
  nomeLoja?: string
  enderecoLoja?: string
  telefoneLoja?: string
  cnpjLoja?: string
  larguraBobina?: number
}

export const Cupom = forwardRef<HTMLDivElement, CupomProps>(({ venda, nomeLoja = 'ERP Lollipop', enderecoLoja = 'Rua das Flores, 123', telefoneLoja = '(00) 0000-0000', cnpjLoja = '', larguraBobina = 56 }, ref) => {
  if (!venda) return null

  const cnpjFormatado = cnpjLoja && cnpjLoja.replace(/\D/g, '').length === 14
    ? cnpjLoja.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
    : cnpjLoja;

  const is56 = larguraBobina === 56;
  const widthVal = is56 ? '210px' : '300px';
  const fontSizeVal = is56 ? '10px' : '12px';

  return (
    <div ref={ref} style={{ width: widthVal, fontSize: fontSizeVal }} className="bg-white text-black p-4 font-mono">
      <style>{`
        @page {
          size: auto;
          margin: 0mm;
        }
        @media print {
          body {
            margin: 0;
            padding: 0;
            background: white !important;
            color: black !important;
          }
        }
      `}</style>
      <div className="text-center mb-4">
        <h2 className="font-bold text-[14px] uppercase">{nomeLoja}</h2>
        <p>{enderecoLoja}</p>
        {telefoneLoja && <p>{telefoneLoja}</p>}
        {cnpjFormatado && <p>CNPJ: {cnpjFormatado}</p>}
        <p>----------------------------------------</p>
        <p className="font-bold mt-2">CUPOM NÃO FISCAL</p>
        <p>----------------------------------------</p>
      </div>

      <div className="mb-2">
        <p>Data/Hora: {formatarDataHora(venda.data_hora)}</p>
        <p>Cupom: {venda.numero}</p>
        <p>Operador: {venda.operador_nome || 'Caixa'}</p>
        {venda.cliente_id && venda.cliente_cpf && (
          <p>CPF: {venda.cliente_cpf}</p>
        )}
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
        {venda.pagamentos?.map((pag, idx) => (
          <div key={pag.id || idx} className="space-y-0.5">
            <div className="flex justify-between">
              <span className="uppercase font-bold">
                {pag.forma === 'pix' ? 'PIX' : pag.forma === 'credito' ? 'CARTÃO CRÉDITO' : pag.forma === 'debito' ? 'CARTÃO DÉBITO' : pag.forma === 'vale' ? 'VALE-TROCA' : 'DINHEIRO'}
              </span>
              <span>{formatarMoeda(pag.valor)}</span>
            </div>
            {pag.forma === 'dinheiro' && pag.troco > 0 && (
              <div className="flex justify-between text-gray-700 pl-2 text-[11px]">
                <span>(-) TROCO DINHEIRO:</span>
                <span>{formatarMoeda(pag.troco)}</span>
              </div>
            )}
          </div>
        ))}
        {venda.pagamentos?.some(p => p.forma === 'dinheiro' && p.troco > 0) && (
          <div className="flex justify-between font-bold mt-1">
            <span>TROCO TOTAL:</span>
            <span>{formatarMoeda(venda.pagamentos.filter(p => p.forma === 'dinheiro').reduce((acc, p) => acc + p.troco, 0))}</span>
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
