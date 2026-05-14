# 🔄 CONTINUIDADE — ERP Lollipop

> **Instrução para o próximo agente/chat:**  
> Leia este arquivo PRIMEIRO antes de qualquer coisa. Ele contém o estado atual do projeto,  
> o que foi feito, o que falta, e como continuar sem perder contexto.

---

## Identidade do Projeto

- **Nome:** ERP Lollipop
- **Tipo:** Aplicação Desktop Offline (Electron + React + TypeScript + SQLite)
- **OS alvo:** Windows 10/11 apenas
- **Pasta do projeto:** `C:\Users\jpnun\Desktop\erp_lollipop\`
- **Docs:** `C:\Users\jpnun\Desktop\erp_lollipop\docs\`

---

## Contexto do Usuário

- Loja física de roupas no Brasil
- Sistema roda em **um único computador** (sem rede local multi-caixa)
- **HD externo**: usado SOMENTE para backup
- **Sem emissão fiscal** por enquanto (NF-e / NFC-e fora do escopo)
- Controle interno apenas
- Usuário fala **português brasileiro**

---

## Stack Tecnológica (Definitiva — NÃO ALTERAR)

```
Frontend:     React 18 + TypeScript + Tailwind CSS v3
Desktop:      Electron (main process em .cjs, preload em .cjs)
Banco:        SQLite via better-sqlite3 (arquivo local)
Estado:       Zustand
Roteamento:   React Router DOM v7
Formulários:  React Hook Form + Zod
Gráficos:     Recharts
Ícones:       Lucide React
Datas:        date-fns
Segurança:    bcryptjs (senhas), electron-store (config)
Build:        Vite 5 + electron-builder → .exe Windows
```

> **IMPORTANTE:** O main process e preload do Electron usam `.cjs` (CommonJS), NÃO `.ts`,  
> porque o projeto usa `"type": "module"` no package.json e o Electron precisa de CommonJS.

---

## Estado Atual do Desenvolvimento

### ✅ Concluído (Fases 1 a 6 Completas)
O projeto está com **todas as funcionalidades core** de um ERP implementadas e funcionais:
- **Autenticação:** Login seguro, timeout por inatividade (30min) e controle de perfil.
- **PDV e Caixa:** Carrinho, pesquisa por código de barras/nome, pagamentos (Dinheiro com troco, Pix, Cartão, Vale-Troca), cancelamentos, reimpressão de cupom não-fiscal, sangria e suprimento.
- **Cadastros:** Gestão completa de Clientes (com histórico de compras e saldo de vale), Fornecedores, Produtos e Usuários.
- **Estoque:** Histórico de movimentações, baixa automática ao vender e relatórios.
- **Relatórios:** Dashboard visual (KPIs, Gráficos), Vendas por período, Fluxo de Caixa Diário e Potencial/Custo de Estoque.
- **Segurança e Setup:** Log de auditoria para ações, backup manual/restauração, e configurações da Loja (Nome, CNPJ, etc.).

### ⏳ Pendente (Fase 7 - Polimento)
As funcionalidades primárias estão entregues. Os passos finais focam na experiência e distribuição:
1. Geração do executável `.exe` via `electron-builder` para instalação no Windows.
2. Adição de Ícone do aplicativo (`.ico`) e tela de Splash.
3. Tratamento geral de erros de interface (Toast notifications) e testes manuais refinados.
4. Backup automático usando um `cron` interno no `main.cjs`.

---

## Como Rodar o Projeto

```bash
# Modo desenvolvimento (Vite + Electron juntos) com banco SQLite real
npm run electron:dev

# Apenas interface web (sem Electron) usando Mock Data em api.ts
npm run dev

# Build completo → gera .exe para Windows
npm run electron:build
```

---

## Banco de Dados

- **Localização em dev:** pasta do app (electron `app.getPath('userData')`)
- **Arquivo:** `lollipop.db`
- **Schema completo:** Ver `database/schema.sql`
- **ORM:** Nenhum — queries SQL diretas via `better-sqlite3` (síncrono)
- **IPC:** Renderer → preload → main → database (canal seguro)

### Tabelas Principais
`usuarios`, `produtos`, `vendas`, `itens_venda`, `pagamentos`, `mov_estoque`, `caixas`, `mov_caixa`, `clientes`, `fornecedores`, `audit_log`, `configuracoes`

---

## Design System

- **Tema:** Dark mode premium (Glassmorphism)
- **Cor primária:** Violeta `#7C3AED` (violet-600)
- **Fundo principal:** `#0F0F14`
- **Fundo card:** `#1A1A24`
- **Fundo sidebar:** `#13131C`
- **Sucesso:** `#10B981` (emerald-500)
- **Perigo:** `#EF4444` (red-500)
- **Aviso:** `#F59E0B` (amber-500)

---

## Contato / Responsável

- **Usuário:** jpnun
- **Workspace:** `C:\Users\jpnun\Desktop\erp_lollipop`
- **Idioma de resposta:** Sempre português brasileiro

---

*Última atualização: 13/05/2026 — Fases 1 a 6 Concluídas. Aguardando Build/Deploy*  
