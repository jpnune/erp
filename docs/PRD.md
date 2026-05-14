# 📋 PRD — ERP Lollipop v1.0

**Sistema:** ERP Lollipop  
**Tipo:** Aplicação Desktop Offline (Windows 10/11)  
**Data de criação:** 13/05/2026  
**Status:** Em desenvolvimento  

---

## 1. Objetivo

ERP completo e offline para loja física de roupas. Opera em um único computador Windows, com banco de dados local. O HD externo é usado exclusivamente para backup automático. Sem emissão fiscal por enquanto — apenas controle interno.

---

## 2. Stack Tecnológica (Definitiva)

| Camada | Tecnologia | Motivo |
|---|---|---|
| Desktop wrapper | Electron 28+ | App .exe nativo Windows, acesso a hardware (impressora, leitor de barras) |
| UI Framework | React 18 + TypeScript | Interface moderna, tipagem segura para sistema financeiro |
| Estilização | Tailwind CSS v4 | Design system embutido, interfaces profissionais |
| Banco de dados | SQLite (better-sqlite3) | Arquivo único local, zero servidor, ideal para 1 PC |
| Hash de senhas | bcryptjs | Padrão da indústria para senhas seguras |
| Gráficos | Recharts | Biblioteca de charts para React |
| Estado global | Zustand | Gerenciamento de estado simples e performático |
| Roteamento | React Router DOM v7 | Navegação entre telas |
| Formulários | React Hook Form + Zod | Validação tipada de formulários |
| Build | Vite | Build rápido e moderno |
| Distribuição | electron-builder | Gera instalador .exe para Windows |

---

## 3. Módulos do Sistema

### MÓDULO 1 — Autenticação e Segurança
- Tela de login com bloqueio após 3 tentativas (15 min)
- 4 perfis: Administrador, Gerente, Operador de Caixa, Estoquista
- Sessão com timeout automático (30 min inatividade)
- Senhas em bcrypt hash (nunca em texto puro)
- Audit log com hash SHA-256 por linha

### MÓDULO 2 — Gestão de Estoque
- Cadastro de produtos com grade (cor + tamanho)
- Código de barras, SKU, categoria, marca, fornecedor
- Preço de custo, venda e margem automática
- Movimentação: entrada, saída, ajuste, inventário
- Atualização automática ao fechar uma venda
- Alertas de estoque mínimo configurável

### MÓDULO 3 — Frente de Caixa (PDV)
- Abertura de caixa com fundo de troco
- Venda: leitura de barras USB + busca manual
- Desconto por item ou global (por permissão de perfil)
- Formas de pagamento: dinheiro, crédito, débito, PIX, misto, vale-troca
- Troco automático para dinheiro
- Sangria e suprimento com justificativa
- Fechamento com relatório por forma de pagamento
- Impressão de cupom não-fiscal (impressora térmica 58/80mm)

### MÓDULO 4 — Clientes
- Nome, CPF, telefone, e-mail, data de nascimento, endereço
- Histórico de compras
- Saldo de vale-troca
- Relatório de clientes mais frequentes

### MÓDULO 5 — Fornecedores
- Razão social, CNPJ, contato, condições de pagamento
- Histórico de compras por fornecedor

### MÓDULO 6 — Relatórios e Dashboard
- Dashboard: KPIs (vendas do dia, ticket médio, estoque crítico, caixa atual)
- Gráfico de vendas últimos 30 dias (Recharts)
- Top 5 produtos mais vendidos
- Relatório de vendas por período
- Relatório de fluxo de caixa
- Relatório de estoque e giro
- Relatório de devoluções/cancelamentos
- Exportação PDF/Excel

### MÓDULO 7 — Administração
- Painel exclusivo do Administrador
- Gerenciamento de usuários e perfis (bloquear/ativar)
- Visualização do log de auditoria
- Backup manual e restauração
- Backup automático diário para pasta configurável (HD externo via USB)
- Configurações gerais: nome da loja, logo, horário
- Retenção de backups configurável (padrão: 30 dias)

---

## 4. Regras de Permissão

| Ação | Admin | Gerente | Caixa | Estoquista |
|---|:---:|:---:|:---:|:---:|
| Acesso ao PDV | ✅ | ✅ | ✅ | ❌ |
| Dar desconto | ✅ | ✅ | ❌ | ❌ |
| Cancelar venda | ✅ | ✅ | ❌ | ❌ |
| Editar produtos | ✅ | ✅ | ❌ | ✅ |
| Ver relatórios | ✅ | ✅ | ❌ | ❌ |
| Gerenciar usuários | ✅ | ❌ | ❌ | ❌ |
| Configurações | ✅ | ❌ | ❌ | ❌ |
| Fechar caixa | ✅ | ✅ | ✅ | ❌ |
| Exportar dados | ✅ | ❌ | ❌ | ❌ |
| Backup/Restauração | ✅ | ❌ | ❌ | ❌ |

---

## 5. Segurança

| Medida | Implementação |
|---|---|
| Autenticação | Login + senha obrigatório |
| Senhas | bcrypt hash (salt rounds: 12) |
| Bloqueio | 3 tentativas erradas → trava 15 min |
| Sessão | Token em memória, timeout 30 min |
| Audit log | SHA-256 encadeado por linha |
| Banco de dados | SQLite local, não exposto em rede |
| Configurações | electron-store (criptografado pelo OS) |
| Backup | Arquivo .db copiado criptografado |

---

## 6. Requisitos de Hardware

- OS: Windows 10 ou 11 (64-bit)
- RAM: mínimo 4 GB
- Armazenamento: mínimo 500 MB livres
- HD externo USB: para backup automático (opcional mas recomendado)
- Impressora térmica: 58mm ou 80mm (cupom não-fiscal)
- Leitor de código de barras USB (plug-and-play)

---

## 7. Critérios de Aceite

- [ ] Sistema funciona 100% sem internet
- [ ] Login bloqueia após 3 tentativas incorretas
- [ ] Venda debita automaticamente do estoque
- [ ] Fechamento de caixa gera relatório por forma de pagamento
- [ ] Senhas não são armazenadas em texto puro
- [ ] Backup automático diário funciona sem intervenção
- [ ] Log de auditoria registra todas as ações sensíveis
- [ ] Administrador pode bloquear/desativar qualquer usuário
- [ ] Sistema funciona a partir de único computador Windows

---

*Versão 1.0 — 13/05/2026*
