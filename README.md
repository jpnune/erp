# 🏪 ERP Lollipop

Sistema de Gestão Empresarial (ERP) desktop multiplataforma, com arquitetura offline-first e sincronização em nuvem.

login: [https://erp-git-main-joao-paulo-s-projects-68291a6f.vercel.app/login]

---

## 🚀 Stack Tecnológico

### 🔵 1. TypeScript — Linguagem Principal (60,9% do código)

Toda a lógica de negócio, componentes de UI e scripts do processo Electron são escritos em **TypeScript**, garantindo tipagem estática forte, segurança de tipos em tempo de compilação e maior rastreabilidade de erros.

- Cobertura: `src/**/*.ts`, `src/**/*.tsx`, `electron/**/*.ts`
- Configuração: [tsconfig.json](./tsconfig.json)

---

### ⚛️ 2. React 19 + Zustand — Frontend Framework

A interface do usuário é construída inteiramente com **React 19**, utilizando uma arquitetura moderna baseada em hooks, roteamento com `react-router-dom` e gerenciamento de estado global com **Zustand**.

- Formulários e validação: `react-hook-form` + `zod`
- Roteamento: `react-router-dom`
- Estado global: `zustand`
- Código-fonte: [src/](./src/)

---

### ⚡ 3. Electron — Aplicativo Desktop

O projeto é empacotado como um **aplicativo nativo de desktop** via Electron, com arquitetura segura de três camadas:

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| Processo Principal | `electron/main.cjs` | Ciclo de vida da janela, IPC handlers |
| Preload | `electron/preload.cjs` | Ponte segura entre main e renderer |
| Segurança | `electron/security.cjs` | Políticas de CSP e hardening |

- Build e empacotamento: `electron-builder`
- Configuração: [electron/](./electron/)

---

### 🎨 4. Tailwind CSS — Estilização da UI

Toda a estilização visual da aplicação é construída com **Tailwind CSS**, integrado diretamente ao pipeline de build via `@tailwindcss/vite` e `postcss`.

- Configuração: [tailwind.config.js](./tailwind.config.js)
- Build integration: [postcss.config.js](./postcss.config.js)
- Cobertura CSS: 1,6% do repositório (gerado via utilitários Tailwind)

---

### 🗄️ 5. SQLite + PostgreSQL — Banco de Dados Híbrido

Arquitetura de persistência **offline-first híbrida**:

- **SQLite** (`better-sqlite3`) → Armazenamento local no dispositivo do usuário (sem dependência de internet)
- **PostgreSQL / Supabase** (`pg`) → Sincronização remota em nuvem via scripts dedicados (`scripts/sync.cjs`)

Essa abordagem garante operação contínua mesmo sem conexão, com sincronização quando a rede estiver disponível.

---

## 🗂️ Estrutura do Projeto

```
erp/
├── electron/          # Processo principal Electron (main, preload, security)
├── src/               # Frontend React/TypeScript
│   ├── components/    # Componentes de UI reutilizáveis
│   ├── hooks/         # Custom hooks
│   ├── pages/         # Páginas e rotas
│   └── store/         # Estado global (Zustand)
├── scripts/           # Scripts de sincronização e utilitários
├── tests/             # Testes E2E com Playwright
├── public/            # Assets estáticos
├── docs/              # Documentação
├── build/             # Artefatos de build
├── package.json       # Dependências e scripts
├── vite.config.ts     # Configuração do bundler Vite
└── tailwind.config.js # Configuração do Tailwind CSS
```

---

## 🛠️ Pré-requisitos

- **Node.js** >= 18.x
- **npm** >= 9.x

---

## ⚙️ Instalação e Execução

```bash
# Instalar dependências
npm install

# Rodar em modo de desenvolvimento
npm run dev

# Build para produção
npm run build

# Empacotar aplicativo desktop
npm run package
```

---

## 🧪 Testes

Os testes de ponta a ponta (E2E) são executados com **Playwright**:

```bash
npx playwright test
```

> **Nota:** As variáveis de ambiente `TEST_USER` e `TEST_PASS` devem ser exportadas na sessão antes de executar os testes. A ausência delas causa falha explícita por design de segurança.

---

## 🔒 Segurança

Este projeto segue as diretrizes do **OWASP Top 10** para aplicações Desktop/Electron:

- IPC blindado entre processos (main ↔ renderer)
- Prevenção de injeção SQL local
- Políticas de Content Security Policy (CSP)
- Controle de acesso por perfil de usuário
- Auditoria cruzada de segurança obrigatória antes de cada release

---

## 📄 Licença

Propriedade de **João Paulo Nunes**. Todos os direitos reservados.
