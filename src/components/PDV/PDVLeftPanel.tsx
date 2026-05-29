import { Search, Plus, Minus, Trash2, X, Package, ShoppingCart } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'

interface PDVLeftPanelProps {
  termoBusca: string
  setTermoBusca: (v: string) => void
  buscarProduto: () => void
  resultados: any[]
  adicionarAoCarrinho: (p: any) => void
  buscou: boolean
  carrinho: any[]
  limparPDV: () => void
  alterarQuantidade: (id: number, delta: number) => void
  removerItem: (id: number) => void
}

export default function PDVLeftPanel({
  termoBusca,
  setTermoBusca,
  buscarProduto,
  resultados,
  adicionarAoCarrinho,
  buscou,
  carrinho,
  limparPDV,
  alterarQuantidade,
  removerItem
}: PDVLeftPanelProps) {
  return (
    <div className="flex-1 flex flex-col">
      {/* Busca de Produtos */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={20} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${termoBusca ? 'text-accent' : 'text-text-muted'}`} />
          <input
            value={termoBusca}
            onChange={e => setTermoBusca(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && buscarProduto()}
            placeholder="Código de Barras, SKU ou Nome do Produto..."
            className={`w-full h-14 pl-12 pr-4 bg-bg-sidebar border rounded-xl text-text-primary text-base font-medium outline-none transition-colors placeholder:text-text-muted ${termoBusca ? 'border-accent/50 bg-accent/5' : 'border-border focus:border-accent/30'}`}
            autoFocus
          />
        </div>
        <button 
          onClick={buscarProduto} 
          className="h-14 px-8 bg-accent hover:bg-accent-hover text-[#4A148C] rounded-xl text-sm font-bold transition-colors flex items-center gap-2"
        >
          <Search size={16} /> Buscar
        </button>
      </div>

      {/* Resultados da busca */}
      {resultados.length > 0 ? (
        <div className="bg-bg-sidebar border border-border rounded-xl mb-4 max-h-56 overflow-y-auto divide-y divide-border shadow-xl">
          {resultados.map(p => {
            const qtdNoCarrinho = carrinho.find(i => i.produto_id === p.id)?.quantidade || 0;
            const estoqueDisponivel = p.estoque_atual - qtdNoCarrinho;
            
            return (
            <button 
              key={p.id} 
              onClick={() => adicionarAoCarrinho(p)} 
              className={`w-full flex items-center justify-between px-5 py-4 transition-all text-left group ${estoqueDisponivel > 0 ? 'hover:bg-white/5' : 'opacity-50 cursor-not-allowed bg-danger/5'}`}
            >
              <div className="min-w-0 pr-4 flex-1">
                <p className={`text-base font-bold transition-colors truncate ${estoqueDisponivel > 0 ? 'text-white group-hover:text-accent-light' : 'text-text-muted line-through'}`} title={p.nome}>{p.nome}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-mono text-white/40">{p.sku}</span>
                  <span className="w-1 h-1 rounded-full bg-white/20"></span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${estoqueDisponivel > 0 ? 'bg-success/10 text-success' : 'bg-danger/25 text-danger font-black'}`}>
                    {estoqueDisponivel <= 0 ? (p.estoque_atual > 0 ? 'LIMITE NO CARRINHO' : 'ESGOTADO') : `${estoqueDisponivel} em Estoque`}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-lg font-black text-accent-light">{formatarMoeda(p.preco_venda)}</span>
                {estoqueDisponivel > 0 ? (
                  <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center text-success group-hover:scale-110 group-hover:bg-success group-hover:text-[#1B5E20] transition-all">
                    <Plus size={18} />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-danger/20 flex items-center justify-center text-danger">
                    <X size={18} />
                  </div>
                )}
              </div>
            </button>
          )})}
        </div>
      ) : buscou && termoBusca.trim() !== '' && (
        <div className="bg-bg-sidebar border border-warning/20 rounded-xl mb-4 p-5 flex items-center gap-4 text-warning shadow-xl animate-in fade-in slide-in-from-top-1 duration-300">
          <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center shrink-0">
            <Package size={20} className="opacity-80" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">Nenhum produto encontrado</p>
            <p className="text-xs opacity-60 font-medium">Não encontramos resultados para "{termoBusca}"</p>
          </div>
        </div>
      )}

      {/* Carrinho */}
      <div className="flex-1 bg-bg-sidebar border border-border rounded-xl overflow-hidden flex flex-col shadow-sm">
        <div className="px-6 py-4 bg-bg-input border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-accent/10 p-2 rounded-lg text-accent-light">
              <ShoppingCart size={18} />
            </div>
            <span className="text-base font-bold text-text-primary">Carrinho de Compras</span>
          </div>
          <div className="flex items-center gap-3">
            {carrinho.length > 0 && (
              <button
                id="btn-limpar-caixa"
                onClick={() => {
                  if (confirm('Deseja realmente limpar todo o carrinho e a frente de caixa?')) {
                    limparPDV()
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-danger/10 hover:bg-danger/20 text-danger transition-colors text-xs font-bold active:scale-95 border border-danger/20"
              >
                <Trash2 size={12} />
                Limpar Caixa
              </button>
            )}
            <div className="bg-bg-sidebar px-3 py-1 rounded-full border border-border">
              <span className="text-xs font-bold text-text-secondary">{carrinho.length} itens</span>
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto divide-y divide-border p-2">
          {carrinho.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-text-muted">
              <Package size={48} className="mb-4 opacity-30" />
              <p className="text-base font-medium">Seu carrinho está vazio</p>
              <p className="text-xs mt-1">Busque um produto acima para iniciar a venda</p>
            </div>
          ) : carrinho.map((item, index) => (
            <div key={item.produto_id} className="flex items-center justify-between p-4 hover:bg-bg-hover rounded-xl transition-colors group">
              <div className="flex-1 min-w-0 flex items-center gap-4">
                <div className="w-8 h-8 rounded-full bg-bg-input flex items-center justify-center text-xs font-bold text-text-muted">
                  {index + 1}
                </div>
                <div>
                  <p className="text-sm font-bold text-text-primary truncate">{item.produto_nome}</p>
                  <p className="text-xs text-text-secondary font-mono mt-0.5">{formatarMoeda(item.preco_unitario)} un.</p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                {/* Controle de Quantidade */}
                <div className="flex items-center gap-1 bg-bg-input rounded-xl p-1 border border-border">
                  <button 
                    onClick={() => alterarQuantidade(item.produto_id, -1)} 
                    className="w-8 h-8 rounded-lg hover:bg-bg-hover flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-10 text-center text-sm font-black text-text-primary">{item.quantidade}</span>
                  <button 
                    onClick={() => alterarQuantidade(item.produto_id, 1)} 
                    className="w-8 h-8 rounded-lg bg-bg-hover hover:bg-accent/10 hover:text-accent-light flex items-center justify-center text-text-primary transition-colors"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                
                {/* Subtotal e Lixeira */}
                <div className="flex items-center gap-4">
                  <span className="text-base font-black text-text-primary w-24 text-right">
                    {formatarMoeda(item.subtotal)}
                  </span>
                  <button 
                    onClick={() => removerItem(item.produto_id)} 
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                    title="Remover do carrinho"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
