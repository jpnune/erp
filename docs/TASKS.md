# ✅ TASKS — ERP Lollipop

> Arquivo de rastreamento de tarefas. Atualizar conforme o desenvolvimento avança.  
> Legenda: `[ ]` pendente | `[/]` em andamento | `[x]` concluído

---

## FASE 1 — Fundação do Projeto

### Infraestrutura
- [x] Criar projeto Vite + React + TypeScript
- [x] Instalar Electron
- [x] Instalar dependências: better-sqlite3, bcryptjs, electron-store, zustand, react-router-dom, lucide-react, recharts, react-hook-form, zod, date-fns, react-to-print
- [x] Configurar package.json com scripts Electron
- [x] Configurar vite.config.ts
- [x] Criar electron/main.cjs (main process)
- [x] Criar electron/preload.cjs (bridge segura IPC)
- [x] Criar electron/database.cjs (módulo SQLite)
- [x] Criar electron/db-handlers.cjs (handlers CRUD)
- [x] Schema do banco criado inline no database.cjs
- [x] Inicialização e seed do banco (usuário admin padrão)
- [x] Configurar Tailwind CSS v3 + PostCSS
- [x] Criar tsconfig.json corretamente

### Autenticação
- [x] Tela de Login (UI premium dark mode, animações)
- [x] Lógica de autenticação (bcrypt verify)
- [x] Controle de tentativas falhas (bloqueio 15 min)
- [x] Store de sessão (Zustand)
- [x] Guard de rotas por perfil de acesso
- [x] Logout
- [x] Timeout de sessão (30 min inatividade)
- [x] Registro no audit log

### Layout Base
- [x] Layout principal (Sidebar + Header + Content area)
- [x] Sidebar com navegação por perfil
- [x] Tema dark mode com acentos roxo/violeta (#7C3AED)
- [x] Fonte Inter via Google Fonts
- [x] Ícones Lucide React

---

## FASE 2 — Cadastros

### Produtos
- [x] Listagem de produtos com busca e filtros
- [x] Cadastro de produto (nome, SKU, barras, categoria, cor, tamanho, marca)
- [x] Preço de custo, venda e margem automática
- [x] Estoque mínimo configurável
- [x] Ativar/inativar produto
- [ ] Upload de foto do produto

### Clientes
- [x] Listagem de clientes com busca
- [x] Cadastro/edição de cliente (nome, CPF, telefone, email, endereço)
- [x] Visualização de histórico de compras por cliente
- [x] Saldo de vale-troca

### Fornecedores
- [x] Listagem de fornecedores
- [x] Cadastro/edição de fornecedor (nome, CNPJ, contato, condições de pagamento)

---

## FASE 3 — Estoque

- [x] Tela de movimentação: entrada manual (via db-handlers)
- [x] Tela de movimentação: saída manual (via db-handlers)
- [x] Ajuste de estoque com justificativa (via db-handlers)
- [ ] Módulo de inventário (contagem física vs. sistema)
- [ ] Alertas de estoque mínimo (badge/notificação)
- [x] Histórico de movimentações com filtros (página Estoque)
- [x] **Integração automática com PDV** (débito ao fechar venda)

---

## FASE 4 — Frente de Caixa (PDV)

- [x] Abertura de caixa com valor de fundo de troco
- [x] Tela principal de venda:
  - [ ] Campo de busca/leitura código de barras
  - [ ] Carrinho com itens, quantidades e subtotais
  - [ ] Botão de remover item
  - [ ] Desconto por item (com validação de permissão)
  - [ ] Desconto global (com validação de permissão)
- [ ] Modal de pagamento:
  - [x] Dinheiro + cálculo de troco automático
  - [x] Cartão de crédito
  - [x] Cartão de débito
  - [x] PIX (exibe chave)
  - [x] Vale-troca (verifica saldo do cliente)
  - [ ] Pagamento misto
- [x] Cancelamento de venda com motivo
- [x] Cupom não-fiscal (impressão via react-to-print)
- [x] Histórico de vendas do dia com re-impressão
- [x] Sangria de caixa (com justificativa)
- [x] Suprimento de caixa (com justificativa)
- [x] Fechamento de caixa:
  - [x] Resumo por forma de pagamento
  - [x] Campo de valor contado
  - [x] Diferença automática
  - [ ] Impressão do relatório de fechamento

---

## FASE 5 — Relatórios e Dashboard

## FASE 5 — Dashboard e Relatórios

- [x] Dashboard de KPIs (vendas do dia, ticket médio, estoque crítico)
- [x] Gráficos de vendas e produtos mais vendidos
- [x] Relatório de vendas por período (filtros: dia/semana/mês/ano)
- [x] Relatório de fluxo de caixa
- [x] Relatório de estoque atual (custo + venda)
- [x] Relatório de giro de estoque
- [x] Relatório de devoluções e cancelamentos
- [x] Comparativo de períodos
- [x] Exportação para PDF

---

## FASE 6 — Administração e Segurança

- [x] Painel do administrador (rota protegida)
- [x] Gerenciamento de usuários:
  - [x] Listar usuários
  - [x] Criar usuário com perfil
  - [x] Editar usuário
  - [x] Ativar/bloquear usuário
  - [x] Redefinir senha
- [x] Visualização do audit log (tabela com filtros)
- [x] Backup manual (salva cópia do .db em pasta escolhida)
- [x] Restauração de backup (com autenticação admin)
- [ ] Configuração de backup automático diário (pasta destino, retenção)
- [x] Configurações gerais: nome da loja, dados de contato
- [ ] Horário de abertura/fechamento (apenas informativo)

---

## FASE 7 — Polimento e Build

- [ ] Revisão geral de UI em todas as telas
- [ ] Testes manuais de todas as funcionalidades
- [ ] Tratamento de erros e mensagens amigáveis
- [ ] Ícone do aplicativo (.ico)
- [ ] Tela de splash/loading
- [ ] Geração do instalador .exe (electron-builder)
- [ ] Documentação básica de uso (docs/MANUAL.md)

---

## Bugs / Pendências Encontradas

_Nenhum registrado ainda._

---

*Última atualização: 13/05/2026 — Fase 1 em andamento*
