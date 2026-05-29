import { useRef, useEffect } from 'react'
import { Search, Users, User, X, Check, Plus } from 'lucide-react'
import { formatarMoeda } from '@/utils/formatters'
import type { Cliente } from '@/types'

interface PDVClienteSeletorProps {
  carrinho: any[]
  clienteSelecionado: Cliente | null
  setClienteSelecionado: (c: Cliente | null) => void
  isConsumidorFinal: boolean
  setIsConsumidorFinal: (v: boolean) => void
  termoBuscaCliente: string
  setTermoBuscaCliente: (v: string) => void
  showBuscaCliente: boolean
  setShowBuscaCliente: (v: boolean) => void
  clientes: Cliente[]
}

export default function PDVClienteSeletor({
  carrinho,
  clienteSelecionado,
  setClienteSelecionado,
  isConsumidorFinal,
  setIsConsumidorFinal,
  termoBuscaCliente,
  setTermoBuscaCliente,
  showBuscaCliente,
  setShowBuscaCliente,
  clientes
}: PDVClienteSeletorProps) {
  const buscaClienteRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (buscaClienteRef.current && !buscaClienteRef.current.contains(event.target as Node)) {
        setShowBuscaCliente(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [setShowBuscaCliente])

  return (
    <div className="bg-bg-sidebar border border-border rounded-2xl p-5 shadow-lg relative">
      <label className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-2 mb-3">
        <Users size={14} /> Cliente da Venda
      </label>
      
      <div className="relative group" ref={buscaClienteRef}>
        <div className="relative">
          {clienteSelecionado ? (
            <Check size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-success" />
          ) : isConsumidorFinal ? (
            <Users size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary" />
          ) : (
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted animate-pulse" />
          )}
          <input 
            type="text"
            placeholder="PESQUISAR CLIENTE..."
            value={clienteSelecionado ? clienteSelecionado.nome : (isConsumidorFinal ? 'Consumidor Final' : termoBuscaCliente)}
            readOnly={!!clienteSelecionado || isConsumidorFinal}
            onChange={(e) => {
              if (clienteSelecionado || isConsumidorFinal) return
              setTermoBuscaCliente(e.target.value)
              setShowBuscaCliente(true)
            }}
            onFocus={() => {
              if (!clienteSelecionado && !isConsumidorFinal) {
                setShowBuscaCliente(true)
              }
            }}
            className={`w-full h-12 pl-10 pr-10 bg-bg-input border ${
              clienteSelecionado
                ? 'border-success/60 bg-success/8 text-success cursor-default'
                : isConsumidorFinal
                ? 'border-border text-text-primary cursor-default'
                : !clienteSelecionado && !isConsumidorFinal && carrinho.length > 0 
                  ? 'border-warning/50 bg-warning/5 focus:border-warning cursor-text' 
                  : 'border-border hover:border-accent/40 focus:border-accent cursor-text'
            } rounded-xl text-sm font-bold focus:outline-none transition-all placeholder:text-text-muted`}
          />
          {!clienteSelecionado && !isConsumidorFinal && !showBuscaCliente && carrinho.length > 0 && (
            <div className="absolute -bottom-5 left-0 flex items-center gap-1 text-[9px] font-black text-warning uppercase tracking-tighter">
              <Plus size={8} /> Seleção Obrigatória
            </div>
          )}
          {(clienteSelecionado || isConsumidorFinal || termoBuscaCliente) && (
            <button 
              onMouseDown={(e) => {
                e.preventDefault()
                setClienteSelecionado(null)
                setIsConsumidorFinal(false)
                setTermoBuscaCliente('')
                setShowBuscaCliente(false)
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full hover:bg-danger/10 text-text-muted hover:text-danger transition-all"
              title="Remover cliente"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {clienteSelecionado && (
          <div className="mt-3 p-3 bg-success/5 border border-success/25 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="w-9 h-9 rounded-full bg-success/15 flex items-center justify-center shrink-0">
              <User size={16} className="text-success" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-success truncate leading-tight" title={clienteSelecionado.nome}>
                {clienteSelecionado.nome}
              </p>
              {clienteSelecionado.cpf && (
                <p className="text-[10px] text-text-muted font-mono mt-0.5">{clienteSelecionado.cpf}</p>
              )}
              {(clienteSelecionado.saldo_vale_troca > 0 || clienteSelecionado.saldo_cashback > 0) && (
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {clienteSelecionado.saldo_vale_troca > 0 && (
                    <span className="text-[9px] font-black bg-accent/20 text-accent-light px-1.5 py-0.5 rounded uppercase">
                      Vale: {formatarMoeda(clienteSelecionado.saldo_vale_troca)}
                    </span>
                  )}
                  {clienteSelecionado.saldo_cashback > 0 && (
                    <span className="text-[9px] font-black bg-success/20 text-success px-1.5 py-0.5 rounded uppercase">
                      Cashback: {formatarMoeda(clienteSelecionado.saldo_cashback)}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="w-7 h-7 rounded-full bg-success/20 flex items-center justify-center shrink-0">
              <Check size={13} className="text-success" />
            </div>
          </div>
        )}

        {isConsumidorFinal && (
          <div className="mt-3 p-3 bg-bg-input border border-border rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="w-9 h-9 rounded-full bg-bg-hover flex items-center justify-center shrink-0">
              <Users size={16} className="text-text-secondary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-text-primary leading-tight">Consumidor Final</p>
              <p className="text-[10px] text-text-muted font-medium mt-0.5">Venda sem cadastro de cliente</p>
            </div>
            <div className="w-7 h-7 rounded-full bg-bg-hover flex items-center justify-center shrink-0">
              <Check size={13} className="text-text-secondary" />
            </div>
          </div>
        )}

        {showBuscaCliente && !clienteSelecionado && !isConsumidorFinal && (
          <div className="absolute left-0 right-0 top-full mt-2 bg-bg-sidebar border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="max-h-60 overflow-y-auto divide-y divide-border/40">
              <button 
                onMouseDown={(e) => {
                  e.preventDefault()
                  setClienteSelecionado(null)
                  setIsConsumidorFinal(true)
                  setTermoBuscaCliente('')
                  setShowBuscaCliente(false)
                }}
                className="w-full px-4 py-3 text-left hover:bg-bg-hover transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-bg-hover flex items-center justify-center text-text-muted group-hover:bg-accent/10 group-hover:text-accent transition-all">
                    <Users size={14} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors">Consumidor Final</p>
                    <p className="text-[10px] text-text-muted uppercase font-black">Cliente sem cadastro</p>
                  </div>
                </div>
                <span className="text-[10px] font-black text-text-muted uppercase tracking-tighter bg-bg-hover px-2 py-1 rounded">Default</span>
              </button>

              {clientes
                .filter(c => 
                  !termoBuscaCliente || (
                    c.nome.toLowerCase().includes(termoBuscaCliente.toLowerCase()) || 
                    (c.cpf && c.cpf.includes(termoBuscaCliente))
                  )
                )
                .slice(0, 30)
                .map(c => (
                  <button 
                    key={c.id}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      setClienteSelecionado(c)
                      setIsConsumidorFinal(false)
                      setTermoBuscaCliente('')
                      setShowBuscaCliente(false)
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-bg-hover transition-colors flex items-center justify-between group"
                  >
                    <div className="min-w-0 pr-4 flex-1">
                      <p className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors truncate" title={c.nome}>{c.nome}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {c.cpf && <p className="text-[10px] text-text-muted font-mono">{c.cpf}</p>}
                        {c.saldo_vale_troca > 0 && (
                          <span className="text-[9px] font-black bg-accent/20 text-accent-light px-1.5 py-0.5 rounded uppercase">
                            Vale: {formatarMoeda(c.saldo_vale_troca)}
                          </span>
                        )}
                        {c.saldo_cashback > 0 && (
                          <span className="text-[9px] font-black bg-success/20 text-success px-1.5 py-0.5 rounded uppercase">
                            Cashback: {formatarMoeda(c.saldo_cashback)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              
              {clientes.filter(c => 
                !termoBuscaCliente || 
                c.nome.toLowerCase().includes(termoBuscaCliente.toLowerCase()) || 
                (c.cpf && c.cpf.includes(termoBuscaCliente))
              ).length === 0 && termoBuscaCliente && (
                <div className="px-4 py-8 text-center text-text-muted opacity-60">
                  <p className="text-xs font-bold uppercase tracking-widest">Nenhum cliente encontrado</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
