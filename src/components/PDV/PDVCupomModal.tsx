import { Printer, X } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'
import type { Venda } from '@/types'

interface PDVCupomModalProps {
  vendaVisualizar: Venda | null
  setVendaVisualizar: (v: Venda | null) => void
  setVendaParaImprimir: (v: Venda | null) => void
  nomeLoja?: string
  enderecoLoja?: string
  cnpjLoja?: string
  telefoneLoja?: string
  larguraBobina?: number
}

export default function PDVCupomModal({
  vendaVisualizar,
  setVendaVisualizar,
  setVendaParaImprimir,
  nomeLoja = 'ERP Lollipop',
  enderecoLoja = 'Rua das Flores, 123',
  cnpjLoja = '00.000.000/0001-00',
  telefoneLoja = '(00) 0000-0000',
  larguraBobina = 56
}: PDVCupomModalProps) {
  if (!vendaVisualizar) return null

  // Formata CNPJ se vier apenas numeros
  const cnpjFormatado = cnpjLoja.replace(/\D/g, '').length === 14
    ? cnpjLoja.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
    : cnpjLoja;

  const is56 = larguraBobina === 56;
  const widthClass = is56 ? 'max-w-[210px]' : 'max-w-[300px]';
  const fontSizeClass = is56 ? 'text-[9.5px]' : 'text-[11px]';

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#1C162E] border border-white/10 p-6 rounded-3xl max-w-sm w-full flex flex-col gap-5 shadow-2xl animate-in zoom-in-95 duration-200">
        
        <div className="flex justify-between items-center pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center text-accent-light">
              <Printer size={16} />
            </div>
            <h3 className="text-lg font-bold text-text-primary">Recibo de Venda</h3>
          </div>
          <button onClick={() => setVendaVisualizar(null)} className="text-text-muted hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Bobina de Papel Térmico */}
        <div className={`bg-[#FCFAF2] text-stone-900 border-l border-r border-stone-200 shadow-inner p-5 max-h-[55vh] overflow-y-auto mx-auto w-full rounded-sm font-mono ${fontSizeClass} ${widthClass} leading-relaxed relative select-none`}>
          <div className="text-center font-bold text-sm tracking-tight border-b border-dashed border-stone-400 pb-2 mb-2 uppercase text-black">
            {nomeLoja}
          </div>
          <div className="text-center text-[10px] text-stone-600 mb-2 leading-tight">
            {enderecoLoja}<br />
            {telefoneLoja && `Tel: ${telefoneLoja}`}
            {cnpjFormatado && <><br />CNPJ: {cnpjFormatado}</>}
          </div>
          
          <div className="border-b border-dashed border-stone-400 pb-2 mb-2 text-[10px] text-stone-800">
            <div className="flex justify-between"><span>CUPOM Nº:</span><span className="font-bold">{vendaVisualizar.numero}</span></div>
            <div className="flex justify-between"><span>DATA/HORA:</span><span>{new Date(vendaVisualizar.data_hora).toLocaleString()}</span></div>
            <div className="flex justify-between"><span>OPERADOR:</span><span className="capitalize">{vendaVisualizar.operador_nome || 'Caixa'}</span></div>
            {vendaVisualizar.cliente_id && vendaVisualizar.cliente_cpf && (
              <div className="flex justify-between border-t border-dotted border-stone-300 mt-1 pt-1">
                <span>CPF:</span><span className="font-bold">{vendaVisualizar.cliente_cpf}</span>
              </div>
            )}
          </div>

          {/* Itens */}
          <div className="mb-2 text-stone-850">
            <div className="flex justify-between font-bold border-b border-dotted border-stone-400 pb-1 mb-1 text-[10px]">
              <span>DESCRIÇÃO</span><span>TOTAL</span>
            </div>
            <div className="space-y-2">
              {vendaVisualizar.itens?.map((item, idx) => (
                <div key={item.id || idx} className="text-[10px]">
                  <div className="flex justify-between font-bold">
                    <span className="max-w-[200px] truncate">{idx + 1 < 10 ? `0${idx + 1}` : idx + 1} {item.sku} - {item.produto_nome}</span>
                    <span>{formatarMoeda(item.subtotal)}</span>
                  </div>
                  <div className="text-stone-500 pl-4">
                    {item.quantidade} un x {formatarMoeda(item.preco_unitario)}
                    {item.desconto_item > 0 && ` (-${formatarMoeda(item.desconto_item)})`}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totais */}
          <div className="border-t border-dashed border-stone-400 pt-2 mt-2 space-y-1 text-[10px] text-stone-850">
            <div className="flex justify-between"><span>SUBTOTAL:</span><span>{formatarMoeda(vendaVisualizar.subtotal)}</span></div>
            {vendaVisualizar.desconto > 0 && (
              <div className="flex justify-between text-danger"><span>(-) DESCONTO:</span><span>{formatarMoeda(vendaVisualizar.desconto)}</span></div>
            )}
            <div className="flex justify-between font-black text-[12px] border-t border-dotted border-stone-300 pt-1 mt-1 text-black">
              <span>TOTAL GERAL:</span><span>{formatarMoeda(vendaVisualizar.total)}</span>
            </div>
          </div>

          {/* Pagamentos */}
          <div className="border-t border-dashed border-stone-400 pt-2 mt-2 space-y-0.5 text-[10px] text-stone-800">
            {vendaVisualizar.pagamentos?.map((p, idx) => (
              <div key={p.id || idx} className="space-y-0.5">
                <div className="flex justify-between">
                  <span className="uppercase">
                    {p.forma === 'pix' ? 'PIX' : p.forma === 'credito' ? 'CARTÃO CRÉDITO' : p.forma === 'debito' ? 'CARTÃO DÉBITO' : p.forma === 'vale' ? 'VALE-TROCA' : 'DINHEIRO'}:
                  </span>
                  <span>{formatarMoeda(p.valor)}</span>
                </div>
                {p.forma === 'dinheiro' && p.troco > 0 && (
                  <div className="flex justify-between text-stone-500 pl-2 text-[9px]">
                    <span>(-) TROCO DINHEIRO:</span><span>{formatarMoeda(p.troco)}</span>
                  </div>
                )}
              </div>
            ))}
            {vendaVisualizar.pagamentos && vendaVisualizar.pagamentos.some(p => p.forma === 'dinheiro' && p.troco > 0) && (
              <div className="flex justify-between font-bold border-t border-dotted border-stone-300 pt-1 mt-1 text-black">
                <span>TROCO TOTAL:</span>
                <span>{formatarMoeda(vendaVisualizar.pagamentos.filter(p => p.forma === 'dinheiro').reduce((sum, p) => sum + p.troco, 0))}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-stone-400 pt-3 mt-3 text-center text-[10px] text-stone-500 italic">
            Obrigado pela preferência!<br />Volte Sempre!
          </div>
        </div>

        {/* Ações */}
        <div className="flex flex-col gap-3 mt-2">
          <button 
            id="btn-imprimir-cupom-tela"
            onClick={() => setVendaParaImprimir(vendaVisualizar)}
            className="h-12 bg-success hover:bg-success-hover text-[#1B5E20] font-black rounded-xl transition-all shadow-lg shadow-success/20 flex items-center justify-center gap-2"
          >
            <Printer size={18} /> Imprimir Cupom
          </button>
          <button 
            onClick={() => setVendaVisualizar(null)}
            className="h-12 bg-white/5 hover:bg-white/10 text-white font-bold rounded-xl transition-colors"
          >
            Fechar Visualização
          </button>
        </div>
      </div>
    </div>
  )
}
