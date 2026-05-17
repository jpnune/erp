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

- Loja física de roupas no Brasil.
- Sistema roda em **um único computador** (sem rede local multi-caixa).
- **HD externo**: usado SOMENTE para backup.
- **Sem emissão fiscal** por enquanto (NF-e / NFC-e fora do escopo).
- Controle interno apenas.
- Usuário fala **português brasileiro**.

---

## Stack Tecnológica (Definitiva — NÃO ALTERAR)

```
Frontend:     React 18 + TypeScript + Tailwind CSS v3
Desktop:      Electron (main process em .cjs, preload em .cjs)
Banco:        SQLite via better-sqlite3 (arquivo local)
Estado:       Zustand
Roteamento:   React Router DOM v7
E2E Testing:  Playwright (Conectado ao Electron)
Build:        Vite 5 + electron-builder → .exe Windows
```

> **IMPORTANTE:** O main process e preload do Electron usam `.cjs` (CommonJS). O projeto usa `"type": "module"` no package.json.

---

## Estado Atual do Desenvolvimento (Atualizado em 17/05/2026)

### ✅ Concluído (Funcionalidades & Automação)
- **Funcionalidades Core:** PDV, Clientes, Estoque, Fornecedores, Relatórios e Admin estão 100% implementados.
- **Automação E2E (Playwright):** Implementada uma infraestrutura robusta de testes que roda diretamente no Electron.
- **Injeção de IDs:** Quase todas as páginas receberam IDs semânticos (ex: `#input-cliente-nome`, `#btn-venda-finalizar`) para garantir testes resilientes.

### 🧪 Status das Suites de Testes (Master Suites)
As "Master Suites" realizam o ciclo de vida completo de cada módulo:
- `suite_clientes_master.spec.cjs`: ✅ **PASSOU** (Criação, Busca, Edição, Vale-Troca).
- `suite_estoque_master.spec.cjs`: ✅ **PASSOU** (Ajuste de Estoque, Histórico).
- `suite_fornecedores_master.spec.cjs`: ✅ **PASSOU** (Criação, Busca, Edição).
- `suite_relatorios_master.spec.cjs`: ✅ **PASSOU** (Vendas, Estoque, Fluxo).
- `suite_pdv_master.spec.cjs`: ✅ **PASSOU** (Venda completa, Sangria, Suprimento).

---

## ⚠️ BLOQUEIOS / PENDÊNCIAS IMEDIATAS

1. **Suite de Administração (`suite_admin_master.spec.cjs`):** 🔴 **FALHANDO**.
   - O teste de exclusão de usuário falha porque o elemento continua visível na tabela após a confirmação do diálogo.
   - Suspeita: Delay na atualização do estado do React ou latência no SQLite. Precisa de uma espera mais inteligente ou debug do `invoke`.
2. **Cotação de Compra:** Módulo ainda não coberto por suite Master de testes.
3. **Build Final:** Validar o `.exe` gerado após a estabilização total dos testes.

---

## 🛠️ Diretrizes para o Próximo Agente (CRÍTICO)

1. **PROIBIDO BROWSER EXTERNO:** Todos os testes DEVEM rodar via `playwright` conectado ao processo do Electron (`main.cjs`). Nunca tente abrir `http://localhost:5173` no Chrome/Edge.
2. **IDs SEMÂNTICOS:** Se precisar automatizar algo novo, injete um ID no componente React primeiro. Não use seletores baseados em texto ou CSS volátil.
3. **LOGS DE CHECKPOINT:** Mantenha o padrão de `updateUI` nos testes para que o usuário veja o progresso em tempo real no overlay do Electron.

---

## Como Rodar os Testes

```bash
# Rodar uma suite específica (ex: Clientes)
npx playwright test tests/ui/suite_clientes_master.spec.cjs --headed

# Rodar todos os testes (Sanity Check)
npx playwright test tests/ui/
```

---

*Última atualização: 17/05/2026 — Fases de automação em estágio avançado. Foco em estabilizar Admin e Cotação.*  
